import React, { lazy, useState, useEffect, useRef } from 'react';
import { GameRoom, Player, GameId, TeamId, LimitePowerCardType } from '../../types/game';
import { sounds } from '../../utils/soundEffects';
import {
  Crown,
  Sparkles,
  Send,
  EyeOff,
  Eye,
  Minus,
  CheckCircle2,
  Gavel,
  AlertTriangle,
  Check,
  PhoneCall,
  RotateCw,
  Play,
  Volume2,
  Coins,
  Shuffle,
  Calculator,
  Lock,
  Clock,
  Infinity,
  ArrowRight
} from 'lucide-react';
import {
  createFull52Deck,
  validateSuitAscendingOrder,
  autoSortSameSuitCards,
  dealValidRandomHand,
  computeOfficialQuestionAnswer,
  formatOfficialQuestionText,
  formatCardValueLabel,
  SUIT_META,
  OFFICIAL_11_QUESTIONS,
  PVCard
} from '../../utils/perguntasEVerdadesEngine';

import { FIXED_PLAYERS } from '../../utils/fixedPlayers';
import { ensureStrictForbiddenWordsCount } from '../../utils/proibidoGoldenDatabase';
import {
  applyProibidoCardOutcome,
  getProibidoPlayerRole,
  getNextProibidoTurnInfo
} from '../../utils/proibidoRound';
import { LIMITE_POWER_CARD_META } from '../../utils/limiteRound';
import { RetroAvatarPicker, RetroAvatarModal } from '../RetroAvatarPicker';
import {
  RETRO_AVATARS,
  loadLastSelectedAvatar,
  resolvePlayerAvatar,
  saveLastSelectedAvatar,
  savePlayerAvatarPreference
} from '../../utils/retroAvatars';
import {
  resolveActiveControllerTimer,
  triggerCountdownHaptic,
  advanceControllerTimerOneSecond,
  safeVibrate
} from '../../utils/hapticFeedback';
import {
  PartyRole,
  findBoundPlayerForDevice,
  loadLastPartySession,
  clearLastPartySession,
  triggerBuzzReadyInRoom
} from '../../utils/partyNetworkEngine';
import { ScreenMobileJoin } from './ScreenMobileJoin';
import { JoinWaiting } from './JoinWaiting';
import type { PendingSeat } from '../../utils/roomManager';
import { ScreenMobileController } from './ScreenMobileController';
import { ControllerAvatarBar } from './ControllerAvatarBar';
import { isBetweenRounds } from '../../utils/avatarChoice';
import { resolveSwapPair } from '../../utils/limiteSwap';
import { MobileStandaloneGameView } from './MobileStandaloneGameView';
import {
  TEAM_META,
  getActiveTeamIds,
  getNextTeamId,
  resolveCurrentTurnSpotlight
} from '../../utils/teamUtils';
import { repetenteWriters, submitRepetenteAnswer } from '../../utils/repetenteEngine';
import { currentValue as respostasValue, pickPosition as respostasPick } from '../../utils/respostasEngine';
import { estadiosCluesShown, estadiosValue } from '../../utils/estadiosEngine';
import { DrawingCanvas } from '../DrawingCanvas';
import { PINTO_COLORS, addStroke as pintoAddStroke, clearDrawing as pintoClear, undoStroke as pintoUndo } from '../../utils/comoEuPintoEngine';
import { PlayerMark } from '../rdb/PlayerMark';
import { resolveControllerViewTarget } from './controllerRouting';
import { IconText } from '../rdb/rdbIcons';

