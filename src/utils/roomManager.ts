/**
 * Room Manager & Realtime State Synchronizer
 * Combines Supabase Realtime Presence/Broadcast, WebSockets, BroadcastChannel,
 * localStorage persistence, and REST fallback with automatic reconnection.
 */

import { normalizeRoomState } from './normalizeRoomState';
import { setAiRoomCode } from './aiRoomAuth';
import { removePlayerFromGameState } from '../app/turnControl';
import { useState, useEffect, useRef, useCallback } from 'react';
import { GameRoom, Player, GameId, ScreenState, TeamId, ConnectionMode, DEFAULT_GAME_CUSTOM_CONFIG } from '../types/game';
import { sounds } from './soundEffects';
import { type RoomConnectionStatus, type PresencePeer, isSupabaseConfigured } from './supabaseConfig';
import { CloudPartyTransport, TransportStatus } from './cloudPartyTransport';
import {
  saveRoomStateToStorage,
  loadRoomStateFromStorage,
  clearRoomStateFromStorage,
  isResumableGame,
  shouldAutoResume
} from './sessionPersistence';
import { FIXED_PLAYERS } from './fixedPlayers';
import {
  RETRO_AVATARS,
  resolvePlayerAvatar,
  saveLastSelectedAvatar,
  savePlayerAvatarPreference,
  validPlayerAvatar
} from './retroAvatars';
import {
  PartyRole,
  claimOrRegisterPlayerInRoom,
  reconnectPlayerInRoom,
  markStalePlayersOffline,
  triggerPingOnPlayerInRoom,
  triggerBuzzReadyInRoom,
  emitPartyProtocolMessage,
  subscribePartyProtocolMessages,
  saveLastPartySession,
  generateNewRoomCode
} from './partyNetworkEngine';
import {
  getActiveTeamIds,
  cyclePlayerTeamId,
  pickLeastPopulatedTeam,
  syncTeamsRecordFromPlayers,
  normalizePlayersToTeamCount
} from './teamUtils';
import { isRoomApiAvailable, markApiUnavailable, postToApi } from './apiAvailability';

import { applyRuleset, getRulesetPreset } from '../config/rulesets';
import { mergeConcurrentSubmissions } from './concurrentSubmissions';
import { publicFaixaRoom } from './naSuaFaixaEngine';
import { timerOnlyPatch, sameRoomContent } from './timerTick';
import { limitRoomGrowth } from './limitRoomGrowth';
import { roomWriteKey } from './roomWriteKey';
import type { DesembolaConfig, SendDesembolaAction } from '../types/desembola';
import type { createDesembolaEndpoint } from './desembolaTransport';
import { actsAsRoomHost, ownsDesembola, type DesembolaDevice } from '../app/desembolaRole';
import {
  acceptFromOutside, inDesembolaMatch, isFarFuture, isImpossibleForPhone, resumeOwnMatch, revisionToBeat, takesOccupiedSeat
} from './desembolaGuard';
import { acceptRemoteAvatarRequest, applyAvatarRequest } from './avatarChoice';
import { bindDesembolaDevice, desembolaHostKey, forgetDesembolaDevice, removeStored } from './desembolaStore';
import { isOwnRoom, rememberOwnRoom } from './ownRooms';
import { setSeatNotice } from './seatNotice';

const AVATARS = RETRO_AVATARS;
const COLORS = [
  '#FF1E56', // Neon Rose
  '#17B8B8', // Neon Cyan
  '#FF6B00', // Arcade Orange
  '#9D00FF', // Neon Purple
  '#00FF66', // Neon Lime
  '#FFD600', // Neon Yellow
];

export function validateNewPlayerName(
  existingPlayers: ReadonlyArray<Pick<Player, 'id' | 'name'>>,
  rawName: string,
  ignorePlayerId?: string
): { valid: boolean; error?: string } {
  const normalized = (rawName || '').trim().toLowerCase();
  if (!normalized) {
    return { valid: false, error: 'Informe um nome válido para o jogador' };
  }
  const duplicate = existingPlayers.some(
    (p) => p.id !== ignorePlayerId && (p.name || '').trim().toLowerCase() === normalized
  );
  if (duplicate) {
    return { valid: false, error: 'Já existe um jogador com este nome na sala' };
  }
  return { valid: true };
}

export function canStartMatchWithPlayers(
  players: ReadonlyArray<Pick<Player, 'id' | 'name'>>
): { valid: boolean; error?: string } {
  if (!players || players.length < 2) {
    return { valid: false, error: 'Adicione pelo menos 2 jogadores para continuar' };
  }
  return { valid: true };
}

export function createDefaultRoom(roomId: string, hostId: string): GameRoom {
  return {
    roomId: roomId.toUpperCase(),
    hostId,
    teamCount: 2,
    screen: 'mode-select',
    connectionMode: 'local',
    activeGame: null,
    theme: 'Geral',
    activeSubtheme: '',
    usedRoundSignatures: [],
    customConfig: { ...DEFAULT_GAME_CUSTOM_CONFIG },
    roundNumber: 1,
    maxRounds: 5,
    timerConfig: 60,
    players: [],
    teams: {
      A: { id: 'A', name: 'Equipe Alfa', score: 0, members: [] },
      B: { id: 'B', name: 'Equipe Bravo', score: 0, members: [] },
      C: { id: 'C', name: 'Equipe Charlie', score: 0, members: [] },
      D: { id: 'D', name: 'Equipe Delta', score: 0, members: [] }
    },
    sessionStats: {
      totalMatches: 0,
      victoriesA: 0,
      victoriesB: 0,
      victoriesC: 0,
      victoriesD: 0,
      totalPointsA: 0,
      totalPointsB: 0,
      totalPointsC: 0,
      totalPointsD: 0,
      history: []
    },
    roundLog: [],
    lastUpdated: Date.now()
  };
}

export interface DesembolaStartRequest {
  id: string;
  config?: Partial<DesembolaConfig>;
}

/** Entrada pedida por este celular que quem conduz ainda não confirmou. `late`: já passou do tempo normal de resposta. */
export interface PendingSeat {
  roomCode: string;
  late: boolean;
  at: number;
  accepted?: boolean;
}
/** Por quanto tempo quem conduz protege um lugar novo de uma sala montada por quem ainda não o conhecia. */
const NEW_SEAT_MS = 5000;
/** Repetições do pedido de lugar, cada vez mais espaçadas. Depois do aviso de 10 s, só com "Tentar de novo". */
const SEAT_RETRIES_MS = [1500, 4000, 8000];
const SEAT_LATE_MS = 10000;
/** Quanto esperar pela confirmação depois de a sala já mostrar a pessoa, antes de concluir que a página da TV é antiga. */
const SEAT_OK_GRACE_MS = 4000;
/**
 * Entrada sem confirmação (página antiga de quem conduz): por quanto tempo o celular confere se continua na lista e
 * quantas vezes pede de novo se sumir dela. A versão antiga às vezes perde um lugar recém-criado.
 */
const UNCONFIRMED_WATCH_MS = 30000;
const UNCONFIRMED_RETRIES = 4;

