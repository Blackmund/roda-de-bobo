import type { GameRoom, GameId } from '../types/game';
import { publicFaixaRoom } from './naSuaFaixaEngine';
import { normalizeRoomState, ROOM_SCHEMA_VERSION } from './normalizeRoomState';
import { historyWinnerPlayerIds } from './matchWinners';

export const ROOM_STORAGE_PREFIX = 'rb_room_state_';

export const GLOBAL_ROOM_STORAGE_KEY = 'roda_de_bobo_room_state';

export const ACTIVE_STATE_STORAGE_KEY = 'RODA_DE_BOBO_ACTIVE_STATE';

/** INF-05: versão do formato salvo. Estados de versão maior (ou com forma inválida) são descartados; sem versão = legado, aceito e regravado. */
export { ROOM_SCHEMA_VERSION } from './normalizeRoomState';

/**
 * Returns true for games where the team/dupla plays and scores together as a collective unit
 * (so MVP must NOT be counted individually).
 */
export function isTeamCollectiveGame(gameId?: GameId | null): boolean {
  return gameId === 'tem-ou-nao-tem' || gameId === 'proibido' || gameId === 'duvido' || gameId === 'mimica' || gameId === 'mega-resenha' || gameId === 'repetente' || gameId === 'como-eu-pinto';
}

/**
 * Computes the number of session trophies (🏆) earned by each player in the current session.
 */
export function computePlayerSessionTrophies(room: GameRoom | null | undefined): Record<string, number> {
  const trophies: Record<string, number> = {};
  if (!room) return trophies;

  const history = room.sessionStats?.history || [];
  history.forEach((entry) => {
    // Jogo individual (registro novo): o trofeu e so de quem venceu (ou de cada um, na vitoria dividida).
    // Antes a equipe do campeao inteira levava trofeu, mesmo quem fez 0 ponto.
    if (entry.scoring === 'individual' && Array.isArray(entry.winnerPlayerIds)) {
      entry.winnerPlayerIds.forEach((id) => (trophies[id] = (trophies[id] || 0) + 1));
      return;
    }
    const isCollective = isTeamCollectiveGame(entry.gameId);
    if (!isCollective && entry.mvp?.playerId) {
      trophies[entry.mvp.playerId] = (trophies[entry.mvp.playerId] || 0) + 1;
    }
    historyWinnerPlayerIds(entry).forEach((id) => (trophies[id] = (trophies[id] || 0) + 1));
  });

  return trophies;
}

/**
 * Determines whether a room state has meaningful progress worth persisting in localStorage.
 */
export function isRoomWorthSaving(room: GameRoom | null | undefined): boolean {
  if (!room || !room.roomId) return false;
  return (
    room.screen !== 'lobby' ||
    room.activeGame !== null ||
    room.roundNumber > 1 ||
    (room.teams?.A?.score || 0) > 0 ||
    (room.teams?.B?.score || 0) > 0 ||
    (room.sessionStats?.totalMatches || 0) > 0 ||
    (room.players?.length || 0) > 0
  );
}

/**
 * Determines whether a saved room state represents an active or resumable session
 * that should trigger the 'Resume Game' prompt in the Lobby after a browser refresh.
 */
export function isResumableGame(room: GameRoom | null | undefined): boolean {
  if (!room || !room.roomId || room.screen === 'mode-select') return false;
  return (
    room.screen !== 'lobby' ||
    room.activeGame !== null ||
    room.roundNumber > 1
  );
}

/** Sala salva ha no maximo isso continua "em jogo" depois de recarregar a TV. */
export const AUTO_RESUME_MAX_AGE_MS = 30 * 60 * 1000;

/**
 * F5 na TV no meio de uma partida: volta sozinha para a mesma partida quando a sala salva estava em jogo
 * (jogando, nas regras ou no fim de partida) e foi atualizada ha menos de 30 min. Senao, o lobby oferece retomar.
 */