// Cada controle de jogo (e o fim de jogo) e baixado so quando aparece: o celular nao leva o Com Terra,
// o desenho do Pinto etc. junto com o controle inicial.
const AdedanhaController = lazy(() => import('./games/AdedanhaController').then((m) => ({ default: m.AdedanhaController })));
const DesembolaController = lazy(() => import('./games/DesembolaController').then((m) => ({ default: m.DesembolaController })));
const NaSuaFaixaController = lazy(() => import('./games/NaSuaFaixaController').then((m) => ({ default: m.NaSuaFaixaController })));
const MimicaController = lazy(() => import('./games/MimicaController').then((m) => ({ default: m.MimicaController })));
const QuemSouEuController = lazy(() => import('./games/QuemSouEuController').then((m) => ({ default: m.QuemSouEuController })));
const MegaResenhaController = lazy(() => import('./games/MegaResenhaController').then((m) => ({ default: m.MegaResenhaController })));
const RepetenteController = lazy(() => import('./games/RepetenteController').then((m) => ({ default: m.RepetenteController })));
const RespostasSemPerguntasController = lazy(() => import('./games/RespostasSemPerguntasController').then((m) => ({ default: m.RespostasSemPerguntasController })));
const PontinhosController = lazy(() => import('./games/PontinhosController').then((m) => ({ default: m.PontinhosController })));
const GeoGuessController = lazy(() => import('./games/GeoGuessController').then((m) => ({ default: m.GeoGuessController })));
const ComTerraController = lazy(() => import('./games/ComTerraController').then((m) => ({ default: m.ComTerraController })));
const ComoEuPintoController = lazy(() => import('./games/ComoEuPintoController').then((m) => ({ default: m.ComoEuPintoController })));
const PerguntasEVerdadesController = lazy(() => import('./games/PerguntasEVerdadesController').then((m) => ({ default: m.PerguntasEVerdadesController })));
const TemOuNaoTemController = lazy(() => import('./games/TemOuNaoTemController').then((m) => ({ default: m.TemOuNaoTemController })));
const NotaController = lazy(() => import('./games/NotaController').then((m) => ({ default: m.NotaController })));
const ProibidoController = lazy(() => import('./games/ProibidoController').then((m) => ({ default: m.ProibidoController })));
const DuvidoController = lazy(() => import('./games/DuvidoController').then((m) => ({ default: m.DuvidoController })));
const LimiteController = lazy(() => import('./games/LimiteController').then((m) => ({ default: m.LimiteController })));
const MasterRemoteController = lazy(() => import('./games/MasterRemoteController').then((m) => ({ default: m.MasterRemoteController })));
const MobileGameOverView = lazy(() => import('./MobileGameOverView').then((m) => ({ default: m.MobileGameOverView })));

interface ControllerViewProps {
  room: GameRoom;
  currentPlayerId: string;
  connectionStatus?: 'Connected' | 'Reconnecting' | 'Offline';
  isPadMode?: boolean;
  onRegisterPlayer: (
    name: string,
    avatar?: string,
    color?: string,
    isFixed?: boolean,
    fixedId?: string,
    targetPlayerId?: string,
    role?: PartyRole,
    targetRoomCodeOverride?: string
  ) => void;
  /** Entrada ainda não confirmada por quem conduz a sala. */
  seat?: PendingSeat | null;
  onRetrySeat?: () => void;
  onCancelSeat?: () => void;
  onUpdateRoom: (updater: (prev: GameRoom) => GameRoom) => void;
  onSwitchToHostMode?: () => void;
  onBuzzReady?: (playerId: string) => void;
  /** Troca de avatar do próprio jogador: chega à TV como pedido, também no meio do Desembola. */
  onChangeAvatar?: (playerId: string, avatar: string) => void;
  onStartMatchFromController?: (gameId: GameId, theme: string) => void;
  onNextRound?: () => void;
  onForceSync?: () => void;
  sendDesembolaAction?: import('../../types/desembola').SendDesembolaAction;
  desembolaOwnWords?: readonly string[];
  /** Este aparelho roda o motor do Desembola (criou a sala e virou controle). */
  desembolaHost?: boolean;
}

const COLORS = ['#FF1E56', '#17B8B8', '#FF6B00', '#9D00FF', '#00FF66', '#FFD600'];