export function useGameRoom(
  roomId: string,
  currentUserId: string,
  isHost: boolean = false,
  isPad = false,
  desembola: { phoneRoute?: boolean; onStart?: (request: DesembolaStartRequest) => void } = {}
) {
  const device: DesembolaDevice = { clientId: currentUserId, hostView: isHost, phoneRoute: desembola.phoneRoute ?? !isHost };
  const deviceRef = useRef(device);
  deviceRef.current = device;
  const onDesembolaStartRef = useRef(desembola.onStart);
  onDesembolaStartRef.current = desembola.onStart;
  // "Ver Tela da TV" em outro aparelho: a partida de Desembola salva aqui é só um espelho, e não uma partida a retomar.
  const isMirror = (saved: GameRoom | null) => !!saved && inDesembolaMatch(saved) && !ownsDesembola(saved, device);
  // Só celulares: quem abriu a sala e recarrega já nasce na partida salva, com a data que ela tinha. Os outros podem ter
  // jogado durante a recarga, e um lobby com data de agora passaria por cima deles. O Desembola tem a retomada dele.
  const resumesAtOnce = (saved: GameRoom | null) => !!saved && saved.connectionMode === 'multi' && saved.activeGame !== 'desembola' &&
    actsAsRoomHost(saved, device) && shouldAutoResume(saved);
  const [resumableRoom, setResumableRoom] = useState<GameRoom | null>(() => {
    if (!isHost) return null;
    const saved = loadRoomStateFromStorage(roomId);
    if (resumesAtOnce(saved)) return null;
    return isResumableGame(saved) && !isMirror(saved) ? saved : null;
  });

  const [room, setRoom] = useState<GameRoom>(() => {
    const base = createDefaultRoom(roomId, currentUserId);
    const saved = loadRoomStateFromStorage(roomId);
    if (saved && isHost && resumesAtOnce(saved)) return saved;
    if (saved && isHost && !isMirror(saved)) {
      const hasPlayers = (saved.players || []).length >= 2;
      return {
        ...base,
        // UX-02: restaura o preparo da sala diretamente e oferece partidas salvas no lobby.
        screen: saved.screen === 'mode-select' || !hasPlayers ? 'mode-select' : 'lobby',
        connectionMode: saved.connectionMode || base.connectionMode,
        teamCount: saved.teamCount || base.teamCount,
        players: saved.players || [],
        teams: {
          A: { ...(saved.teams?.A || base.teams.A), score: 0 },
          B: { ...(saved.teams?.B || base.teams.B), score: 0 },
          C: saved.teams?.C,
          D: saved.teams?.D
        },
        sessionStats: saved.sessionStats || base.sessionStats
      };
    }
    return saved
      ? { ...saved, lastUpdated: 0 }
      : { ...base, lastUpdated: isHost ? Date.now() : 0 };
  });

  const [connectionStatus, setConnectionStatus] = useState<RoomConnectionStatus>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'Offline' : 'Reconnecting'
  );
  const [presenceCount, setPresenceCount] = useState<number>(1);
  // ultimo sinal (CLIENT_PING) de cada celular, para a presenca expirar depois de 15 s
  const lastSeenRef = useRef<Map<string, number>>(new Map());
  const [presencePeers, setPresencePeers] = useState<PresencePeer[]>([
    { userId: currentUserId, isHost, onlineAt: new Date().toISOString() }
  ]);

  const esRef = useRef<EventSource | null>(null);
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const supabaseBroadcastRef = useRef<((state: GameRoom) => void) | null>(null);
  const cloudTransportRef = useRef<CloudPartyTransport | null>(null);
  const [cloudStatus, setCloudStatus] = useState<TransportStatus>('connecting');
  const reconnectTimerRef = useRef<number | null>(null);
  const pollGenRef = useRef(0);
  const reconnectAttemptRef = useRef<number>(0);
  const unmountedRef = useRef<boolean>(false);
  const lastLocalUpdateRef = useRef<number>(0);
  const roomRef = useRef<GameRoom>(room);
  roomRef.current = room;
  // Só celulares e Desembola: quem fala pela sala é quem a abriu, com a tela da TV ou como controle.
  const acting = actsAsRoomHost(room, device);
  const acts = useCallback(() => actsAsRoomHost(roomRef.current, deviceRef.current), []);
  const healRef = useRef<{ at: number; revision: number } | null>(null);
  const lastDesembolaRef = useRef<string | undefined>(undefined);
  if (room.desembola) lastDesembolaRef.current = room.desembola.id;

  const pendingJoinRequestRef = useRef<{
    roomCode: string;
    clientId: string;
    name: string;
    avatar?: string;
    color?: string;
    role: PartyRole;
    fixedPlayerId?: string;
  } | null>(null);
  const [seat, setSeat] = useState<PendingSeat | null>(null);
  const seatRef = useRef(seat);
  seatRef.current = seat;
  const pendingSeatRef = useRef<typeof pendingJoinRequestRef.current>(null);
  /** Quem conduz já mandou a confirmação de lugar (versão atual do site). */
  const seatOkRef = useRef(false);
  const oldHostTimerRef = useRef<number | undefined>(undefined);
  /** Entrou pela lista, sem confirmação: quando, e quantas vezes já pediu de novo por ter sumido dela. */
  const unconfirmedRef = useRef<{ roomCode: string; at: number; retries: number } | null>(null);
  useEffect(() => {
    setSeatNotice({ pending: !!seat && !seat.accepted });
  }, [seat]);
  // Outra sala: a confirmação e o aviso da anterior não valem mais.
  const seatRoom = seat?.roomCode;
  useEffect(() => {
    if (!seatRoom) return;
    seatOkRef.current = false;
    if (unconfirmedRef.current?.roomCode !== seatRoom.toUpperCase()) unconfirmedRef.current = null;
    setSeatNotice({ oldHost: false });
  }, [seatRoom]);
  useEffect(() => () => {
    window.clearTimeout(oldHostTimerRef.current);
    setSeatNotice({ pending: false });
  }, []);

  const newSeatsRef = useRef<Map<string, { request: Parameters<typeof claimOrRegisterPlayerInRoom>[1]; at: number }>>(new Map());

  const lastTickStoreRef = useRef(0);
  const rebroadcastRef = useRef<((updater: (prev: GameRoom) => GameRoom) => void) | null>(null);
  const desembolaEndpoint = useRef<ReturnType<typeof createDesembolaEndpoint> | null>(null);
  const [desembolaOwnWords, setDesembolaOwnWords] = useState<string[]>([]);

  /** Esta aba só acompanha a partida que outra aba do mesmo navegador conduz: a sala salva é a da outra. */
  const saveRoom = useCallback((state: GameRoom) => {
    if (state.activeGame === 'desembola' && isOwnRoom(state.roomId) && !ownsDesembola(state, deviceRef.current)) return;
    saveRoomStateToStorage(state);
  }, []);

  /** Um estado recusado também chegou aos celulares: a sala verdadeira é publicada por cima dele. */
  const healDesembola = useCallback((own: GameRoom, refused: GameRoom) => {
    const pending = healRef.current;
    healRef.current = {
      at: Math.max(pending?.at ?? 0, refused.lastUpdated || 0),
      revision: Math.max(pending?.revision ?? 0, revisionToBeat(own, refused))
    };
    if (pending) return;
    window.setTimeout(() => {
      void import('./desembolaRoom').then(({ outrunDesembola }) => {
        const heal = healRef.current;
        healRef.current = null;
        if (!heal || unmountedRef.current || !inDesembolaMatch(roomRef.current)) return;
        lastLocalUpdateRef.current = Math.max(lastLocalUpdateRef.current, heal.at);
        outrunDesembola((updater) => rebroadcastRef.current?.(updater), heal.revision);
      }).catch(() => { healRef.current = null; });
    }, 150);
  }, []);

  // A sala que veio pela nuvem, de quem conduz, já tem esta pessoa: a entrada valeu, com ou sem a confirmação (versões
  // antigas do site não a mandam). Só a nuvem: a cópia local deste aparelho também tem a pessoa, mesmo sem rede.
  const seatFromCloud = useCallback((room: GameRoom) => {
    const pending = seatRef.current;
    const listsMe = room.players.some((p) => p.id === currentUserId || p.deviceClientId === currentUserId);
    const unconfirmed = unconfirmedRef.current;
    if (!pending && unconfirmed && !listsMe && !seatOkRef.current && pendingSeatRef.current &&
      room.roomId.toUpperCase() === unconfirmed.roomCode && Date.now() - unconfirmed.at < UNCONFIRMED_WATCH_MS &&
      unconfirmed.retries < UNCONFIRMED_RETRIES && (room.lastUpdated || 0) > 0) {
      // Saiu da lista logo depois de entrar: pede o lugar de novo, como antes.
      unconfirmed.retries++;
      setSeat({ roomCode: unconfirmed.roomCode, late: false, at: Date.now() });
    }
    if (pending && !pending.accepted && room.roomId.toUpperCase() === pending.roomCode.toUpperCase() &&
      room.hostId !== 'host_server' && (room.lastUpdated || 0) > 0 && listsMe) {
      setSeat((prev) => prev && { ...prev, accepted: true, late: false });
      if (!seatOkRef.current) {
        const code = pending.roomCode.toUpperCase();
        if (unconfirmed?.roomCode !== code) unconfirmedRef.current = { roomCode: code, at: Date.now(), retries: 0 };
        window.clearTimeout(oldHostTimerRef.current);
        oldHostTimerRef.current = window.setTimeout(() => { if (!seatOkRef.current) setSeatNotice({ oldHost: true, phonesOnly: room.connectionMode === 'multi' }); }, SEAT_OK_GRACE_MS);
      }
    }
  }, [currentUserId]);

  const applyRemoteState = useCallback((raw: GameRoom) => {
    // toda sala que chega (servidor, MQTT, BroadcastChannel, Supabase) passa pela mesma normalizacao
    const received = normalizeRoomState(raw);
    if (!received || (received.activeGame === 'na-sua-faixa' && received.screen === 'playing' &&
        received.naSuaFaixa?.rulesVersion !== 2)) return;
    setRoom((prev) => {
      // Código digitado: até ouvir a sala verdadeira, não vale a de outro código nem a vazia que o servidor inventa.
      if (seatRef.current && !prev.lastUpdated && !prev.players.length &&
        (received.hostId === 'host_server' || received.roomId.toUpperCase() !== prev.roomId)) return prev;
      const isHost = actsAsRoomHost(prev, deviceRef.current);
      const currentTs = Math.max(prev?.lastUpdated || 0, lastLocalUpdateRef.current);
      const older = (received.lastUpdated || 0) < currentTs;
      const inMatch = inDesembolaMatch(prev);
      let incoming = received;
      if (prev.activeGame === 'desembola' || received.activeGame === 'desembola') {
        if (ownsDesembola(prev, deviceRef.current)) {
          if (isFarFuture(received) || (inMatch && (received.lastUpdated || 0) <= currentTs)) return prev;
          const accepted = inMatch && !received.players.length ? undefined : acceptFromOutside(prev, received);
          if (!accepted) {
            // Outra aba desta mesma TV já gravou a sala nova: vale a gravada, nunca a que veio pela rede.
            const saved = loadRoomStateFromStorage(prev.roomId);
            if (saved && (saved.lastUpdated || 0) > currentTs) {
              lastLocalUpdateRef.current = saved.lastUpdated;
              return saved;
            }
            if (inMatch) healDesembola(prev, received);
            return prev;
          }
          incoming = accepted;
          // A saída do jogo passa a valer para todos, inclusive para quem entrar depois.
          if (inMatch) window.setTimeout(() => rebroadcastRef.current?.((cur) => ({ ...cur })), 0);
        } else if (isImpossibleForPhone(prev, received) || (older && received.activeGame === 'desembola' &&
          (prev.activeGame === 'desembola' || received.desembola?.id === lastDesembolaRef.current))) {
          return prev;
        }
      }
      const newState = incoming.desembola && prev.desembola?.id === incoming.desembola.id &&
        prev.desembola.revision > incoming.desembola.revision
        ? { ...incoming, desembola: prev.desembola } : incoming;
      // Prevent an uninitialized remote client with 0 players from wiping out the Host's existing players
      if (isHost && (prev?.players?.length || 0) > 0 && (newState.players?.length || 0) === 0) {
        return prev;
      }

      const remoteFaixa = newState.activeGame === 'na-sua-faixa' && newState.screen === 'playing'
        ? newState.naSuaFaixa : undefined;
      // Só celulares: a rodada pode nascer no celular do líder, então vale a data da sala, como nos outros jogos.
      if (isHost && prev.connectionMode !== 'multi' && remoteFaixa && (prev?.screen !== 'playing' || prev.naSuaFaixa?.id !== remoteFaixa.id ||
          prev.roundNumber !== newState.roundNumber)) {
        window.setTimeout(() => rebroadcastRef.current?.((cur) => ({ ...cur })), 0);
        return prev;
      }
      const isNewerTimestamp = (newState.lastUpdated || 0) > currentTs;
      // Mobile controllers (!isHost) accept authoritative state updates from the Host/Server
      // even if there is wall-clock skew between the phone and the TV/PC.
      const isClientSyncFromHost =
        !isHost &&
        (newState.lastUpdated || 0) > 0 &&
        (newState.lastUpdated !== prev?.lastUpdated ||
          (newState.players?.length || 0) !== (prev?.players?.length || 0) ||
          newState.screen !== prev?.screen ||
          newState.activeGame !== prev?.activeGame ||
          newState.roundNumber !== prev?.roundNumber);

      const pendingJoin = pendingJoinRequestRef.current;
      if (pendingJoin && newState.roomId === pendingJoin.roomCode &&
          newState.players.some((p) => p.deviceClientId === pendingJoin.clientId &&
            (pendingJoin.avatar === undefined || p.avatar === pendingJoin.avatar ||
              // a TV deu outra figura porque esta já era de alguém: a entrada valeu
              newState.players.some((o) => o !== p && o.avatar === pendingJoin.avatar)))) {
        pendingJoinRequestRef.current = null;
      }

      if (isNewerTimestamp || isClientSyncFromHost) {
        lastLocalUpdateRef.current = newState.lastUpdated || 0;
        // Host: um celular que entregou junto com outro (ou com uma IA) nao apaga a entrega alheia.
        let accepted = (isHost || remoteFaixa) && prev ? mergeConcurrentSubmissions(prev, newState) : newState;
        // Nem apaga quem acabou de entrar: o celular que mandou esta sala ainda não sabia do lugar novo.
        if (isHost) {
          for (const [clientId, { request, at }] of newSeatsRef.current) {
            const has = (players: Player[]) => players.some((p) => p.deviceClientId === clientId || p.id === clientId);
            if (Date.now() - at > NEW_SEAT_MS) newSeatsRef.current.delete(clientId);
            else if (has(prev.players) && !has(accepted.players)) accepted = claimOrRegisterPlayerInRoom(accepted, request).nextRoom;
          }
          if (accepted !== newState) accepted = { ...accepted, lastUpdated: newState.lastUpdated };
        }
        saveRoom(accepted);
        if (isHost && accepted !== newState) {
          // devolve a sala completa para os celulares e para o servidor
          window.setTimeout(() => rebroadcastRef.current?.((cur) => ({ ...cur })), 0);
        }
        return accepted;
      }
      // Host: estado "mais velho" que o daqui (relogio do celular atrasado e a TV transmitindo o cronometro a cada
      // segundo). O resto dele fica para tras, mas a entrega do jogador nesta rodada ainda aberta e aproveitada.
      if (isHost && prev && mergeConcurrentSubmissions(newState, prev) !== prev) {
        window.setTimeout(() => rebroadcastRef.current?.((cur) => mergeConcurrentSubmissions(newState, cur)), 0);
      }
      return prev;
    });
  }, [healDesembola, saveRoom]);

  // Broadcast state changes locally, to localStorage, to Cloud MQTT, and to the server
  const broadcastState = useCallback((stateUpdater: (prev: GameRoom) => GameRoom, opts?: { force?: boolean }) => {
    setRoom((prev) => {
      // limitRoomGrowth: historico, assinaturas e perguntas do PV nao crescem sem fim
      const updated = limitRoomGrowth(publicFaixaRoom(stateUpdater(prev)));
      if (updated === prev) return prev;
      // objeto novo com o mesmo conteudo: nada a publicar (era a maioria das publicacoes completas numa partida).
      // Reenvios pedidos de proposito (rebroadcastRef) passam com force.
      if (!opts?.force && sameRoomContent(prev, updated)) return prev;
      const nextTs = Math.max(Date.now(), (prev?.lastUpdated || 0) + 1, lastLocalUpdateRef.current + 1);
      updated.lastUpdated = nextTs;
      lastLocalUpdateRef.current = nextTs;

      if (updated.screen === 'lobby' && !updated.activeGame && updated.roundNumber === 1) {
        setResumableRoom(null);
      }

      // So um cronometro andou: patch pequeno para os celulares, sem republicar a sala inteira
      // (antes eram ~50 KB por segundo em MQTT, WS, POST e localStorage durante cada timer).
      const isHost = actsAsRoomHost(updated, deviceRef.current);
      if (!isHost && inDesembolaMatch(prev) && !inDesembolaMatch(updated)) updated.leftDesembola = prev.desembola?.id;
      const tick = isHost ? timerOnlyPatch(prev, updated) : null;
      if (tick && updated.connectionMode === 'multi' && cloudTransportRef.current && cloudTransportRef.current.getStatus() !== 'connected') {
        // Só celulares, sem rede: o cronômetro que andou só aqui não torna esta sala mais nova que a dos outros.
        updated.lastUpdated = prev.lastUpdated;
        lastLocalUpdateRef.current = prev.lastUpdated;
        return updated;
      }
      if (tick && cloudTransportRef.current) {
        cloudTransportRef.current.publishTimerTick(prev.lastUpdated, updated, tick);
        if (Date.now() - lastTickStoreRef.current > 5000) {
          lastTickStoreRef.current = Date.now();
          saveRoom(updated);
        }
        if (broadcastRef.current) {
          try {
            broadcastRef.current.postMessage({ type: 'ROOM_SYNC', state: updated });
          } catch {
            // Ignore closed channel error
          }
        }
        return updated;
      }

      // Persist in localStorage
      saveRoom(updated);

      // Nuvem: MQTT, BroadcastChannel do transporte, WebSocket do servidor e POST (publishStateUpdate)
      if (cloudTransportRef.current) {
        cloudTransportRef.current.publishStateUpdate(updated);
      } else if (isHost) {
        postToApi(`/api/rooms/${updated.roomId}/state`, updated, { 'X-Room-Write-Key': roomWriteKey() });
      }

      // Send to BroadcastChannel for instant multi-tab sync
      if (broadcastRef.current) {
        try {
          broadcastRef.current.postMessage({ type: 'ROOM_SYNC', state: updated });
        } catch {
          // Ignore closed channel error
        }
      }

      // Send to Supabase Realtime Broadcast if active
      if (supabaseBroadcastRef.current) {
        supabaseBroadcastRef.current(updated);
      }

      return updated;
    });
  }, [saveRoom]);

  rebroadcastRef.current = (updater) => broadcastState(updater, { force: true });

  const activeRoomCode = (room?.roomId || roomId || 'RODA').toUpperCase();

  // As rotas de IA do servidor pedem o codigo da sala (cabecalho X-Room-Code, ver aiRoomAuth.ts).
  useEffect(() => {
    setAiRoomCode(activeRoomCode);
  }, [activeRoomCode]);

  const connectRealtime = useCallback(() => {
    if (unmountedRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setConnectionStatus('Offline');
      return;
    }

    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      clearInterval(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    if (esRef.current) {
      try {
        esRef.current.close();
      } catch {
        // ignore
      }
      esRef.current = null;
    }


    setConnectionStatus('Connected');

    // INF-02: polling com backoff exponencial (1,5 s → teto de 30 s). Quando a API não existe
    // (ex.: site estático na Vercel, 404) ou falha várias vezes seguidas, para de insistir:
    // o sincronismo continua pelo BroadcastChannel/MQTT.
    const POLL_BASE_MS = 1500;
    const POLL_MAX_MS = 30000;
    const POLL_MAX_FAILURES = 5;
    let failures = 0;
    let stopped = false;
    const gen = ++pollGenRef.current; // invalida loops antigos (ex.: respostas de fetch em voo após reconectar)

    const schedule = (delay: number) => {
      if (stopped || unmountedRef.current || gen !== pollGenRef.current) return;
      reconnectTimerRef.current = window.setTimeout(pollRoomState, delay);
    };

    const pollRoomState = () => {
      if (stopped || unmountedRef.current || gen !== pollGenRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        schedule(POLL_BASE_MS);
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setConnectionStatus('Offline');
        schedule(POLL_BASE_MS);
        return;
      }
      // Envia a versão local mais recente: o servidor responde "unchanged" sem reenviar o estado inteiro.
      const since = lastLocalUpdateRef.current;
      fetch(`/api/rooms/${activeRoomCode}${since > 0 ? `?since=${since}` : ''}`, { cache: 'no-store' })
        .then((res) => {
          if (res.status === 404) {
            // API ausente neste host: não adianta tentar de novo.
            markApiUnavailable();
            stopped = true;
            return null;
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((json) => {
          if (stopped || unmountedRef.current || gen !== pollGenRef.current) return;
          failures = 0;
          if (json) {
            setConnectionStatus('Connected');
            if (json.state) {
              applyRemoteState(json.state as GameRoom);
            }
            if (typeof json.onlineCount === 'number') {
              setPresenceCount(Math.max(1, json.onlineCount));
            }
          }
          schedule(POLL_BASE_MS);
        })
        .catch(() => {
          // Falha transitória: espera cada vez mais e desiste depois de N tentativas.
          failures += 1;
          if (failures >= POLL_MAX_FAILURES) {
            stopped = true;
            return;
          }
          schedule(Math.min(POLL_MAX_MS, POLL_BASE_MS * 2 ** failures));
        });
    };

    // Só começa a consultar se o servidor próprio existir (1 sondagem por sessão, em /api/health).
    void isRoomApiAvailable().then((available) => {
      if (available) schedule(POLL_BASE_MS);
    });
  }, [activeRoomCode, applyRemoteState]);

  // Só celulares: trocar entre a tela da TV e o controle não muda quem conduz, então não derruba a conexão.
  const connectsAsTv = isHost && room.connectionMode !== 'multi';
  useEffect(() => {
    unmountedRef.current = false;

    // Check localStorage on mount before server hydration
    const localSaved = loadRoomStateFromStorage(activeRoomCode);
    const speaks = acts();
    if (isHost && speaks && isResumableGame(localSaved) && !resumesAtOnce(localSaved)) {
      setResumableRoom(localSaved);
    }
    // TV recarregada no meio do Desembola: anuncia a partida salva, e não uma sala vazia que tiraria o celular do traço.
    const firstState = isHost && speaks && localSaved?.activeGame === 'desembola' && lastLocalUpdateRef.current === 0 && shouldAutoResume(localSaved)
      ? localSaved : roomRef.current;

    // 1. Setup BroadcastChannel
    const bcName = `roda-de-bobo-${activeRoomCode}`;
    const bc = new BroadcastChannel(bcName);
    broadcastRef.current = bc;

    bc.onmessage = (event) => {
      if (event.data?.type === 'ROOM_SYNC' && event.data.state) {
        applyRemoteState(event.data.state);
      }
    };

    // 2. Setup Supabase Realtime Presence & Broadcast Channel (when configured)
    // o cliente do Supabase so e baixado quando esta configurado (ver supabaseConfig.ts)
    let supaCancelled = false;
    let supaUnsubscribe: (() => void) | null = null;
    if (isSupabaseConfigured) {
      import('./supabaseClient')
        .then(({ subscribeSupabaseRoomChannel }) => {
          if (supaCancelled) return;
          const supaSub = subscribeSupabaseRoomChannel({
            roomId: activeRoomCode,
            userId: currentUserId,
            isHost: speaks,
            onStatusChange: (status) => {
              if (status === 'Connected') {
                setConnectionStatus('Connected');
              } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
                setConnectionStatus('Offline');
              }
            },
            onPresenceChange: (peers) => {
              setPresencePeers(peers);
              if (peers.length > 0) {
                setPresenceCount(peers.length);
              }
            },
            onRemoteState: (state) => {
              applyRemoteState(state);
            }
          });
          supabaseBroadcastRef.current = supaSub.broadcastSupabaseState;
          supaUnsubscribe = supaSub.unsubscribe;
        })
        .catch(() => undefined);
    }

    // 2b. Setup Zero-Config Cloud Party Transport (MQTT over WebSockets across networks)
    const cloudTransport = new CloudPartyTransport({
      roomCode: activeRoomCode,
      clientId: currentUserId,
      isHost: speaks,
      initialState: speaks ? firstState : undefined,
      savedAt: !speaks && localSaved?.connectionMode === 'multi' ? localSaved.lastUpdated : undefined,
      isPad,
      onReady: () => {
        const pending = seatRef.current;
        const join = pendingSeatRef.current;
        if (join?.roomCode !== activeRoomCode || pending?.roomCode !== activeRoomCode) return;
        if (pending.accepted) cloudTransport.requestSync();
        else cloudTransport.sendJoinRequest(join);
      },
      onStatusChange: (status) => {
        if (unmountedRef.current) return;
        setCloudStatus(status);
        if (status === 'connected') {
          setConnectionStatus('Connected');
        } else if (status === 'reconnecting') {
          setConnectionStatus('Reconnecting');
        } else if (status === 'offline') {
          setConnectionStatus('Offline');
        }
      },
      acceptsState: (state) => {
        const own = roomRef.current;
        if ((own.activeGame !== 'desembola' && state.activeGame !== 'desembola') || !ownsDesembola(own, deviceRef.current)) return true;
        return !isFarFuture(state) && !!state.players?.length && !!acceptFromOutside(own, state);
      },
      onStateUpdate: (newState) => {
        if (unmountedRef.current) return;
        const normalized = normalizeRoomState(newState);
        if (normalized) {
          seatFromCloud(normalized);
          const pending = seatRef.current;
          const join = pendingSeatRef.current;
          if (pending?.late && !pending.accepted && join?.roomCode === activeRoomCode &&
              normalized.roomId === activeRoomCode && normalized.hostId && normalized.hostId !== 'host_server' &&
              normalized.lastUpdated && !roomRef.current.lastUpdated) {
            // A primeira resposta da TV também pode chegar depois da janela normal de tentativas.
            setSeat((current) => current === pending ? { ...current, late: false, at: Date.now() } : current);
          }
        }
        applyRemoteState(newState);
      },
      onJoinRequest: (req) => {
        if (unmountedRef.current || !acts()) return;
        if (roomRef.current.activeGame === 'desembola' && takesOccupiedSeat(roomRef.current, req.clientId)) return;
        sounds.playSuccess();
        const request = {
          clientId: req.clientId,
          playerName: req.playerName,
          avatar: req.avatar,
          color: req.color,
          role: req.role || 'player',
          roomCode: activeRoomCode,
          fixedPlayerId: req.fixedPlayerId
        };
        newSeatsRef.current.set(req.clientId, { request, at: Date.now() });
        broadcastState((prev) => claimOrRegisterPlayerInRoom(prev, request).nextRoom);
        cloudTransportRef.current?.sendPlayerAction(currentUserId, 'SEAT_OK', { clientId: req.clientId });
      },
      onPlayerAction: (action) => {
        if (unmountedRef.current) return;
        if (action.actionType === 'SEAT_OK') {
          if (action.payload?.clientId === currentUserId) {
            seatOkRef.current = true;
            setSeatNotice({ oldHost: false });
            if (seatRef.current && !seatRef.current.accepted) cloudTransport.requestSync();
          }
          return;
        }
        if (action.actionType === 'DESEMBOLA_HELLO') {
          if (typeof action.clientId === 'string' && ownsDesembola(roomRef.current, deviceRef.current)) {
            bindDesembolaDevice(activeRoomCode, action.clientId, action.payload?.publicKey);
          }
          return;
        }
        if (action.actionType === 'DESEMBOLA_START') {
          if (typeof action.payload?.id === 'string') onDesembolaStartRef.current?.(action.payload as unknown as DesembolaStartRequest);
          return;
        }
        if (!acts()) return;
        if (action.actionType === 'BUZZ_READY') {
          sounds.playSuccess();
          broadcastState((prev) => triggerBuzzReadyInRoom(prev, action.playerId));
        }
        if (action.actionType === 'DESEMBOLA_ACTION') {
          desembolaEndpoint.current?.receive(action.payload);
        }
        if (action.actionType === 'SET_AVATAR') {
          // Pedido do celular: a TV aplica, inclusive no Desembola, em que ela não aceita a sala inteira vinda de fora.
          const avatar = validPlayerAvatar(action.payload?.avatar);
          // Só no lobby, entre rodadas e no fim, e só para o lugar do próprio aparelho.
          if (avatar) broadcastState((prev) => acceptRemoteAvatarRequest(prev, action.playerId, action.clientId, avatar));
        }
      },
      onClientPing: (ping) => {
        if (unmountedRef.current || !acts()) return;
        // presenca: guarda o ultimo sinal do celular; se ele estava offline, volta a aparecer conectado
        const now = Date.now();
        lastSeenRef.current.set(ping.clientId, now);
        const isBack = (p: Player) => (p.deviceClientId === ping.clientId || p.id === ping.clientId) && p.connected === false;
        // a volta e publicada como a saida (senao o servidor e os outros celulares continuam vendo "offline")
        if (roomRef.current?.players.some(isBack) && rebroadcastRef.current) {
          rebroadcastRef.current((prev) =>
            prev.players.some(isBack)
              ? { ...prev, players: prev.players.map((p) => (isBack(p) ? { ...p, connected: true, lastActive: now } : p)) }
              : prev
          );
          return;
        }
        setRoom((prev) =>
          prev.players.some((p) => (p.deviceClientId === ping.clientId || p.id === ping.clientId) && p.connected === false)
            ? {
                ...prev,
                players: prev.players.map((p) =>
                  p.deviceClientId === ping.clientId || p.id === ping.clientId ? { ...p, connected: true, lastActive: now } : p
                )
              }
            : prev
        );
      }
    });
    cloudTransportRef.current = cloudTransport;

    // If Host is initializing or switching room codes, immediately publish state to local REST server
    if (speaks && firstState) {
      postToApi(`/api/rooms/${activeRoomCode}/state`, { ...firstState, roomId: activeRoomCode }, { 'X-Room-Write-Key': roomWriteKey() });
    }

    // If Mobile Controller switched room codes while joining, immediately dispatch the pending join request
    if (
      !speaks &&
      pendingJoinRequestRef.current &&
      pendingJoinRequestRef.current.roomCode.toUpperCase() === activeRoomCode
    ) {
      cloudTransport.sendJoinRequest({
        name: pendingJoinRequestRef.current.name,
        avatar: pendingJoinRequestRef.current.avatar,
        color: pendingJoinRequestRef.current.color,
        role: pendingJoinRequestRef.current.role,
        fixedPlayerId: pendingJoinRequestRef.current.fixedPlayerId
      });
    }

    // 3. Setup realtime connection with automatic fallback
    connectRealtime();

    // 4. Listen for browser online / offline events
    const handleOnline = () => {
      reconnectAttemptRef.current = 0;
      setConnectionStatus('Reconnecting');
      connectRealtime();
      cloudTransport.forceSync();
    };
    const handleOffline = () => {
      setConnectionStatus('Offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // 5. Subscribe to PartyProtocolMessages (JOIN_REQUEST, PLAYER_RECONNECT, REQUEST_FULL_STATE, PING_DEVICE, PLAYER_BUZZ_READY, HEARTBEAT)
    const unsubscribePartyProtocol = subscribePartyProtocolMessages((msg) => {
      if (unmountedRef.current) return;

      if (msg.type === 'JOIN_REQUEST') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        // O próprio celular também ouve este pedido. Sem ter recebido a sala, a cópia dele apagaria a verdadeira; e no
        // Desembola quem põe alguém na lista é só quem conduz.
        if (!acts() && (!roomRef.current.lastUpdated || roomRef.current.activeGame === 'desembola')) return;
        broadcastState((prev) => {
          const { nextRoom, claimedPlayer } = claimOrRegisterPlayerInRoom(prev, msg.payload);
          emitPartyProtocolMessage({
            type: 'JOIN_ACCEPTED',
            payload: {
              clientId: msg.payload.clientId,
              playerId: claimedPlayer.id,
              roomCode: nextRoom.roomId,
              role: msg.payload.role,
              fullGameState: nextRoom
            },
            timestamp: Date.now()
          });
          return nextRoom;
        });
      } else if (msg.type === 'JOIN_ACCEPTED') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        applyRemoteState(msg.payload.fullGameState);
      } else if (msg.type === 'PLAYER_RECONNECT') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        broadcastState((prev) => {
          const { nextRoom, player } = reconnectPlayerInRoom(
            prev,
            msg.payload.clientId,
            msg.payload.playerId,
            msg.payload.playerName
          );
          if (player) {
            emitPartyProtocolMessage({
              type: 'FULL_STATE_RESPONSE',
              payload: {
                roomCode: nextRoom.roomId,
                fullGameState: nextRoom
              },
              timestamp: Date.now()
            });
          }
          return nextRoom;
        });
      } else if (msg.type === 'REQUEST_FULL_STATE') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        if (acts()) {
          setRoom((current) => {
            emitPartyProtocolMessage({
              type: 'FULL_STATE_RESPONSE',
              payload: {
                roomCode: current.roomId,
                fullGameState: current
              },
              timestamp: Date.now()
            });
            return current;
          });
        }
      } else if (msg.type === 'FULL_STATE_RESPONSE') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        applyRemoteState(msg.payload.fullGameState);
      } else if (msg.type === 'PING_DEVICE') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        setRoom((prev) => triggerPingOnPlayerInRoom(prev, msg.payload.targetPlayerId));
      } else if (msg.type === 'PLAYER_BUZZ_READY') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        setRoom((prev) => triggerBuzzReadyInRoom(prev, msg.payload.playerId));
      } else if (msg.type === 'PLAYER_REACTION') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        sounds.playPowerup();
        setRoom((prev) => triggerBuzzReadyInRoom(prev, msg.payload.playerId));
      } else if (msg.type === 'HEARTBEAT_PING') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        if (!acts()) {
          emitPartyProtocolMessage({
            type: 'HEARTBEAT_PONG',
            payload: {
              roomCode: activeRoomCode,
              clientId: currentUserId
            },
            timestamp: Date.now()
          });
        }
      } else if (msg.type === 'HEARTBEAT_PONG') {
        if (msg.payload.roomCode.toUpperCase() !== activeRoomCode) return;
        if (acts()) {
          setRoom((prev) => ({
            ...prev,
            players: prev.players.map((p) =>
              p.deviceClientId === msg.payload.clientId || p.id === msg.payload.clientId
                ? { ...p, connected: true, lastActive: Date.now() }
                : p
            )
          }));
        }
      }
    });

    // 4-second Heartbeat Ping/Pong loop
    const heartbeatInterval = window.setInterval(() => {
      if (unmountedRef.current) return;
      if (acts()) {
        // celular sem sinal ha mais de 15 s aparece offline na TV e em todos os aparelhos: a mudanca e publicada
        // (antes ficava so no estado local da TV, e o servidor e os celulares continuavam vendo "conectado")
        const lastSeen = (p: Player) =>
          Math.max(lastSeenRef.current.get(p.deviceClientId || '') || 0, lastSeenRef.current.get(p.id) || 0);
        const current = roomRef.current;
        // Só celulares: quem conduz também joga neste aparelho, que não manda sinal para si mesmo.
        if (current?.activeGame === 'desembola' || current?.connectionMode === 'multi') lastSeenRef.current.set(currentUserId, Date.now());
        const markOffline = (prev: GameRoom) => {
          const next = markStalePlayersOffline(prev, Date.now(), undefined, lastSeen);
          if (next === prev || prev.activeGame !== 'desembola') return next;
          // Desembola: guarda quando o sinal sumiu. Quem só apagou a tela por pouco tempo ainda entra na rodada seguinte.
          return {
            ...next,
            players: next.players.map((p, i) => (p === prev.players[i] ? p : { ...p, lastActive: lastSeen(p) || Date.now() }))
          };
        };
        if (current && markOffline(current) !== current) rebroadcastRef.current?.(markOffline);
        emitPartyProtocolMessage({
          type: 'HEARTBEAT_PING',
          payload: {
            roomCode: activeRoomCode,
            hostId: currentUserId
          },
          timestamp: Date.now()
        });
      } else {
        emitPartyProtocolMessage({
          type: 'HEARTBEAT_PONG',
          payload: {
            roomCode: activeRoomCode,
            clientId: currentUserId
          },
          timestamp: Date.now()
        });
      }
    }, 4000);

    const resume = (saved: GameRoom) => {
      setResumableRoom(null);
      if (saved.connectionMode !== 'multi' || saved.activeGame === 'desembola') {
        broadcastState(() => ({ ...saved }));
        return;
      }
      lastLocalUpdateRef.current = saved.lastUpdated;
      setRoom(saved);
    };

    // 6. Initial fetch from server
    fetch(`/api/rooms/${activeRoomCode}`)
      .then((res) => res.json())
      .then((json) => {
        if (unmountedRef.current) return;
        setConnectionStatus('Connected');
        const serverState = normalizeRoomState(json?.state);

        if (isHost && speaks) {
          // Determine the best saved state between localStorage and server memory
          const ownMatch = localSaved && serverState && (localSaved.activeGame === 'desembola' || serverState.activeGame === 'desembola') &&
            ownsDesembola(localSaved, deviceRef.current);
          const candidateSaved =
            ownMatch && serverState.lastUpdated > localSaved.lastUpdated
              ? resumeOwnMatch(localSaved, serverState)
              : localSaved && (!serverState || localSaved.lastUpdated >= serverState.lastUpdated)
              ? localSaved
              : serverState;

          if (candidateSaved && lastLocalUpdateRef.current === 0 && shouldAutoResume(candidateSaved)) {
            // F5 no meio da partida: volta sozinha para a mesma partida (e os celulares junto)
            resume(candidateSaved);
          } else if (candidateSaved && isResumableGame(candidateSaved)) {
            saveRoomStateToStorage(candidateSaved);
            setResumableRoom(candidateSaved);
            // Keep host in Lobby after refresh so the 'Resume Game' prompt is presented,
            // unless the user already interacted locally since mounting
            if (lastLocalUpdateRef.current === 0) {
              setRoom((prev) => ({
                ...prev,
                screen: 'lobby',
                activeGame: null,
                players: candidateSaved.players || prev.players,
                sessionStats: candidateSaved.sessionStats || prev.sessionStats
              }));
            }
          } else if (lastLocalUpdateRef.current === 0) {
            if (candidateSaved === localSaved && localSaved?.screen === 'mode-select') return;
            if (serverState) {
              applyRemoteState(serverState);
            } else {
              setRoom(createDefaultRoom(roomId, currentUserId));
            }
          }
        } else if (serverState) {
          applyRemoteState(serverState);
        }
      })
      .catch(() => {
        if (unmountedRef.current) return;
        if (!navigator.onLine) setConnectionStatus('Offline');
        // sem servidor: a sala salva neste aparelho ainda volta sozinha para a partida
        if (isHost && speaks && lastLocalUpdateRef.current === 0 && localSaved && shouldAutoResume(localSaved)) {
          resume(localSaved);
        }
      });

    return () => {
      unmountedRef.current = true;
      cloudTransport.destroy();
      cloudTransportRef.current = null;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(heartbeatInterval);
      unsubscribePartyProtocol();
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      clearInterval(reconnectTimerRef.current);
      }
      supaCancelled = true;
      supaUnsubscribe?.();
      supabaseBroadcastRef.current = null;
      bc.close();
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
    };
  }, [activeRoomCode, roomId, currentUserId, connectsAsTv, isPad, applyRemoteState, connectRealtime, broadcastState, acts]);

  // O papel deste aparelho na sala muda sem derrubar a conexão, para nenhuma mensagem se perder na troca.
  useEffect(() => {
    cloudTransportRef.current?.setHost(acting, ownsDesembola(roomRef.current, deviceRef.current) ? roomRef.current : undefined);
  }, [acting]);
  useEffect(() => {
    if (acting && (room.activeGame === 'desembola' || room.connectionMode === 'multi')) cloudTransportRef.current?.keepState(room);
  }, [acting, room]);

  // Celular: apresenta a própria chave pública a quem abriu a sala, antes de qualquer partida. O segredo não sai daqui.
  const deviceKeyRef = useRef<string | null>(null);
  const sayHello = useCallback(() => {
    if (deviceKeyRef.current) {
      cloudTransportRef.current?.sendPlayerAction(currentUserId, 'DESEMBOLA_HELLO', { publicKey: deviceKeyRef.current });
    }
  }, [currentUserId]);
  const choseDesembola = room.activeGame === 'desembola';
  useEffect(() => {
    if (isHost) return;
    let cancelled = false;
    void import('./desembolaDevice').then(({ deviceKeys }) => {
      if (cancelled) return;
      deviceKeyRef.current = deviceKeys().publicKey;
      sayHello();
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [isHost, activeRoomCode, choseDesembola, sayHello]);

  // Pedido de entrada: repete até quem conduz confirmar o lugar e a sala dele chegar com esta pessoa na lista.
  const seated = room.players.some((p) => p.id === currentUserId || p.deviceClientId === currentUserId);
  const seatAt = seat?.at;
  useEffect(() => {
    if (seat?.accepted && seated) {
      cloudTransportRef.current?.cancelJoinRequest();
      setSeat(null);
    }
  }, [seat, seated]);
  const askSeat = useCallback(() => {
    const join = pendingSeatRef.current;
    const cloud = cloudTransportRef.current;
    const pending = seatRef.current;
    if (!join || !cloud || pending?.roomCode !== join.roomCode || roomRef.current.roomId !== join.roomCode) return;
    if (pending.accepted) {
      cloud.requestSync();
      return;
    }
    sayHello();
    cloud.sendJoinRequest(join);
  }, [sayHello]);
  useEffect(() => {
    if (!seatAt) return;
    const retries = SEAT_RETRIES_MS.map((ms) => window.setTimeout(askSeat, ms));
    const late = window.setTimeout(() => {
      const join = pendingSeatRef.current;
      if (!join || seatRef.current?.accepted) return;
      setSeat((prev) => prev && { ...prev, late: true });
      // Só celulares, e quem abriu a sala sumiu: entra pela cópia já recebida, como sempre foi nos outros jogos.
      if (roomRef.current.connectionMode === 'multi') emitPartyProtocolMessage({
        type: 'JOIN_REQUEST',
        payload: { ...join, playerName: join.name },
        timestamp: Date.now()
      });
    }, SEAT_LATE_MS);
    return () => {
      retries.forEach((timer) => window.clearTimeout(timer));
      window.clearTimeout(late);
    };
  }, [seatAt, askSeat]);
  const retrySeat = useCallback(() => {
    setSeat((prev) => prev && { ...prev, late: false, at: Date.now() });
    cloudTransportRef.current?.forceSync();
    askSeat();
  }, [askSeat]);
  const cancelSeat = useCallback(() => {
    pendingJoinRequestRef.current = null;
    pendingSeatRef.current = null;
    cloudTransportRef.current?.cancelJoinRequest();
    setSeat(null);
  }, []);

  const reconnectRoom = useCallback(() => {
    reconnectAttemptRef.current = 0;
    setConnectionStatus('Reconnecting');
    connectRealtime();
    cloudTransportRef.current?.forceSync();
  }, [connectRealtime]);

  // Restore saved game state from localStorage when host clicks 'Resume Game'
  const resumeSavedGame = useCallback(() => {
    const saved = resumableRoom || loadRoomStateFromStorage(roomId);
    if (!saved) return;

    const restoredScreen: ScreenState =
      saved.screen === 'lobby' && saved.activeGame ? 'playing' : saved.screen;

    setResumableRoom(null);
    broadcastState(() => ({
      ...saved,
      screen: restoredScreen
    }));
  }, [resumableRoom, roomId, broadcastState]);

  // Dismiss the saved game prompt and clear localStorage backup
  const dismissSavedGame = useCallback(() => {
    setResumableRoom(null);
    clearRoomStateFromStorage(roomId);
  }, [roomId]);

  // Actions
  const updateScreen = (screen: ScreenState) => {
    broadcastState((prev) => ({ ...prev, screen }));
  };

  const selectGame = (gameId: GameId) => {
    setResumableRoom(null);
    broadcastState((prev) => ({
      ...prev,
      activeGame: gameId,
      screen: 'game-setup',
      // UX-04: o tema é por jogo; não herda o tema do jogo anterior (ex.: o tema fixo de Perguntas e Verdades).
      theme: prev.themeByGame?.[gameId] || 'Geral',
      // o modo de regras também é por jogo: ao escolher um jogo vale o padrão (programa, estilo CazéTV) com o preset dele
      customConfig: applyRuleset(gameId, { ...DEFAULT_GAME_CUSTOM_CONFIG, ...(prev.customConfig || {}) }, 'show'),
      timerConfig: getRulesetPreset(gameId, 'show')?.timer ?? prev.timerConfig,
      maxRounds: getRulesetPreset(gameId, 'show')?.rounds ?? prev.maxRounds,
      roundNumber: 1,
      roundLog: [],
      teams: syncTeamsRecordFromPlayers(prev.teams, prev.players, true)
    }));
  };

  const registerPlayer = (
    name: string,
    avatar?: string,
    color?: string,
    isFixed?: boolean,
    fixedId?: string,
    targetPlayerId?: string,
    role: PartyRole = 'player',
    targetRoomCodeOverride?: string
  ) => {
    const effectiveClientId = targetPlayerId || currentUserId;
    const currentRoom = roomRef.current;
    const effectiveRoomCode = (targetRoomCodeOverride || currentRoom.roomId || roomId || 'RODA').toUpperCase();

    // Código de uma sala que outro aparelho criou. A sala daqui não serve de base: começa vazia, sem dono e sem nada a
    // publicar, e o pedido sai assim que a conexão da sala nova abrir.
    if (effectiveRoomCode !== currentRoom.roomId.toUpperCase() && !isOwnRoom(effectiveRoomCode)) {
      pendingJoinRequestRef.current = {
        roomCode: effectiveRoomCode, clientId: effectiveClientId, name: name.trim(), avatar: validPlayerAvatar(avatar), color, role, fixedPlayerId: fixedId
      };
      pendingSeatRef.current = pendingJoinRequestRef.current;
      lastLocalUpdateRef.current = 0;
      lastDesembolaRef.current = undefined;
      setResumableRoom(null);
      setSeat({ roomCode: effectiveRoomCode, late: false, at: Date.now() });
      setRoom({ ...createDefaultRoom(effectiveRoomCode, ''), lastUpdated: 0 });
      return;
    }
    // De volta a uma sala criada aqui: parte da que ficou guardada, e a conexão da sala anterior não é usada.
    if (effectiveRoomCode !== currentRoom.roomId.toUpperCase()) {
      rememberOwnRoom(effectiveRoomCode);
      const { nextRoom } = claimOrRegisterPlayerInRoom(
        loadRoomStateFromStorage(effectiveRoomCode) || createDefaultRoom(effectiveRoomCode, currentUserId),
        { clientId: effectiveClientId, playerName: name, avatar, color, fixedPlayerId: fixedId, role, roomCode: effectiveRoomCode }
      );
      lastLocalUpdateRef.current = nextRoom.lastUpdated;
      cancelSeat();
      setRoom(nextRoom);
      saveRoom(nextRoom);
      return;
    }

    // O papel de agora, e não o de quando o botão foi desenhado: tocar de novo em Entrar chega aqui já na sala nova.
    if (!acts()) {
      const { nextRoom, claimedPlayer } = claimOrRegisterPlayerInRoom(currentRoom, {
        clientId: effectiveClientId,
        playerName: name,
        avatar,
        color,
        fixedPlayerId: fixedId,
        role,
        roomCode: effectiveRoomCode
      });

      const joinPayload = {
        roomCode: effectiveRoomCode,
        clientId: effectiveClientId,
        name: claimedPlayer.name,
        avatar: validPlayerAvatar(avatar),
        color: claimedPlayer.color,
        role,
        fixedPlayerId: claimedPlayer.fixedPlayerId
      };
      pendingJoinRequestRef.current = joinPayload;
      pendingSeatRef.current = joinPayload;
      setSeat({ roomCode: effectiveRoomCode, late: false, at: Date.now() });

      saveLastPartySession({
        clientId: effectiveClientId,
        roomCode: effectiveRoomCode,
        playerId: claimedPlayer.id,
        playerName: claimedPlayer.name,
        avatar: claimedPlayer.avatar,
        role,
        fixedPlayerId: claimedPlayer.fixedPlayerId,
        updatedAt: Date.now()
      });

      // Optimistic local state update without advancing lastLocalUpdateRef ahead of Host.
      // Sem ter recebido a sala, não há lista em que aparecer: o celular mostra que está entrando.
      if (currentRoom.lastUpdated) {
        setRoom((prev) => ({
          ...nextRoom,
          lastUpdated: prev.lastUpdated || 0
        }));
      }

      const dispatchJoinAcrossTransports = () => {
        if (unmountedRef.current || pendingJoinRequestRef.current !== joinPayload) return;

        emitPartyProtocolMessage({
          type: 'JOIN_REQUEST',
          payload: {
            clientId: effectiveClientId,
            playerName: claimedPlayer.name,
            avatar: joinPayload.avatar,
            color: claimedPlayer.color,
            fixedPlayerId: claimedPlayer.fixedPlayerId,
            role,
            roomCode: effectiveRoomCode
          },
          timestamp: Date.now()
        });

        emitPartyProtocolMessage({
          type: 'REQUEST_FULL_STATE',
          payload: {
            clientId: effectiveClientId,
            roomCode: effectiveRoomCode
          },
          timestamp: Date.now()
        });

        sayHello();
        if (cloudTransportRef.current) {
          cloudTransportRef.current.sendJoinRequest({
            name: claimedPlayer.name,
            avatar: joinPayload.avatar,
            color: claimedPlayer.color,
            role,
            fixedPlayerId: claimedPlayer.fixedPlayerId
          });
        }

        // Atomic REST Join on local/Node server
        fetch(`/api/rooms/${effectiveRoomCode}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Room-Write-Key': roomWriteKey() },
          body: JSON.stringify({
            clientId: effectiveClientId,
            playerName: claimedPlayer.name,
            avatar: joinPayload.avatar,
            color: claimedPlayer.color,
            fixedPlayerId: claimedPlayer.fixedPlayerId,
            role
          })
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((json) => {
            if (!unmountedRef.current && json?.state) {
              applyRemoteState(json.state as GameRoom);
            }
          })
          .catch(() => {});
      };

      dispatchJoinAcrossTransports();

      // Safety retries in case MQTT or Wi-Fi handshake was still warming up
      window.setTimeout(() => {
        if (unmountedRef.current) return;
        const synced = roomRef.current;
        const confirmedByHost =
          (synced.lastUpdated || 0) > 0 &&
          synced.players.some(
            (p) =>
              p.id === effectiveClientId ||
              p.deviceClientId === effectiveClientId ||
              (claimedPlayer.fixedPlayerId && p.fixedPlayerId === claimedPlayer.fixedPlayerId && p.connected)
          );
        if (!confirmedByHost) {
          dispatchJoinAcrossTransports();
        }
      }, 1500);

      window.setTimeout(() => {
        if (unmountedRef.current) return;
        const synced = roomRef.current;
        const confirmedByHost =
          (synced.lastUpdated || 0) > 0 &&
          synced.players.some(
            (p) =>
              p.id === effectiveClientId ||
              p.deviceClientId === effectiveClientId ||
              (claimedPlayer.fixedPlayerId && p.fixedPlayerId === claimedPlayer.fixedPlayerId && p.connected)
          );
        if (!confirmedByHost) {
          dispatchJoinAcrossTransports();
        }
      }, 3500);

      return;
    }

    broadcastState((prev) => {
      const { nextRoom, claimedPlayer } = claimOrRegisterPlayerInRoom(prev, {
        clientId: effectiveClientId,
        playerName: name,
        avatar,
        color,
        fixedPlayerId: fixedId,
        role,
        roomCode: effectiveRoomCode
      });

      saveLastPartySession({
        clientId: effectiveClientId,
        roomCode: nextRoom.roomId,
        playerId: claimedPlayer.id,
        playerName: claimedPlayer.name,
        avatar: claimedPlayer.avatar,
        role,
        fixedPlayerId: claimedPlayer.fixedPlayerId,
        updatedAt: Date.now()
      });

      return nextRoom;
    });
  };

  const addLobbyPlayer = (options: {
    id?: string;
    name: string;
    avatar?: string;
    color?: string;
    team?: TeamId;
    isFixedPlayer?: boolean;
    fixedPlayerId?: string;
  }) => {
    broadcastState((prev) => {
      const fixedDef = options.fixedPlayerId
        ? FIXED_PLAYERS.find((fp) => fp.id === options.fixedPlayerId)
        : FIXED_PLAYERS.find((fp) => fp.name.toLowerCase() === options.name.trim().toLowerCase());

      if (fixedDef) {
        const alreadyExists = prev.players.some(
          (p) =>
            p.fixedPlayerId === fixedDef.id ||
            p.name.trim().toLowerCase() === fixedDef.name.trim().toLowerCase()
        );
        if (alreadyExists) return prev;
      }

      const isFixed = Boolean(options.isFixedPlayer !== undefined ? options.isFixedPlayer : fixedDef);
      const fixedId = isFixed ? (fixedDef ? fixedDef.id : options.fixedPlayerId) : undefined;
      const finalName = isFixed && fixedDef ? fixedDef.name : options.name.trim();
      if (!finalName) return prev;

      // Case-insensitive duplicate check across all players in the room
      const validation = validateNewPlayerName(prev.players, finalName);
      if (!validation.valid) return prev;

      const generatedId =
        options.id ||
        (fixedId
          ? `fix-${fixedId}`
          : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

      const finalAvatar = resolvePlayerAvatar({
        explicitAvatar: options.avatar,
        playerId: generatedId,
        name: finalName,
        fixedPlayerId: fixedId,
        fixedDefaultAvatar: isFixed && fixedDef ? fixedDef.avatar : undefined,
        indexFallback: prev.players.length
      });
      const finalColor =
        options.color ||
        (isFixed && fixedDef ? fixedDef.color : COLORS[prev.players.length % COLORS.length]);

      savePlayerAvatarPreference([generatedId, finalName, fixedId], finalAvatar);
      if (options.avatar) {
        saveLastSelectedAvatar(finalAvatar);
      }

      const activeTeamIds = getActiveTeamIds(prev);
      const assignedTeam: TeamId =
        options.team && activeTeamIds.includes(options.team)
          ? options.team
          : pickLeastPopulatedTeam(prev.players, activeTeamIds);

      const newPlayer: Player = {
        id: generatedId,
        name: finalName,
        avatar: finalAvatar,
        color: finalColor,
        team: assignedTeam,
        isVip: prev.players.length === 0,
        score: 0,
        roundsPlayed: 0,
        roundsWon: 0,
        accuracy: 0,
        isFixedPlayer: isFixed,
        fixedPlayerId: fixedId,
        powerCards: { ligacao: false, troca: false, x2: false, menos1: false },
        connected: true,
        lastActive: Date.now(),
        connectionType: 'tv-local'
      };

      const updatedPlayers = [...prev.players, newPlayer];

      return {
        ...prev,
        players: updatedPlayers,
        teams: syncTeamsRecordFromPlayers(prev.teams, updatedPlayers, false)
      };
    });
  };

  const updatePlayerAvatar = (playerId: string, newAvatar: string) => {
    const clean = validPlayerAvatar(newAvatar);
    if (!clean) return;
    broadcastState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target) return prev;
      savePlayerAvatarPreference([target.id, target.name, target.fixedPlayerId], clean);
      saveLastSelectedAvatar(clean);
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, avatar: clean, lastActive: Date.now() } : p
        )
      };
    });
  };

  const removePlayer = (playerId: string) => {
    broadcastState((prev) => {
      const updatedPlayers = prev.players.filter((p) => p.id !== playerId);
      const removedDevice = prev.players.find((p) => p.id === playerId)?.deviceClientId;
      if (removedDevice) forgetDesembolaDevice(prev.roomId, removedDevice);
      if (updatedPlayers.length > 0 && !updatedPlayers.some((p) => p.isVip)) {
        updatedPlayers[0] = { ...updatedPlayers[0], isVip: true };
      }
      // limpa o jogador do estado do jogo em andamento (ordem de vez, papeis, palpites)
      const cleaned = removePlayerFromGameState(prev, playerId, updatedPlayers);

      return {
        ...cleaned,
        players: updatedPlayers,
        teams: syncTeamsRecordFromPlayers(prev.teams, updatedPlayers, false)
      };
    });
  };

  const switchPlayerTeam = (playerId: string, explicitTeam?: TeamId) => {
    broadcastState((prev) => {
      const activeTeamIds = getActiveTeamIds(prev);
      const updatedPlayers = prev.players.map((p) => {
        if (p.id === playerId) {
          const nextTeam: TeamId =
            explicitTeam && activeTeamIds.includes(explicitTeam)
              ? explicitTeam
              : cyclePlayerTeamId(p.team, activeTeamIds);
          return { ...p, team: nextTeam };
        }
        return p;
      });

      return {
        ...prev,
        players: updatedPlayers,
        teams: syncTeamsRecordFromPlayers(prev.teams, updatedPlayers, false)
      };
    });
  };

  const setRoomTeamCount = (nextTeamCount: 2 | 3 | 4) => {
    broadcastState((prev) => {
      const normalizedPlayers = normalizePlayersToTeamCount(prev.players, nextTeamCount);
      return {
        ...prev,
        teamCount: nextTeamCount,
        customConfig: {
          ...(prev.customConfig || DEFAULT_GAME_CUSTOM_CONFIG),
          teamCount: nextTeamCount
        },
        players: normalizedPlayers,
        teams: syncTeamsRecordFromPlayers(prev.teams, normalizedPlayers, false)
      };
    });
  };

  const pingPlayerDevice = (targetPlayerId: string) => {
    broadcastState((prev) => {
      const next = triggerPingOnPlayerInRoom(prev, targetPlayerId);
      const targetPlayer = next.players.find((p) => p.id === targetPlayerId);
      emitPartyProtocolMessage({
        type: 'PING_DEVICE',
        payload: {
          roomCode: next.roomId,
          targetPlayerId,
          targetClientId: targetPlayer?.deviceClientId
        },
        timestamp: Date.now()
      });
      return next;
    });
  };

  /** Troca de avatar feita pelo próprio jogador no celular: vale aqui na hora e chega à TV como pedido. */
  const changeOwnAvatar = (playerId: string, newAvatar: string) => {
    const avatar = validPlayerAvatar(newAvatar);
    if (!avatar) return;
    if (!acting) cloudTransportRef.current?.sendPlayerAction(playerId, 'SET_AVATAR', { avatar });
    broadcastState((prev) => applyAvatarRequest(prev, playerId, undefined, avatar));
  };

  const buzzReadyOnTv = (playerId: string) => {
    if (!acting) {
      cloudTransportRef.current?.sendPlayerAction(playerId, 'BUZZ_READY');
      fetch(`/api/rooms/${activeRoomCode}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionType: 'BUZZ_READY', playerId })
      }).catch(() => {});
    }
    broadcastState((prev) => {
      const next = triggerBuzzReadyInRoom(prev, playerId);
      const p = next.players.find((pl) => pl.id === playerId);
      if (p) {
        emitPartyProtocolMessage({
          type: 'PLAYER_BUZZ_READY',
          payload: {
            roomCode: next.roomId,
            playerId: p.id,
            playerName: p.name,
            avatar: p.avatar
          },
          timestamp: Date.now()
        });
      }
      return next;
    });
  };

  const regenerateRoomCode = (
    explicitCode?: string,
    modeOverride?: ConnectionMode,
    sessionKeyOverride?: string
  ) => {
    const newCode = (explicitCode || generateNewRoomCode()).toUpperCase();
    rememberOwnRoom(newCode);
    broadcastState((prev) => ({
      ...prev,
      roomId: newCode,
      hostId: currentUserId,
      sessionKey: sessionKeyOverride || `session_${newCode}_${Date.now().toString(36)}`,
      connectionMode: modeOverride || prev.connectionMode || 'host'
    }));
    return newCode;
  };

  const sendDesembolaAction: SendDesembolaAction = useCallback(async (action) =>
    desembolaEndpoint.current?.send(action) ?? { ok: false, reason: 'unavailable' }, []);

  /** Pede a partida ao aparelho que abriu a sala. Quem pede repete até ela começar; o id evita começar duas vezes. */
  const requestDesembolaStart = useCallback((request: DesembolaStartRequest) => {
    cloudTransportRef.current?.sendPlayerAction(currentUserId, 'DESEMBOLA_START', { ...request });
  }, [currentUserId]);

  const desembolaHost = choseDesembola && acting;
  const desembolaActive = choseDesembola && room.screen === 'playing';
  // Saiu da partida: a rodada guardada não serve mais. Na recarga isto não roda, e ela continua guardada.
  const conducted = useRef(false);
  useEffect(() => {
    if (conducted.current && !desembolaActive) removeStored('localStorage', desembolaHostKey(activeRoomCode));
    conducted.current = desembolaActive && desembolaHost;
  }, [activeRoomCode, desembolaActive, desembolaHost]);
  useEffect(() => {
    if (!desembolaActive) return;
    let cancelled = false;
    void import('./desembolaTransport').then(({ createDesembolaEndpoint }) => {
      if (cancelled) return;
      desembolaEndpoint.current = createDesembolaEndpoint({
        roomCode: activeRoomCode, clientId: currentUserId, host: desembolaHost,
        getRoom: () => roomRef.current,
        update: broadcastState,
        publish: (playerId, envelope) => cloudTransportRef.current?.sendPlayerAction(playerId, 'DESEMBOLA_ACTION', { ...envelope }),
        onOwnWords: (words) => {
          setDesembolaOwnWords((previous) => previous.join('|') === words.join('|') ? previous : words);
        },
      });
    }).catch(console.error);
    return () => {
      cancelled = true;
      desembolaEndpoint.current?.stop();
      desembolaEndpoint.current = null;
    };
  }, [activeRoomCode, broadcastState, currentUserId, desembolaActive, desembolaHost]);
  useEffect(() => { desembolaEndpoint.current?.sync(); }, [room.desembola?.id, room.desembola?.revision]);

  return {
    room,
    resumableRoom,
    resumeSavedGame,
    dismissSavedGame,
    connectionStatus,
    presenceCount: Math.max(presenceCount, room.players.filter((p) => p.connected).length || 1),
    presencePeers,
    reconnectRoom,
    broadcastState,
    sendDesembolaAction,
    desembolaOwnWords,
    desembolaHost,
    requestDesembolaStart,
    seat,
    retrySeat,
    cancelSeat,
    updateScreen,
    selectGame,
    registerPlayer,
    addLobbyPlayer,
    updatePlayerAvatar,
    changeOwnAvatar,
    removePlayer,
    switchPlayerTeam,
    setRoomTeamCount,
    pingPlayerDevice,
    buzzReadyOnTv,
    regenerateRoomCode,
    cloudStatus,
    forceSync: useCallback(() => {
      cloudTransportRef.current?.forceSync();
    }, [])
  };
}