export function shouldAutoResume(room: GameRoom | null | undefined, now = Date.now()): boolean {
  if (!room || !isResumableGame(room) || !room.activeGame) return false;
  if (!['playing', 'rules', 'game-over', 'round-summary'].includes(room.screen)) return false;
  const age = now - (room.lastUpdated || 0);
  // Só celulares: a data vem do relógio de quem mexeu por último, que pode estar um pouco adiantado.
  return age >= (room.connectionMode === 'multi' ? -AUTO_RESUME_MAX_AGE_MS : 0) && age <= AUTO_RESUME_MAX_AGE_MS;
}

/**
 * Computes the accurate match score for a resumable room without double-counting
 * round scores that have already been accumulated into team totals at round end / game over.
 */
export function getResumableMatchScore(room: GameRoom): { scoreA: number; scoreB: number } {
  const baseA = room.teams?.A?.score || 0;
  const baseB = room.teams?.B?.score || 0;

  if (room.screen !== 'playing') {
    return { scoreA: baseA, scoreB: baseB };
  }

  let liveRoundA = 0;
  let liveRoundB = 0;

  if (room.activeGame === 'tem-ou-nao-tem' && room.temOuNaoTem) {
    liveRoundA = room.temOuNaoTem.roundScore?.A || 0;
    liveRoundB = room.temOuNaoTem.roundScore?.B || 0;
  } else if (room.activeGame === 'proibido' && room.proibido) {
    if (room.proibido.speakerTeam === 'A') {
      liveRoundA = room.proibido.roundScore || 0;
    } else {
      liveRoundB = room.proibido.roundScore || 0;
    }
  }

  return {
    scoreA: baseA + liveRoundA,
    scoreB: baseB + liveRoundB
  };
}

/**
 * Persists the current GameRoom state into localStorage.
 */
export function saveRoomStateToStorage(
  room: GameRoom,
  storage?: Pick<Storage, 'setItem'>
): boolean {
  if (!isRoomWorthSaving(room)) return false;

  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) return false;

  try {
    const serialized = JSON.stringify({ ...publicFaixaRoom(room), schemaVersion: ROOM_SCHEMA_VERSION });
    const roomKey = `${ROOM_STORAGE_PREFIX}${room.roomId.toUpperCase()}`;
    // uma chave por sala (antes a mesma sala ia para 3 chaves); as chaves globais antigas so sao lidas
    targetStorage.setItem(roomKey, serialized);
    const legacy = targetStorage as Partial<Pick<Storage, 'removeItem'>>;
    legacy.removeItem?.(GLOBAL_ROOM_STORAGE_KEY);
    legacy.removeItem?.(ACTIVE_STATE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads a previously saved GameRoom state from localStorage for the given roomId.
 */
export function loadRoomStateFromStorage(
  roomId: string,
  storage?: Pick<Storage, 'getItem'>
): GameRoom | null {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) return null;

  try {
    const normalizedId = roomId.toUpperCase();
    const roomKey = `${ROOM_STORAGE_PREFIX}${normalizedId}`;
    const raw =
      targetStorage.getItem(roomKey) ||
      targetStorage.getItem(GLOBAL_ROOM_STORAGE_KEY) ||
      targetStorage.getItem(ACTIVE_STATE_STORAGE_KEY);
    if (!raw) return null;

    // mesma porta de entrada de todo estado que chega (servidor, MQTT, BroadcastChannel, armazenamento)
    const parsed = normalizeRoomState(JSON.parse(raw));
    if (!parsed) return null;
    if (parsed.roomId.toUpperCase() !== normalizedId) return null;
    if (!isRoomWorthSaving(parsed)) return null;

    return parsed;
  } catch {
    return null;
  }
}

/**
 * Clears the persisted GameRoom state from localStorage for the given roomId.
 */
export function clearRoomStateFromStorage(
  roomId: string,
  storage?: Pick<Storage, 'removeItem'>
): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) return;

  try {
    const roomKey = `${ROOM_STORAGE_PREFIX}${roomId.toUpperCase()}`;
    targetStorage.removeItem(roomKey);
    targetStorage.removeItem(GLOBAL_ROOM_STORAGE_KEY);
    targetStorage.removeItem(ACTIVE_STATE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