export const ControllerView: React.FC<ControllerViewProps> = ({
  room,
  currentPlayerId,
  connectionStatus = 'Connected',
  isPadMode = false,
  onRegisterPlayer,
  seat,
  onRetrySeat,
  onCancelSeat,
  onUpdateRoom,
  onSwitchToHostMode,
  onBuzzReady,
  onChangeAvatar,
  onStartMatchFromController,
  onNextRound,
  onForceSync,
  sendDesembolaAction,
  desembolaOwnWords,
  desembolaHost
}) => {
  const savedPartySession = loadLastPartySession();
  const player = findBoundPlayerForDevice(room, currentPlayerId, savedPartySession);
  const [forceJoinScreen, setForceJoinScreen] = useState(false);

  // Registration Form State
  const [name, setName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<string>(() =>
    loadLastSelectedAvatar(RETRO_AVATARS[0])
  );
  const [selectedColor, setSelectedColor] = useState(COLORS[0]);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [showProfileAvatarModal, setShowProfileAvatarModal] = useState(false);

  // Jogo do Limite Input State
  const [limiteGuess, setLimiteGuess] = useState<string>('');
  const [isEditingLimiteGuess, setIsEditingLimiteGuess] = useState<boolean>(false);
  const [selectedSwapTarget2, setSelectedSwapTarget2] = useState<string>('');
  const [selectedSwapTarget, setSelectedSwapTarget] = useState<string>('');
  const [repetenteDraft, setRepetenteDraft] = useState<string>('');
  const [pintoColor, setPintoColor] = useState<string>('#0A0B1E');

  // Reset secret guess input state when round or question changes
  useEffect(() => {
    setLimiteGuess('');
    setIsEditingLimiteGuess(false);
  }, [room.roundNumber, room.limite?.roundData?.pergunta]);

  // Jogo do Duvido Auction Bid State
  const [customBid, setCustomBid] = useState<number>(1);

  // Jogo da Nota Hold to View State

  // Tem ou Não Tem Guess State
  const [temGuess, setTemGuess] = useState('');
  const [entryMode, setEntryMode] = useState<'fixed' | 'guest'>('fixed');
  const [isMasterRemoteMode, setIsMasterRemoteMode] = useState(false);
  const [pvBidInput, setPvBidInput] = useState<number>(1);
  const [pvCalcQuestionNum, setPvCalcQuestionNum] = useState<number>(2);

  // --- MOBILE CONTROLLER TIMER & HAPTIC FEEDBACK (navigator.vibrate) LOGIC ---
  const activeTimer = resolveActiveControllerTimer(room);
  const lastVibratedSecondRef = useRef<number | null>(null);
  const onUpdateRoomRef = useRef(onUpdateRoom);
  onUpdateRoomRef.current = onUpdateRoom;

  // Trigger navigator.vibrate haptic feedback on mobile controllers during the last 5 seconds (5..1) and on 0
  useEffect(() => {
    if (activeTimer.isInfinite || activeTimer.secondsRemaining === null) {
      lastVibratedSecondRef.current = null;
      return;
    }

    const sec = activeTimer.secondsRemaining;

    if (activeTimer.active && sec >= 1 && sec <= 5) {
      if (lastVibratedSecondRef.current !== sec) {
        lastVibratedSecondRef.current = sec;
        triggerCountdownHaptic(sec, { isActive: true, isInfinite: false });
        sounds.playTick();
      }
      return;
    }

    if (sec === 0 && lastVibratedSecondRef.current !== null && lastVibratedSecondRef.current !== 0) {
      lastVibratedSecondRef.current = 0;
      triggerCountdownHaptic(0, { isActive: true, isInfinite: false });
      sounds.playBuzzer();
      return;
    }

    if (sec > 5) {
      lastVibratedSecondRef.current = sec;
    }
  }, [activeTimer.active, activeTimer.isInfinite, activeTimer.secondsRemaining]);

  // Autonomous countdown fallback for Mobile Controllers / Master Remote when activeTimer.active is true
  useEffect(() => {
    if (
      activeTimer.isInfinite ||
      !activeTimer.active ||
      activeTimer.secondsRemaining === null ||
      activeTimer.secondsRemaining <= 0
    ) {
      return;
    }

    const isLeaderDevice =
      room.connectionMode === 'multi' &&
      (Boolean(player?.isVip) || room.players[0]?.id === player?.id);
    const delayMs = isLeaderDevice ? 1050 : 1550;

    const timeout = window.setTimeout(() => {
      onUpdateRoomRef.current((prev) => advanceControllerTimerOneSecond(prev).nextRoom);
    }, delayMs);

    return () => window.clearTimeout(timeout);
  }, [
    activeTimer.active,
    activeTimer.isInfinite,
    activeTimer.secondsRemaining,
    activeTimer.gameId,
    room.connectionMode,
    player?.id,
    player?.isVip
  ]);

  const handleToggleMobileTimer = () => {
    sounds.playPowerup();
    onUpdateRoom((prev) => {
      if (prev.timerConfig === 0) return prev;
      if (prev.activeGame === 'proibido' && prev.proibido) {
        const nextActive = !prev.proibido.timerActive;
        return {
          ...prev,
          proibido: {
            ...prev.proibido,
            phase: nextActive ? 'PLAYING' : prev.proibido.phase,
            timerActive: nextActive
          }
        };
      }
      if (prev.activeGame === 'duvido' && prev.duvido && prev.duvido.phase === 'EXECUTION') {
        return {
          ...prev,
          duvido: {
            ...prev.duvido,
            timerActive: !prev.duvido.timerActive
          }
        };
      }
      if (prev.activeGame === 'limite' && prev.limite && prev.limite.phase === 'SECRET_GUESS') {
        return {
          ...prev,
          limite: {
            ...prev.limite,
            timerActive: !prev.limite.timerActive
          }
        };
      }
      return prev;
    });
  };

  const renderMobileTurnSpotlightBanner = () => {
    if (room.screen !== 'playing') return null;
    const spotlight = resolveCurrentTurnSpotlight(room);
    if (!spotlight) return null;

    const isMeActive = Boolean(player && spotlight.activePlayer?.id === player.id);
    const isMyTeamActive = Boolean(player && spotlight.activeTeamId && spotlight.activeTeamId === player.team);
    const teamMeta = spotlight.activeTeamId ? TEAM_META[spotlight.activeTeamId] : null;

    return (
      <div
        data-testid="controller-turn-spotlight-banner"
        className={`border-2 px-3 py-2.5 flex items-center justify-between gap-2.5 transition-all ${
          isMeActive
            ? 'border-emerald-400 bg-gradient-to-r from-emerald-950/90 via-[#071812] to-black shadow-[0_0_20px_rgba(16,185,129,0.4)] animate-pulse'
            : isMyTeamActive
            ? `${teamMeta?.borderClass || 'border-cyan-400'} bg-[#090b14] ${teamMeta?.glowShadow || ''}`
            : 'border-white/15 bg-[#090b14]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 bg-black border border-white/25 flex items-center justify-center text-xl shrink-0">
            <PlayerMark p={spotlight.activePlayer} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-1.5 py-0.5 text-[9px] font-mono-code font-bold uppercase tracking-wider ${
                  isMeActive
                    ? 'bg-emerald-400 text-black'
                    : isMyTeamActive
                    ? 'bg-cyan-400 text-black'
                    : 'bg-white/15 text-slate-200'
                }`}
              >
                {isMeActive
                  ? <IconText icon="flame">É A SUA VEZ AGORA!</IconText>
                  : isMyTeamActive
                  ? <IconText icon="bolt">{`VEZ DA SUA ${teamMeta?.equipeLabel || 'EQUIPE'}`}</IconText>
                  : <IconText icon="target">VEZ NA MESA</IconText>}
              </span>
              {teamMeta && (
                <span className={`text-[9px] font-mono-code font-bold uppercase ${teamMeta.textClass}`}>
                  {teamMeta.equipeLabel}
                </span>
              )}
            </div>
            <div className="font-anton text-sm text-white uppercase tracking-wide truncate mt-0.5">
              {spotlight.activePlayer ? spotlight.activePlayer.name : spotlight.headline}
            </div>
            <div className="text-[10px] font-mono-code text-slate-300 whitespace-normal break-words leading-snug mt-0.5">
              {spotlight.actionInstruction}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderMobileTimerBanner = () => {
    if (room.screen !== 'playing') return null;
    if (
      room.activeGame !== 'limite' &&
      room.activeGame !== 'duvido' &&
      room.activeGame !== 'proibido'
    ) {
      return null;
    }

    if (activeTimer.isInfinite) {
      return (
        <div
          data-testid="controller-timer-banner"
          className="border border-cyan-400/50 bg-[#090b14] px-3 py-2 flex items-center justify-between"
        >
          <span className="text-[10px] font-mono-code text-slate-400 font-bold uppercase">
            CRONÔMETRO DA RODADA:
          </span>
          <span className="flex items-center gap-1.5 font-anton text-sm text-cyan-300 uppercase">
            <Infinity className="w-5 h-5 stroke-[2.25] shrink-0 aspect-square text-cyan-400" />
            <span>LIVRE</span>
          </span>
        </div>
      );
    }

    if (activeTimer.secondsRemaining === null) return null;

    const isCritical = activeTimer.isLastFiveSeconds;
    const isZero = activeTimer.secondsRemaining === 0;

    return (
      <div
        data-testid="controller-timer-banner"
        className={`border-2 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-all ${
          isCritical
            ? 'border-rose-500 bg-rose-950/80 shadow-neon-rose animate-pulse'
            : isZero
            ? 'border-rose-600 bg-rose-950/90'
            : activeTimer.active
            ? 'border-cyan-400 bg-cyan-950/30'
            : 'border-slate-700 bg-[#090b14]'
        }`}
      >
        <div className="flex items-center gap-2">
          <Clock
            size={16}
            className={isCritical || isZero ? 'text-rose-400' : 'text-cyan-400'}
          />
          <div>
            <div className="text-[9px] font-mono-code text-slate-300 font-bold uppercase">
              {activeTimer.phaseLabel || 'CRONÔMETRO'}
            </div>
            <div
              data-testid="controller-timer-seconds"
              className={`font-anton text-2xl leading-none ${
                isCritical || isZero ? 'text-rose-300' : 'text-white'
              }`}
            >
              {activeTimer.secondsRemaining}s
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isCritical && (
            <span
              data-testid="controller-haptic-badge"
              className="px-2 py-1 bg-rose-500 text-white font-mono-code text-[10px] font-bold uppercase tracking-wider"
            >
              <IconText icon="vibrate">VIBRAÇÃO HÁPTICA ({activeTimer.secondsRemaining}S)</IconText>
            </span>
          )}
          {!isZero && room.activeGame === 'limite' && (
            <span
              data-testid="controller-auto-timer-badge"
              className="px-2.5 py-1 border border-cyan-500/40 bg-cyan-950/40 text-cyan-300 font-mono-code text-[10px] font-bold uppercase"
            >
              <IconText icon="check">SINCRONIZADO COM A TELA</IconText>
            </span>
          )}
          {!isZero && room.activeGame !== 'limite' && (
            <button
              type="button"
              data-testid="controller-toggle-timer-btn"
              onClick={handleToggleMobileTimer}
              className={`min-h-[44px] px-3 py-2 border font-mono-code text-xs font-bold uppercase cursor-pointer ${
                activeTimer.active
                  ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                  : 'border-emerald-400 bg-emerald-600 text-white'
              }`}
            >
              <IconText icon={activeTimer.active ? 'pause' : 'play'}>{activeTimer.active ? 'PAUSAR' : 'INICIAR TEMPO'}</IconText>
            </button>
          )}
        </div>
      </div>
    );
  };

  const viewTarget = resolveControllerViewTarget({
    isPadMode,
    hasPlayer: Boolean(player),
    forceJoinScreen,
    roomScreen: room.screen,
    isMasterRemoteMode
  });

  // Modo "1 Celular como Prancheta" (?pad=1): conecta direto na sala sem exigir cadastro de jogador.
  if (viewTarget === 'pad') {
    if (room.activeGame === 'como-eu-pinto' && room.comoEuPinto) {
      const drawerPlayer =
        room.players.find((p) => p.id === room.comoEuPinto?.drawerPlayerId) || room.players[0];
      if (drawerPlayer) {
        return (
          <ComoEuPintoController
            room={room}
            player={drawerPlayer}
            onUpdateRoom={onUpdateRoom}
            wrapIfMultiMode={(content) => content}
            pintoColor={pintoColor}
            setPintoColor={setPintoColor}
            isSharedPad={true}
          />
        );
      }
    }

    return (
      <div
        data-testid="controller-pad-waiting"
        className="min-h-[calc(100dvh-44px)] bg-[#0a0b1e] text-[#f5f2eb] p-6 flex flex-col items-center justify-center text-center gap-4"
      >
        <div className="border-2 border-[#17b8b8] bg-[#10122b] p-6 max-w-sm w-full space-y-3">
          <span className="inline-block bg-[#17b8b8] text-[#0a0b1e] px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider">
            Prancheta conectada · Sala {room.roomId}
          </span>
          <h2 className="font-anton text-2xl uppercase tracking-wide m-0">
            Aguardando o jogo começar na TV
          </h2>
          <p className="text-xs text-[#b9bdd4] m-0">
            Assim que a partida de Como eu pinto iniciar na TV, a folha de desenho vai abrir aqui automaticamente.
          </p>
          {onForceSync && (
            <button
              type="button"
              onClick={onForceSync}
              className="w-full py-2.5 border-2 border-[#17b8b8] bg-[#0a0b1e] text-[#f5f2eb] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
            >
              Sincronizar agora
            </button>
          )}
        </div>
      </div>
    );
  }

  if (seat && (!seat.accepted || !player)) {
    return <JoinWaiting roomCode={seat.roomCode} late={seat.late} onRetry={onRetrySeat} onCancel={onCancelSeat} />;
  }

  // If player not registered yet or chose to switch player/leave
  if (viewTarget === 'join' || !player) {
    const searchParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const roomParam = searchParams?.get('join') || searchParams?.get('room') || '';

    return (
      <ScreenMobileJoin
        room={room}
        currentClientId={currentPlayerId}
        connectionStatus={connectionStatus}
        initialRoomCodeFromUrl={roomParam || (room.roomId !== 'BOBO' ? room.roomId : '')}
        hasQrRoomParam={Boolean(roomParam)}
        onJoinSession={({ roomCode, playerName, avatar, role, fixedPlayerId, color }) => {
          setForceJoinScreen(false);
          setIsMasterRemoteMode(role === 'master');
          onRegisterPlayer(
            playerName,
            avatar,
            color,
            Boolean(fixedPlayerId),
            fixedPlayerId,
            currentPlayerId,
            role,
            roomCode
          );
        }}
        onSwitchToHostMode={onSwitchToHostMode}
        onForceSync={onForceSync}
      />
    );
  }

  // --- LOBBY / SETUP / MODE SELECT SCREEN (ScreenMobileController with Buzz Ready & Master Remote) ---
  if (viewTarget === 'lobby-controller') {
    const currentRole: PartyRole =
      isMasterRemoteMode || player.connectionType === 'master' || player.isMasterControl
        ? 'master'
        : 'player';

    return (
      <ScreenMobileController
        room={room}
        player={player}
        seat={seat}
        role={currentRole}
        onChangeRole={(nextRole) => {
          setIsMasterRemoteMode(nextRole === 'master');
          onUpdateRoom((prev) => ({
            ...prev,
            players: prev.players.map((p) =>
              p.id === player.id
                ? {
                    ...p,
                    connectionType: nextRole === 'master' ? 'master' : 'mobile',
                    isMasterControl: nextRole === 'master'
                  }
                : p
            )
          }));
        }}
        onSyncState={() => {
          onForceSync?.();
        }}
        onLeaveOrSwitchPlayer={() => {
          clearLastPartySession();
          setForceJoinScreen(true);
        }}
        onBuzzReady={() => {
          if (onBuzzReady) {
            onBuzzReady(player.id);
          } else {
            onUpdateRoom((prev) => triggerBuzzReadyInRoom(prev, player.id));
          }
        }}
        onUpdateRoom={onUpdateRoom}
        onChangeAvatar={onChangeAvatar}
        onStartMatchFromController={onStartMatchFromController && ((gameId, theme) => {
          // Desembola só com celulares: quem manda começar também joga, então vai para o tabuleiro e não para o painel.
          if (gameId === 'desembola' && room.connectionMode === 'multi') setIsMasterRemoteMode(false);
          onStartMatchFromController(gameId, theme);
        })}
      />
    );
  }

  // Entre rodadas e no fim da partida o topo ganha a cara do jogador, tocável. Durante a rodada, nunca.
  const avatarMoment = viewTarget === 'game-over' ? 'Fim de partida' : isBetweenRounds(room) ? 'Rodada encerrada' : null;
  const withAvatarBar = (content: React.ReactNode) =>
    avatarMoment ? (
      <>
        <ControllerAvatarBar room={room} player={player} moment={avatarMoment} onUpdateRoom={onUpdateRoom} onChangeAvatar={onChangeAvatar} />
        {content}
      </>
    ) : content;

  // --- TELA DE FIM DE JOGO (GAME OVER) NO CELULAR ---
  if (viewTarget === 'game-over') {
    const isMasterOrLeader =
      isMasterRemoteMode ||
      Boolean(player.isVip) ||
      Boolean(player.isMasterControl) ||
      room.players[0]?.id === player.id;

    return withAvatarBar(
      <MobileGameOverView
        room={room}
        player={player}
        isMasterOrLeader={isMasterOrLeader}
        onSyncState={() => onForceSync?.()}
        onLeaveOrSwitchPlayer={() => {
          clearLastPartySession();
          setForceJoinScreen(true);
        }}
        onRematch={
          onStartMatchFromController && room.activeGame
            ? () => onStartMatchFromController(room.activeGame!, room.theme)
            : undefined
        }
        onReturnToLobby={() => {
          onUpdateRoom((prev) => ({
            ...prev,
            ...(prev.desembola ? { desembola: undefined } : {}),
            screen: 'lobby',
            activeGame: null
          }));
        }}
      />
    );
  }

  // --- MODO 2: CONTROLE CENTRAL / MESTRE DA SALA (durante a partida ativa) ---
  if (viewTarget === 'master-remote') {
    return (
      <MasterRemoteController
        room={room}
        setIsMasterRemoteMode={setIsMasterRemoteMode}
        renderMobileTurnSpotlightBanner={renderMobileTurnSpotlightBanner}
        renderMobileTimerBanner={renderMobileTimerBanner}
        onUpdateRoom={onUpdateRoom}
      />
    );
  }

  const wrapIfMultiMode = (content: React.ReactNode) => {
    if (room.connectionMode !== 'multi') {
      return content;
    }
    const isLeader =
      Boolean(player.isVip) ||
      Boolean(player.isMasterControl) ||
      room.players[0]?.id === player.id;
    return (
      <MobileStandaloneGameView
        room={room}
        player={player}
        isLeader={isLeader}
        activeTimerSeconds={activeTimer.secondsRemaining}
        isInfiniteTimer={activeTimer.isInfinite}
        onSyncState={() => onForceSync?.()}
        onLeaveRoom={() => {
          clearLastPartySession();
          setForceJoinScreen(true);
        }}
        onLeaderNextRound={onNextRound}
        onUpdateRoom={onUpdateRoom}
      >
        {content}
      </MobileStandaloneGameView>
    );
  };

  // Entrou no meio da partida: espera a proxima rodada (no Na Sua Faixa, a volta terminar), como no Toggle.
  const isPVSpectator = room.activeGame === 'perguntas-e-verdades' &&
    room.perguntasEVerdades && !Object.hasOwn(room.perguntasEVerdades.tokens, player.id);
  // O Desembola tem a própria espera, com os comandos de quem conduz pelo celular.
  if ((player.waitingNextRound || isPVSpectator) && room.screen === 'playing' && room.activeGame !== 'desembola') {
    return (
      <div data-testid="waiting-next-round" className="min-h-screen bg-[#07080d] p-6 text-white flex flex-col items-center justify-center text-center gap-4">
        <span className="font-anton text-2xl uppercase tracking-wide text-[#FFE600]">Você já está na sala!</span>
        <p className="text-base leading-snug max-w-xs">
          Você está assistindo. Aguarde a próxima {isPVSpectator || room.activeGame === 'com-terra' ? 'partida' : 'rodada'} para jogar.
          Fique de olho na TV.
        </p>
      </div>
    );
  }

  // --- GAME 1: JOGO DO LIMITE CONTROLLER ---
  if (room.activeGame === 'limite' && room.limite) {
    return withAvatarBar(<LimiteController room={room} player={player} selectedSwapTarget={selectedSwapTarget} selectedSwapTarget2={selectedSwapTarget2} limiteGuess={limiteGuess} setLimiteGuess={setLimiteGuess} setIsEditingLimiteGuess={setIsEditingLimiteGuess} onUpdateRoom={onUpdateRoom} wrapIfMultiMode={wrapIfMultiMode} renderMobileTimerBanner={renderMobileTimerBanner} isEditingLimiteGuess={isEditingLimiteGuess} setSelectedSwapTarget={setSelectedSwapTarget} setSelectedSwapTarget2={setSelectedSwapTarget2} />);
  }

  // --- GAME 2: JOGO DO DUVIDO CONTROLLER ---
  if (room.activeGame === 'duvido' && room.duvido) {
    return withAvatarBar(<DuvidoController room={room} player={player} customBid={customBid} onUpdateRoom={onUpdateRoom} wrapIfMultiMode={wrapIfMultiMode} renderMobileTurnSpotlightBanner={renderMobileTurnSpotlightBanner} renderMobileTimerBanner={renderMobileTimerBanner} setCustomBid={setCustomBid} />);
  }

  // --- GAME 3: JOGO DO PROIBIDO CONTROLLER ---
  if (room.activeGame === 'proibido' && room.proibido) {
    return withAvatarBar(<ProibidoController room={room} player={player} onUpdateRoom={onUpdateRoom} wrapIfMultiMode={wrapIfMultiMode} renderMobileTurnSpotlightBanner={renderMobileTurnSpotlightBanner} renderMobileTimerBanner={renderMobileTimerBanner} onNextRound={onNextRound} />);
  }

  // --- GAME 4: JOGO DA NOTA CONTROLLER ---
  if (room.activeGame === 'nota' && room.nota) {
    return withAvatarBar(<NotaController room={room} player={player} wrapIfMultiMode={wrapIfMultiMode} renderMobileTurnSpotlightBanner={renderMobileTurnSpotlightBanner} />);
  }

  // --- GAME 5: TEM OU NÃO TEM CONTROLLER ---
  if (room.activeGame === 'tem-ou-nao-tem' && room.temOuNaoTem) {
    return withAvatarBar(<TemOuNaoTemController room={room} player={player} temGuess={temGuess} onUpdateRoom={onUpdateRoom} setTemGuess={setTemGuess} wrapIfMultiMode={wrapIfMultiMode} renderMobileTurnSpotlightBanner={renderMobileTurnSpotlightBanner} />);
  }

  // --- GAME 6: PERGUNTAS E VERDADES (O JOGO DO DIABO) CONTROLLER ---
  if (room.activeGame === 'perguntas-e-verdades' && room.perguntasEVerdades) {
    return withAvatarBar(<PerguntasEVerdadesController room={room} player={player} pvCalcQuestionNum={pvCalcQuestionNum} onUpdateRoom={onUpdateRoom} pvBidInput={pvBidInput} wrapIfMultiMode={wrapIfMultiMode} setPvCalcQuestionNum={setPvCalcQuestionNum} setPvBidInput={setPvBidInput} />);
  }

  // NOV-07: Como eu pinto no celular. Quem desenha ve a palavra e desenha aqui; os outros veem o desenho.
  if (room.activeGame === 'como-eu-pinto' && room.comoEuPinto) {
    return withAvatarBar(<ComoEuPintoController room={room} player={player} onUpdateRoom={onUpdateRoom} wrapIfMultiMode={wrapIfMultiMode} pintoColor={pintoColor} setPintoColor={setPintoColor} />);
  }

  // Com Terra no celular: loja, pre-escolha, posicionamento e confirmacao em dois passos.
  if (room.activeGame === 'com-terra' && room.comTerra) {
    return withAvatarBar(<ComTerraController room={room} player={player} onUpdateRoom={onUpdateRoom} onNextRound={onNextRound} />);
  }

  if (room.activeGame === 'na-sua-faixa' && room.naSuaFaixa) {
    return withAvatarBar(wrapIfMultiMode(<NaSuaFaixaController key={room.naSuaFaixa.id} room={room} player={player} onUpdateRoom={onUpdateRoom} />));
  }

  // Desembola no celular: tem cabecalho e comandos de anfitriao proprios, para sobrar tela para o tabuleiro.
  if (room.activeGame === 'desembola' && room.desembola && sendDesembolaAction) {
    return withAvatarBar(
      <DesembolaController
        room={room}
        player={player}
        send={sendDesembolaAction}
        ownWords={desembolaOwnWords}
        canDirect={desembolaHost}
        onLeave={room.connectionMode === 'multi' ? () => {
          clearLastPartySession();
          setForceJoinScreen(true);
        } : undefined}
      />
    );
  }

  // Adedanha no celular: escrever, STOP e votar.
  if (room.activeGame === 'adedanha' && room.adedanha) {
    return withAvatarBar(<AdedanhaController room={room} player={player} onUpdateRoom={onUpdateRoom} wrapIfMultiMode={wrapIfMultiMode} />);
  }

  // GeoGuess no celular: cada um escreve o palpite da imagem atual; o diretor julga na TV.
  if (room.activeGame === 'estadios' && room.geoguess) {
    return withAvatarBar(<GeoGuessController room={room} player={player} onUpdateRoom={onUpdateRoom} wrapIfMultiMode={wrapIfMultiMode} />);
  }

  // Jogo dos Pontinhos no celular (somente leitura): dicas liberadas e de quem e a vez; o diretor julga na TV.
  if (room.activeGame === 'pontinhos' && room.pontinhos) {
    return withAvatarBar(<PontinhosController room={room} player={player} wrapIfMultiMode={wrapIfMultiMode} />);
  }

  // NOV-08: Respostas sem perguntas no celular. Quem esta na vez escolhe a palavra a revelar; o diretor julga o palpite na TV.
  if (room.activeGame === 'respostas-sem-perguntas' && room.respostasSemPerguntas) {
    return withAvatarBar(<RespostasSemPerguntasController room={room} player={player} onUpdateRoom={onUpdateRoom} wrapIfMultiMode={wrapIfMultiMode} />);
  }

  // NOV-05: Repetente no celular. O jogador escreve a propria palavra em segredo; os outros nao a veem.
  if (room.activeGame === 'repetente' && room.repetente) {
    return withAvatarBar(<RepetenteController room={room} player={player} repetenteDraft={repetenteDraft} setRepetenteDraft={setRepetenteDraft} onUpdateRoom={onUpdateRoom} wrapIfMultiMode={wrapIfMultiMode} />);
  }

  // NOV-03: Mega Resenha no celular. Somente leitura: quem da as dicas ve a palavra; o parceiro nao pode olhar.
  if (room.activeGame === 'mega-resenha' && room.megaResenha) {
    return withAvatarBar(<MegaResenhaController room={room} player={player} wrapIfMultiMode={wrapIfMultiMode} />);
  }

  // NOV-02: Quem sou eu no celular. Mostra a identidade de todos, menos a do proprio jogador.
  if ((room.activeGame === 'quem-sou-eu' || room.activeGame === 'onde-estou') && room.quemSouEu) {
    return withAvatarBar(<QuemSouEuController room={room} player={player} wrapIfMultiMode={wrapIfMultiMode} />);
  }

  // NOV-01: Mimica no celular. Somente leitura: acertar/pular e confirmado pelo diretor na TV.
  if (room.activeGame === 'mimica' && room.mimica) {
    return withAvatarBar(<MimicaController room={room} player={player} wrapIfMultiMode={wrapIfMultiMode} />);
  }

  return (
    <div className="min-h-screen bg-[#07080d] p-4 text-white font-mono-code text-xs">
      Aguardando rodada...
    </div>
  );
};

