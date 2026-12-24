import { RdbIcon } from './components/rdb/rdbIcons';
import { isVisualTheme } from './utils/themeUtils';
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { ScreenErrorBoundary } from './components/ScreenErrorBoundary';
import { AvatarChangeToast } from './components/host/AvatarChangeToast';
import { motion, AnimatePresence } from 'motion/react';
import { useGameRoom, type DesembolaStartRequest } from './utils/roomManager';
import { isOwnRoom, rememberOwnRoom } from './utils/ownRooms';
import {
  GameId,
  GameRoom,
  GameCustomConfig,
  DEFAULT_GAME_CUSTOM_CONFIG,
  VisualTheme,
  ConnectionMode
} from './types/game';
import { getTeamCount, syncTeamsRecordFromPlayers } from './utils/teamUtils';

import { usesLocalContent } from './config/localGames';

import { sounds } from './utils/soundEffects';
import {
  parseRoomQueryParams,
  createUniqueRoomSession,
  balancePlayersIntoTeams,
  fetchAndCacheLanOrigin,
  generateUnique6CharRoomCode
} from './utils/multiplayerRoomEngine';
import { preloadGameScreen, DevControlsDrawer } from './app/lazyScreens';
import { GAME_NAMES } from './app/gameNames';

import { normalizeDesembolaConfig } from './types/desembola';
import { limiteExactBonusFor } from './config/rulesets';
import { reconcileDuvidoScore } from './utils/duvidoScoring';
import { timerOnlyPatch } from './utils/timerTick';
import { getOrCreateDeviceClientId } from './utils/partyNetworkEngine';

import {
  Tv,
  Wifi,
  WifiOff,
  RefreshCw
} from 'lucide-react';
import { buildNextRoundUpdater } from './app/buildNextRoundUpdater';
import { acceptsDesembolaStart, desembolaStartRoute, needsPhones, returnsToOwnBoard, surpriseGames } from './app/desembolaRole';
import { useDevMode } from './app/devMode';

// Telas so da TV: carregam sob demanda (o celular que so controla nao baixa nenhuma delas)
const WindowWrapper = lazy(() => import('./components/WindowWrapper').then((m) => ({ default: m.WindowWrapper })));
const ScreenModeSelect = lazy(() => import('./components/host/ScreenModeSelect').then((m) => ({ default: m.ScreenModeSelect })));
const ScreenLobby = lazy(() => import('./components/host/ScreenLobby').then((m) => ({ default: m.ScreenLobby })));
const loadDesembolaCarga = () => import('./components/desembola/DesembolaCarga').then((m) => ({ default: m.DesembolaCarga }));
const DesembolaCarga = lazy(loadDesembolaCarga);
const ScreenGameSetup = lazy(() => import('./components/host/ScreenGameSetup').then((m) => ({ default: m.ScreenGameSetup })));
const ScreenRules = lazy(() => import('./components/host/ScreenRules').then((m) => ({ default: m.ScreenRules })));
const ScreenJoinRoom = lazy(() => import('./components/ScreenJoinRoom').then((m) => ({ default: m.ScreenJoinRoom })));
const GameOverScreen = lazy(() => import('./app/GameOverScreen').then((m) => ({ default: m.GameOverScreen })));
const PlayingScreen = lazy(() => import('./app/PlayingScreen').then((m) => ({ default: m.PlayingScreen })));
const ControllerView = lazy(() => import('./components/controller/ControllerView').then(m => ({ default: m.ControllerView })));

// gerador de rodadas e bancos de perguntas num chunk separado (ver roundLoader.ts)
let roundModule: typeof import('./app/roundLoader') | undefined;
const loadRoundModule = async () => (roundModule ??= await import('./app/roundLoader'));

export default function App() {
  const parsedQuery = parseRoomQueryParams(window.location.search);
  const urlParams = new URLSearchParams(window.location.search);
  const [roomIdParam] = useState<string>(() => {
    const explicitFromUrl = parsedQuery.joinCode || parsedQuery.roomCode;
    if (explicitFromUrl) {
      return explicitFromUrl.toUpperCase();
    }
    try {
      const savedHostCode = localStorage.getItem('rb_active_host_room_code');
      if (savedHostCode && savedHostCode.trim().length >= 4) {
        return savedHostCode.trim().toUpperCase();
      }
      const generated = generateUnique6CharRoomCode();
      rememberOwnRoom(generated);
      return generated;
    } catch {
      return 'RODA';
    }
  });

  useEffect(() => {
    fetchAndCacheLanOrigin();
  }, []);

  // DAD-01: bancos extras (1.435 itens) carregados em segundo plano, fora do pacote principal.

  const isPadRoute = Boolean(parsedQuery.isPadMode);
  const isPlayRoute =
    window.location.pathname.startsWith('/play') ||
    Boolean(parsedQuery.joinCode) ||
    isPadRoute ||
    urlParams.get('mode') === 'play' ||
    urlParams.get('mode') === 'controller' ||
    parsedQuery.requestedMode === 'multi';
  const [currentUserId] = useState(() => getOrCreateDeviceClientId());

  const [viewMode, setViewMode] = useState<'host' | 'controller'>(isPlayRoute ? 'controller' : 'host');
  // So a TV gera rodadas: o celular que entra por ?join nao baixa os bancos nem o gerador.
  useEffect(() => {
    if (viewMode !== 'host') return;
    // so depois da primeira tela: em 3G os bancos de perguntas disputavam banda com as telas iniciais
    let t = 0;
    const start = () => {
      t = window.setTimeout(() => {
        import('./data/extraBanks').then((m) => m.loadExtraBanks()).catch(() => undefined);
        loadRoundModule().catch(() => undefined);
      }, 4000);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      window.removeEventListener('load', start);
      window.clearTimeout(t);
    };
  }, [viewMode]);

  const [isJoinRoomOpen, setIsJoinRoomOpen] = useState<boolean>(false);
  const [joinCodePreFill, setJoinCodePreFill] = useState<string>(() => parsedQuery.joinCode || '');
  const [isTvMode, setIsTvMode] = useState(true);
  // UX-11: no modo TV (tela grande) a fonte base sobe para ler a ~3 m; ver `html.rb-tv` em index.css.
  useEffect(() => {
    document.documentElement.classList.toggle('rb-tv', isTvMode && viewMode === 'host');
    return () => document.documentElement.classList.remove('rb-tv');
  }, [isTvMode, viewMode]);
  const [visualTheme, setVisualTheme] = useState<VisualTheme>(() => {
    // A identidade do programa (tema 'original') e o padrao. Quem tinha um tema salvo de antes do redesenho
    // passa uma vez para o novo padrao; depois disso a escolha feita no menu e respeitada.
    const IDENTITY_KEY = 'rb_identity_v2';
    if (!localStorage.getItem(IDENTITY_KEY)) {
      localStorage.setItem(IDENTITY_KEY, '1');
      localStorage.setItem('rb_visual_theme', 'original');
      return 'original';
    }
    const saved = localStorage.getItem('rb_visual_theme') || localStorage.getItem('roda-de-bobo-visual-theme');
    if (isVisualTheme(saved)) return saved as VisualTheme;
    return 'original';
  });

  const handleSetVisualTheme = (theme: VisualTheme) => {
    setVisualTheme(theme);
    localStorage.setItem('rb_visual_theme', theme);
    localStorage.setItem('roda-de-bobo-visual-theme', theme);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.classList.remove('theme-neon', 'theme-clean', 'theme-cazetv', 'theme-original');
      document.documentElement.classList.add(`theme-${theme}`);
      if (theme === 'original') document.documentElement.classList.add('theme-cazetv');
    }
    broadcastState((prev) => ({
      ...prev,
      visualTheme: theme
    }));
  };

  type ContentSource = NonNullable<GameCustomConfig['contentSource']>;
  const [contentSource, setContentSource] = useState<ContentSource>(() => {
    const saved = localStorage.getItem('rb_content_source');
    if (saved === 'auto' || saved === 'bank' || saved === 'ai') return saved;
    return 'auto';
  });

  const handleSetContentSource = (source: ContentSource) => {
    setContentSource(source);
    localStorage.setItem('rb_content_source', source);
    broadcastState((prev) => ({
      ...prev,
      customConfig: {
        ...(prev.customConfig || DEFAULT_GAME_CUSTOM_CONFIG),
        contentSource: source
      }
    }));
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', visualTheme);
      document.documentElement.classList.remove('theme-neon', 'theme-clean', 'theme-cazetv', 'theme-original');
      document.documentElement.classList.add(`theme-${visualTheme}`);
      if (visualTheme === 'original') document.documentElement.classList.add('theme-cazetv');
    }
  }, [visualTheme]);
  const [isLoadingRound, setIsLoadingRound] = useState(false);
  // A tela "gerando rodada" so aparece se a espera passar de meio segundo (IA lenta).
  // Com o banco pronto a rodada chega na hora, e a tela piscando so atrasava a troca.
  const [showLoadingRound, setShowLoadingRound] = useState(false);
  useEffect(() => {
    if (!isLoadingRound) {
      setShowLoadingRound(false);
      return;
    }
    const t = window.setTimeout(() => setShowLoadingRound(true), 500);
    return () => window.clearTimeout(t);
  }, [isLoadingRound]);
  const roundLoadRequestIdRef = useRef(0);
  const [shareFeedback, setShareFeedback] = useState<{ status: 'idle' | 'shared'; text?: string }>({
    status: 'idle'
  });
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [activeGameOverPanel, setActiveGameOverPanel] = useState<
    'achievements' | 'hall-of-fame' | 'activity-log' | 'history' | null
  >(null);

  // VAR (Desfazer 1 nível) & Sudden Death Tiebreaker state
  const varSnapshotRef = useRef<GameRoom | null>(null);
  const [hasVarSnapshot, setHasVarSnapshot] = useState(false);
  const [varActiveFlash, setVarActiveFlash] = useState(false);
  const devMode = useDevMode();
  const [suddenDeathBanner, setSuddenDeathBanner] = useState<string | null>(null);

  // Desembola: o motor roda em quem criou a sala, mesmo quando esse aparelho vira controle (modo só celulares).
  const [desembolaRetry, setDesembolaRetry] = useState<(() => void) | null>(null);
  const desembolaDevice = { clientId: currentUserId, hostView: viewMode === 'host', phoneRoute: isPlayRoute };
  // Pedido deste aparelho a quem abriu a sala, e pedido recebido por quem a abriu.
  const [desembolaAsk, setDesembolaAsk] = useState<DesembolaStartRequest | null>(null);
  const [desembolaStart, setDesembolaStart] = useState<DesembolaStartRequest | null>(null);
  const desembolaStarted = useRef(new Set<string>());

  // Synchronized Room Hook with Real-time Presence, Connection Status & localStorage Resume
  const {
    room,
    resumableRoom,
    resumeSavedGame,
    dismissSavedGame,
    connectionStatus,
    presenceCount,
    reconnectRoom,
    broadcastState: rawBroadcastState,
    updateScreen,
    selectGame,
    registerPlayer,
    addLobbyPlayer,
    removePlayer,
    switchPlayerTeam,
    setRoomTeamCount,
    updatePlayerAvatar,
    changeOwnAvatar,
    pingPlayerDevice,
    buzzReadyOnTv,
    regenerateRoomCode,
    cloudStatus,
    forceSync,
    sendDesembolaAction,
    desembolaOwnWords,
    desembolaHost,
    requestDesembolaStart,
    seat,
    retrySeat,
    cancelSeat
  } = useGameRoom(roomIdParam, currentUserId, viewMode === 'host', isPadRoute, {
    phoneRoute: isPlayRoute,
    onStart: (request) => {
      if (desembolaStarted.current.has(request.id) || !acceptsDesembolaStart(room, desembolaDevice)) return;
      desembolaStarted.current.add(request.id);
      setDesembolaStart(request);
    }
  });

  useEffect(() => {
    if (room.activeGame !== 'desembola') {
      setDesembolaRetry(null);
    } else if (desembolaHost) {
      // O aviso de espera e o dicionário já vêm baixando enquanto a partida é configurada.
      loadDesembolaCarga()
        .then(() => import('./utils/desembolaDictionary'))
        .then((m) => m.loadDesembolaDictionary())
        .catch(() => undefined);
    }
  }, [room.activeGame, desembolaHost]);

  // Só celulares: quem abriu a sala e recarrega o aparelho volta para o próprio controle, e não para a tela da TV.
  const desembolaReload = useRef(true);
  useEffect(() => {
    if (viewMode !== 'host') {
      desembolaReload.current = false;
    } else if (desembolaReload.current && returnsToOwnBoard(room, desembolaDevice)) {
      setViewMode('controller');
    }
  }, [viewMode, room]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quem entrou digitando o código passa a ter a sala no endereço, como quem veio pelo QR Code: recarregar volta para ela.
  useEffect(() => {
    if (viewMode !== 'controller' || seat || isPadRoute) return;
    const inUrl = parseRoomQueryParams(window.location.search).roomCode;
    const here = room.players.some((p) => p.id === currentUserId || p.deviceClientId === currentUserId);
    const own = isOwnRoom(room.roomId);
    if (!here || inUrl === room.roomId || (own && !inUrl)) return;
    window.history.replaceState(null, '', own ? '/' : `/?join=${room.roomId}&role=client`);
  }, [viewMode, seat, room.roomId, room.players, currentUserId, isPadRoute]);

  // UX-02: rede de segurança. Uma tela de jogo sem jogo ativo (estado salvo/sincronizado incompleto)
  // renderizaria em branco; nesse caso volta ao lobby, onde "Retomar partida" fica disponível.
  useEffect(() => {
    if (viewMode !== 'host') return;
    if ((room.screen === 'rules' || room.screen === 'playing' || room.screen === 'game-over') && !room.activeGame) {
      updateScreen('lobby');
    }
  }, [viewMode, room.screen, room.activeGame]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wrap broadcastState to automatically capture 1-level VAR snapshot during active gameplay
  const broadcastState = (updater: GameRoom | ((prev: GameRoom) => GameRoom)) => {
    rawBroadcastState((prev) => {
      const updated = reconcileDuvidoScore(prev, typeof updater === 'function' ? updater(prev) : updater);
      if (prev.screen === 'playing' && updated !== prev &&
          !(prev.activeGame === 'duvido' && timerOnlyPatch(prev, updated))) {
        try {
          varSnapshotRef.current = JSON.parse(JSON.stringify(prev)) as GameRoom;
          setHasVarSnapshot(true);
        } catch {
          // Ignore snapshot clone errors
        }
      }
      return updated;
    });
  };

  const handleUndoVar = () => {
    if (!varSnapshotRef.current) return;
    const restored = varSnapshotRef.current;
    varSnapshotRef.current = null;
    setHasVarSnapshot(false);
    sounds.playPowerup();
    setVarActiveFlash(true);
    window.setTimeout(() => setVarActiveFlash(false), 1800);
    rawBroadcastState(() => restored);
  };

  // Screen Wake Lock API so TV and mobile controllers never dim during a match
  useEffect(() => {
    let wakeLockSentinel: any = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && (navigator as any).wakeLock?.request) {
          wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
        }
      } catch {
        // Ignore Wake Lock permission restrictions in headless/iframe environments
      }
    };
    if (room.screen === 'playing') {
      requestWakeLock();
    }
    return () => {
      if (wakeLockSentinel && typeof wakeLockSentinel.release === 'function') {
        wakeLockSentinel.release().catch(() => {});
      }
    };
  }, [room.screen]);

  // Global Keyboard Shortcuts for Couch / TV Presenter (1-9, X in Tem ou Não Tem)
  useEffect(() => {
    if (viewMode !== 'host' || room.screen !== 'playing') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (room.activeGame === 'tem-ou-nao-tem' && room.temOuNaoTem) {
        if (e.key >= '1' && e.key <= '9') {
          const idx = parseInt(e.key, 10) - 1;
          if (idx >= 0 && idx < room.temOuNaoTem.items.length) {
            const slotEl = document.querySelector(`[data-testid="tem-slot-${idx + 1}"]`) as HTMLElement | null;
            slotEl?.click();
          }
        } else if (e.key.toLowerCase() === 'x') {
          const strikeBtn = document.querySelector('[data-testid="tem-strike-btn"]') as HTMLElement | null;
          strikeBtn?.click();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, room.screen, room.activeGame, room.temOuNaoTem?.items?.length]);

  // A comemoracao do fim de partida (fanfarra no estouro dos raios) mora na propria GameOverScreen.
  useEffect(() => {
    if (room.screen !== 'game-over') {
      setShareFeedback({ status: 'idle' });
      setIsCompareModalOpen(false);
      setActiveGameOverPanel(null);
    }
  }, [room.screen]);

  // Escape key closes active Game Over detail modal
  useEffect(() => {
    if (!activeGameOverPanel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveGameOverPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeGameOverPanel]);

  // Load new round for active game using AI generator
  const prepareAndStartRound = async (
    gameId: GameId,
    customTheme: string,
    customTimer?: number,
    customMaxRounds?: number,
    customConfigOverride?: GameCustomConfig,
    excludeSignaturesOverride?: string[]
  ) => {
    // Guard: Do not allow starting a round if fewer than 2 players are added
    if (room.players.length < 2) {
      sounds.playBuzzer();
      return;
    }

    if (gameId === 'desembola') {
      if (needsPhones(gameId, room.connectionMode)) {
        // A configuração explica que o jogo precisa de celulares.
        sounds.playBuzzer();
        updateScreen('game-setup');
        return;
      }
      if (desembolaStartRoute(room, desembolaDevice) === 'ask') {
        askDesembolaStart(customConfigOverride?.desembola);
        return;
      }
    }

    const requestId = ++roundLoadRequestIdRef.current;
    setIsLoadingRound(true);
    setDesembolaRetry(null);
    sounds.playPowerup();

    try {
      const effectiveTheme = (customTheme || room.theme || 'Geral').trim();
      const effectiveDifficulty = (
        customConfigOverride?.difficulty ||
        room.difficulty ||
        room.customConfig?.difficulty ||
        'dificil'
      ).trim().toLowerCase();
      const effectiveConfig: GameCustomConfig = {
        ...DEFAULT_GAME_CUSTOM_CONFIG,
        ...(room.customConfig || {}),
        difficulty: effectiveDifficulty as any,
        ...(customConfigOverride || {}),
        contentSource
      };

      if (gameId === 'desembola') {
        const { startDesembolaMatch } = await import('./utils/desembolaRoom');
        if (requestId === roundLoadRequestIdRef.current) await startDesembolaMatch(room, effectiveConfig, broadcastState);
        return;
      }

      const { generateRoundContent, buildStartedRoundUpdater, prefetchRoundsForTheme } = await loadRoundModule();
      const generated = await generateRoundContent(
        gameId,
        effectiveTheme,
        effectiveConfig,
        excludeSignaturesOverride ?? room.usedRoundSignatures ?? [],
        effectiveDifficulty
      );
      if (requestId !== roundLoadRequestIdRef.current) {
        return;
      }
      const data = generated.data as any;

      broadcastState(buildStartedRoundUpdater({ customTimer, customMaxRounds, customConfigOverride, gameId, data, currentUserId, effectiveTheme, generated, customTheme }));
      // Background prefetch for the NEXT round so transition is zero-delay!
      if (!usesLocalContent(gameId)) {
        window.setTimeout(() => {
          prefetchRoundsForTheme(gameId, effectiveTheme, effectiveConfig);
        }, 400);
      }
    } catch (err) {
      console.error('Error starting round:', err);
      if (gameId === 'desembola' && requestId === roundLoadRequestIdRef.current) {
        setDesembolaRetry(() => () => {
          void prepareAndStartRound(gameId, customTheme, customTimer, customMaxRounds, customConfigOverride, excludeSignaturesOverride);
        });
      }
    } finally {
      if (requestId === roundLoadRequestIdRef.current) {
        setIsLoadingRound(false);
      }
    }
  };

  // Só quem abriu a sala roda o Desembola. Os outros aparelhos pedem a partida e repetem o pedido até ela começar.
  const askDesembolaStart = (config?: DesembolaStartRequest['config']) => {
    sounds.playPowerup();
    setDesembolaRetry(null);
    setDesembolaAsk({ id: `${currentUserId}:${Date.now()}:${Math.random().toString(36).slice(2)}`, config: config ?? room.customConfig?.desembola });
  };
  const desembolaPlaying = room.activeGame === 'desembola' && room.screen === 'playing';
  useEffect(() => {
    if (!desembolaAsk) return;
    if (desembolaPlaying) {
      setDesembolaAsk(null);
      setDesembolaRetry(null);
      return;
    }
    if (desembolaRetry) return;
    requestDesembolaStart(desembolaAsk);
    const resend = window.setInterval(() => requestDesembolaStart(desembolaAsk), 1000);
    const giveUp = window.setTimeout(() => setDesembolaRetry(() => () => askDesembolaStart(desembolaAsk.config)), 20000);
    return () => {
      window.clearInterval(resend);
      window.clearTimeout(giveUp);
    };
  }, [desembolaAsk, desembolaRetry, desembolaPlaying, requestDesembolaStart]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quem abriu a sala: escolhe o Desembola, se a sala estiver em outro lugar, e só então começa.
  useEffect(() => {
    if (!desembolaStart) return;
    if (!acceptsDesembolaStart(room, desembolaDevice)) {
      setDesembolaStart(null);
    } else if (room.activeGame !== 'desembola') {
      selectGame('desembola');
    } else {
      setDesembolaStart(null);
      void prepareAndStartRound('desembola', room.theme, room.timerConfig, room.maxRounds, {
        ...DEFAULT_GAME_CUSTOM_CONFIG, ...room.customConfig, ...(desembolaStart.config ? { desembola: normalizeDesembolaConfig(desembolaStart.config) } : {})
      });
    }
  }, [desembolaStart, room]); // eslint-disable-line react-hooks/exhaustive-deps

  // O codigo da tela do jogo escolhido ja vem baixando enquanto o host configura a partida.
  useEffect(() => {
    preloadGameScreen(room.activeGame);
  }, [room.activeGame]);

  const pendingRoundAdvance = useRef<{ roomId: string; roundNumber: number } | null>(null);
  useEffect(() => {
    const pending = pendingRoundAdvance.current;
    if (!pending) return;
    if (room.roomId !== pending.roomId || room.screen !== 'playing' || !room.activeGame) {
      pendingRoundAdvance.current = null;
      return;
    }
    if (room.roundNumber <= pending.roundNumber) return;
    pendingRoundAdvance.current = null;
    void prepareAndStartRound(
      room.activeGame, room.theme, room.timerConfig, room.maxRounds, room.customConfig, room.usedRoundSignatures
    );
  }, [room]);

  const handleNextRound = () => {
    if (pendingRoundAdvance.current || isLoadingRound) return;
    if (room.activeGame === 'desembola') {
      void import('./utils/desembolaRoom').then(({ dispatchDesembolaHost }) =>
        dispatchDesembolaHost(room, broadcastState, { action: { type: 'next-round' }, clientId: currentUserId }),
      ).catch(console.error);
      return;
    }
    if (room.activeGame === 'na-sua-faixa' && room.naSuaFaixa?.phase !== 'REVEAL') return;
    if (room.activeGame === 'duvido' && room.duvido?.phase !== 'RESULT') return;
    sounds.playPowerup();
    // Com Terra: a partida inteira e uma rodada do hub (as rodadas do jogo correm dentro do proprio estado).
    pendingRoundAdvance.current = { roomId: room.roomId, roundNumber: room.roundNumber };
    const advance = buildNextRoundUpdater({ setSuddenDeathBanner, duvidoEndsEarly: room.activeGame === 'com-terra' });
    broadcastState((prev) => {
      if (room.activeGame === 'duvido' &&
          (room.roomId !== prev.roomId || room.activeGame !== prev.activeGame || room.roundNumber !== prev.roundNumber ||
           prev.duvido?.phase !== 'RESULT')) {
        pendingRoundAdvance.current = null;
        return prev;
      }
      return advance(prev);
    });
  };

  /** Zera o placar e o estado dos jogos para uma partida nova (mantem jogadores, equipes e sessao). */
  const resetMatchFields = (prev: GameRoom): GameRoom => ({
    ...prev,
    desembola: undefined,
    roundNumber: 1,
    tiebreak: null,
    roundLog: [],
    matchExtras: {},
    players: prev.players.map((p) => ({
      ...p,
      score: 0,
      roundsPlayed: 0,
      roundsWon: 0,
      accuracy: 0
    })),
    temOuNaoTem: undefined,
    limite: undefined,
    duvido: undefined,
    duvidoThemesWon: undefined,
    proibido: undefined,
    nota: undefined,
    perguntasEVerdades: undefined,
    mimica: undefined,
    quemSouEu: undefined,
    megaResenha: undefined,
    repetente: undefined,
    respostasSemPerguntas: undefined,
    estadios: undefined,
    pontinhos: undefined,
    geoguess: undefined,
    comoEuPinto: undefined,
    comTerra: undefined,
    adedanha: undefined,
    naSuaFaixa: undefined,
    roundSource: undefined,
    teams: {
      ...prev.teams,
      A: { ...prev.teams.A, score: 0 },
      B: { ...prev.teams.B, score: 0 },
      ...(prev.teams.C ? { C: { ...prev.teams.C, score: 0 } } : {}),
      ...(prev.teams.D ? { D: { ...prev.teams.D, score: 0 } } : {})
    }
  });

  const handleReturnToLobby = () => {
    roundLoadRequestIdRef.current += 1;
    setIsLoadingRound(false);
    sounds.playFlip();
    setActiveGameOverPanel(null);
    broadcastState((prev) => ({
      ...resetMatchFields(prev),
      screen: 'lobby',
      activeGame: null
    }));
  };

  /** Revanche: o mesmo jogo, com as mesmas regras e o mesmo numero de rodadas do inicio. */
  const handleRematch = () => {
    const gameId = room.activeGame;
    if (!gameId) return;
    const rounds = room.baseMaxRounds ?? room.maxRounds;
    setActiveGameOverPanel(null);
    broadcastState((prev) => resetMatchFields(prev));
    prepareAndStartRound(gameId, room.theme, room.timerConfig, rounds, room.customConfig);
  };

  /** Ajustar regras: volta para a configuracao do mesmo jogo. */
  const handleRematchSetup = () => {
    if (!room.activeGame) return;
    sounds.playFlip();
    setActiveGameOverPanel(null);
    broadcastState((prev) => ({ ...resetMatchFields(prev), screen: 'game-setup' }));
  };

  const handleResetSessionStats = () => {
    sounds.playSuccess();
    broadcastState((prev) => ({
      ...prev,
      sessionStats: {
        totalMatches: 0,
        victoriesA: 0,
        victoriesB: 0,
        totalPointsA: 0,
        totalPointsB: 0,
        history: []
      }
    }));
  };

  const renderConnectionBadge = () => {
    const isConnected = connectionStatus === 'Connected';
    const isReconnecting = connectionStatus === 'Reconnecting';
    const waitingForSeat = !isPadRoute && ((seat && !seat.accepted) || !room.players.some(
      (player) => player.id === currentUserId || player.deviceClientId === currentUserId
    ));
    if (isConnected && waitingForSeat) {
      return <span className="border border-amber-400/70 bg-amber-950/60 text-amber-300 px-2 py-1 font-mono-code">
        {seat ? 'Aguardando confirmação' : 'Rede disponível'}
      </span>;
    }
    const statusLabel = isConnected ? 'Conectado' : isReconnecting ? 'Reconectando' : 'Sem conexão';

    return (
      <button
        type="button"
        onClick={() => {
          if (!isConnected) reconnectRoom();
        }}
        title={`Conexão da sala: ${statusLabel} (${presenceCount} on-line)${isConnected ? '' : ' · toque para reconectar'}`}
        aria-label={`Conexão da sala: ${statusLabel}`}
        className={`min-h-[44px] px-2.5 py-1.5 border font-mono-code text-[11px] font-bold flex items-center gap-1.5 transition-all ${
          isConnected
            ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300'
            : isReconnecting
            ? 'border-amber-400/70 bg-amber-950/60 text-amber-300 cursor-pointer'
            : 'border-rose-500/70 bg-rose-950/60 text-rose-300 cursor-pointer'
        }`}
      >
        {isConnected ? (
          <>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <Wifi size={12} className="text-emerald-400" />
            <span>Conectado</span>
            <span className="text-[10px] text-emerald-400/80 border-l border-emerald-500/40 pl-1.5">
              {presenceCount} on-line
            </span>
          </>
        ) : isReconnecting ? (
          <>
            <RefreshCw size={12} className="text-amber-400 animate-spin" />
            <span>Reconectando</span>
          </>
        ) : (
          <>
            <WifiOff size={12} className="text-rose-400" />
            <span>Sem conexão</span>
          </>
        )}
      </button>
    );
  };

  const renderJoinRoomModal = () => !isJoinRoomOpen ? null : (
    <Suspense fallback={null}>
    <ScreenJoinRoom
      isOpen={isJoinRoomOpen}
      initialRoomCode={joinCodePreFill || (room.roomId !== 'RODA' && room.roomId !== 'BOBO' ? room.roomId : '')}
      room={room}
      connectionStatus={connectionStatus}
      onClose={() => setIsJoinRoomOpen(false)}
      onJoinSuccess={({ roomCode, playerName, avatar, fixedPlayerId }) => {
        registerPlayer(
          playerName,
          avatar,
          undefined,
          Boolean(fixedPlayerId),
          fixedPlayerId,
          undefined,
          'player',
          roomCode
        );
        setIsJoinRoomOpen(false);
        setViewMode('controller');
      }}
    />
    </Suspense>
  );

  const desembolaCarga = desembolaAsk || (room.activeGame === 'desembola' && (showLoadingRound || desembolaRetry))
    ? (
      <Suspense fallback={null}>
        <DesembolaCarga
          asking={!!desembolaAsk}
          onRetry={desembolaRetry}
          onCancel={() => {
            setDesembolaRetry(null);
            setDesembolaAsk(null);
          }}
        />
      </Suspense>
    )
    : null;

  // Digitou um código que ninguém respondeu: não há TV para ver, então volta para a própria sala.
  const showTvScreen = () => {
    if (!room.lastUpdated && !isOwnRoom(room.roomId) && parseRoomQueryParams(window.location.search).roomCode !== room.roomId) {
      window.location.assign('/');
      return;
    }
    setViewMode('host');
  };

  // If in pure mobile controller mode
  if (viewMode === 'controller') {
    return (
      <div className="rdb-controller-shell min-h-dvh bg-[#07080d] text-white">
        <div className="bg-[#090b14] border-b border-rose-500/40 p-2 flex flex-wrap items-center justify-between gap-1.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono-code text-cyan-300 font-bold uppercase truncate">
              {isPadRoute
                ? `PRANCHETA · #${room.roomId}`
                : `CONTROLE · #${room.roomId}`}
            </span>
            {renderConnectionBadge()}
          </div>
          {!isPadRoute && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={showTvScreen}
                className="min-h-[44px] px-3 py-2 border border-cyan-400 bg-cyan-950 text-cyan-200 font-mono-code flex items-center gap-1.5 cursor-pointer"
              >
                <Tv size={14} />
                Ver Tela da TV
              </button>
            </div>
          )}
        </div>

        <Suspense
          fallback={
            <div
              role="status"
              className="min-h-[60dvh] flex items-center justify-center p-6 font-mono-code text-xs uppercase tracking-wider text-cyan-300"
            >
              Carregando controle...
            </div>
          }
        >
          <ScreenErrorBoundary
            where="celular"
            resetKey={`${room.screen}:${room.activeGame || ''}:${room.roundNumber}`}
            backLabel="Tentar de novo"
            onBackToLobby={() => forceSync()}
          >
          {desembolaCarga}
          <ControllerView
            room={room}
            currentPlayerId={currentUserId}
            connectionStatus={connectionStatus}
            isPadMode={isPadRoute}
            onRegisterPlayer={registerPlayer}
            seat={seat}
            onRetrySeat={retrySeat}
            onCancelSeat={cancelSeat}
            onUpdateRoom={broadcastState}
            onSwitchToHostMode={showTvScreen}
            onBuzzReady={buzzReadyOnTv}
            onChangeAvatar={changeOwnAvatar}
            sendDesembolaAction={sendDesembolaAction}
            desembolaOwnWords={desembolaOwnWords}
            desembolaHost={desembolaHost}
            onStartMatchFromController={(gId, th) => {
              // O motor do Desembola não pode nascer num celular qualquer: o pedido abre a configuração na TV.
              if (gId === 'desembola') {
                const route = desembolaStartRoute(room, desembolaDevice);
                if (route === 'setup') broadcastState((prev) => ({ ...prev, activeGame: gId, screen: 'game-setup' }));
                else if (route === 'ask') askDesembolaStart();
                else setDesembolaStart({ id: 'aqui' });
                return;
              }
              prepareAndStartRound(gId, th, room.timerConfig, room.maxRounds, room.customConfig);
            }}
            onNextRound={handleNextRound}
            onForceSync={forceSync}
          />
          </ScreenErrorBoundary>
        </Suspense>

        {renderJoinRoomModal()}
      </div>
    );
  }

  const handleSurpriseGame = () => {
    const allGames = surpriseGames(room.connectionMode);
    const randomChoice = allGames[Math.floor(Math.random() * allGames.length)];
    selectGame(randomChoice);
  };

  // TV Host View inside Retro OS Window
  return (
    <Suspense
      fallback={
        <div role="status" className="h-[100dvh] w-full flex items-center justify-center bg-[#07080d] font-mono-code text-sm uppercase tracking-wider text-cyan-300">
          Carregando...
        </div>
      }
    >
    <div
      className={`h-[100dvh] w-full max-h-[100dvh] overflow-hidden flex flex-col justify-between select-none p-1 md:p-2 bg-retro-grid text-[#F5F2EB] selection:bg-rose-500 selection:text-white ${
        visualTheme === 'original' ? 'theme-original theme-cazetv' : visualTheme === 'cazetv' ? 'theme-cazetv' : visualTheme === 'neon' ? 'theme-neon' : 'theme-clean'
      }`}
    >
      {/* Main Retro OS Window Frame with Unified h-12 Header Bar */}
      <WindowWrapper
        title={
          room.screen === 'mode-select'
            ? 'RODA DE BOBO — ESCOLHA DO MODO DE JOGO'
            : `RODA DE BOBO — ${room.activeGame ? (GAME_NAMES[room.activeGame] || room.activeGame.toUpperCase()) : 'PARTY OS LOBBY'}`
        }
        badge={`SALA: ${room.roomId}`}
        className="flex-1 min-h-0"
        isTvMode={isTvMode}
        onToggleTvMode={() => setIsTvMode(!isTvMode)}
        onSwitchToControllerMode={() => setViewMode('controller')}
        onSurpriseGame={handleSurpriseGame}
        onClose={handleReturnToLobby}
        showBackButton={(room.screen !== 'lobby' && room.screen !== 'mode-select') || isLoadingRound}
        onBack={() => {
          if (room.screen === 'rules' && !isLoadingRound) {
            updateScreen('game-setup');
          } else if (room.screen === 'game-setup') {
            updateScreen('lobby');
          } else {
            handleReturnToLobby();
          }
        }}
        resumableRoom={room.screen === 'lobby' ? resumableRoom : null}
        onResumeGame={resumeSavedGame}
        onDismissResume={dismissSavedGame}
        canUndoVar={room.screen === 'playing' && hasVarSnapshot}
        onUndoVar={room.screen === 'playing' && room.activeGame !== 'desembola' ? handleUndoVar : undefined}
        varActiveFlash={varActiveFlash}
        room={room}
        onResetStats={handleResetSessionStats}
        visualTheme={visualTheme}
        onSetVisualTheme={handleSetVisualTheme}
        contentSource={contentSource}
        onSetContentSource={handleSetContentSource}
        onOpenJoinRoomModal={() => setIsJoinRoomOpen(true)}
        isLoadingRound={isLoadingRound}
        onAddPlayer={addLobbyPlayer}
        onRemovePlayer={removePlayer}
      >
        {suddenDeathBanner && room.screen === 'playing' && (
          <div
            data-testid="sudden-death-banner"
            className="mb-1.5 px-4 py-1 border border-amber-400/60 bg-gradient-to-r from-amber-950/80 via-rose-950/80 to-amber-950/80 text-amber-300 font-anton text-sm uppercase tracking-widest text-center animate-pulse shrink-0"
          >
            {suddenDeathBanner}
          </div>
        )}
        <ScreenErrorBoundary
          where="tv"
          resetKey={`${room.screen}:${room.activeGame || ''}`}
          onBackToLobby={handleReturnToLobby}
        >
        <AnimatePresence initial={false} mode="wait">
          {desembolaCarga ? <React.Fragment key="desembola-carga">{desembolaCarga}</React.Fragment> : showLoadingRound ? (
            <motion.div
              key="loading-round"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="h-full flex flex-col items-center justify-center text-center space-y-4 py-8"
            >
              <RdbIcon name="settings" size={72} className="text-[#17B8B8] animate-spin motion-reduce:animate-none" />
              <div className="font-anton text-2xl md:text-4xl text-white uppercase tracking-wider">
                {room.activeGame === 'proibido'
                  ? `GERANDO CARTAS INÉDITAS SOBRE ${(room.theme || 'TEMA').toUpperCase()}...`
                  : 'MOTOR DE IA GERANDO NOVA RODADA...'}
              </div>
              <p className="text-xs font-mono-code text-[#17B8B8]">
                Tema selecionado: {room.theme}
              </p>
            </motion.div>
          ) : room.screen === 'mode-select' ? (
            <motion.div
              key="screen-mode-select"
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full flex-1 min-h-0 overflow-hidden"
            >
              <ScreenModeSelect
                room={room}
                isTvMode={isTvMode}
                onSelectMode={(mode: ConnectionMode) => {
                  if (mode === 'host' || mode === 'multi') {
                    const session = createUniqueRoomSession(mode, room.activeGame, undefined, room.roomId);
                    regenerateRoomCode(session.roomCode, mode, session.sessionKey);
                  } else {
                    broadcastState((prev) => ({
                      ...prev,
                      connectionMode: 'local',
                      customConfig: {
                        ...(prev.customConfig || DEFAULT_GAME_CUSTOM_CONFIG),
                        connectionMode: 'local'
                      }
                    }));
                  }
                }}
                onAddPlayer={addLobbyPlayer}
                onRemovePlayer={removePlayer}
                onSwitchPlayerTeam={switchPlayerTeam}
                onChangeTeamCount={setRoomTeamCount}
                onUpdatePlayerAvatar={updatePlayerAvatar}
                onShuffleTeams={() => {
                  broadcastState((prev) => {
                    const tCount = getTeamCount(prev);
                    const balancedPlayers = balancePlayersIntoTeams(prev.players, tCount);
                    return {
                      ...prev,
                      players: balancedPlayers,
                      teams: syncTeamsRecordFromPlayers(balancedPlayers, prev.teams)
                    };
                  });
                }}
                onSetStartingPlayer={(playerId: string) => {
                  broadcastState((prev) => ({
                    ...prev,
                    startingPlayerId: playerId,
                    customConfig: {
                      ...(prev.customConfig || DEFAULT_GAME_CUSTOM_CONFIG),
                      startingPlayerId: playerId
                    }
                  }));
                }}
                onRegenerateRoomCode={() => {
                  const activeMode = room.connectionMode || 'host';
                  const session = createUniqueRoomSession(activeMode, room.activeGame, undefined, room.roomId);
                  regenerateRoomCode(session.roomCode, activeMode, session.sessionKey);
                }}
                onProceedToLobby={() => {
                  updateScreen('lobby');
                }}
                onSwitchToControllerMode={() => setViewMode('controller')}
                transportStatus={cloudStatus}
                onForceSync={forceSync}
              />
            </motion.div>
          ) : room.screen === 'lobby' ? (
            <motion.div
              key="screen-lobby"
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full flex-1 min-h-0 overflow-hidden"
            >
              <ScreenLobby
                room={room}
                isTvMode={isTvMode}
                resumableRoom={resumableRoom}
                onResumeGame={resumeSavedGame}
                onDismissResume={dismissSavedGame}
                onSelectGame={selectGame}
                onSwitchPlayerTeam={switchPlayerTeam}
                onChangeTeamCount={setRoomTeamCount}
                onAddPlayer={addLobbyPlayer}
                onRemovePlayer={removePlayer}
                onUpdatePlayerAvatar={updatePlayerAvatar}
                onResetStats={handleResetSessionStats}
                onSwitchToControllerMode={() => setViewMode('controller')}
                onPingPlayer={pingPlayerDevice}
                onRegenerateRoomCode={regenerateRoomCode}
                visualTheme={visualTheme}
                onSetVisualTheme={handleSetVisualTheme}
                onOpenJoinRoomModal={() => setIsJoinRoomOpen(true)}
                onGoToModeSelect={() => updateScreen('mode-select')}
              />
            </motion.div>
          ) : room.screen === 'game-setup' ? (
            <motion.div
              key="screen-setup"
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full flex-1 min-h-0"
            >
              <ScreenGameSetup
                room={room}
                isTvMode={isTvMode}
                onSwitchGame={selectGame}
                onBack={() => updateScreen('lobby')}
                onAddPlayer={addLobbyPlayer}
                onRemovePlayer={removePlayer}
                onSwitchPlayerTeam={switchPlayerTeam}
                onChangeTeamCount={setRoomTeamCount}
                onUpdatePlayerAvatar={updatePlayerAvatar}
                onSelectConnectionMode={(mode: ConnectionMode) => {
                  if (mode === 'host' || mode === 'multi') {
                    const session = createUniqueRoomSession(mode, room.activeGame, undefined, room.roomId);
                    regenerateRoomCode(session.roomCode, mode, session.sessionKey);
                  } else {
                    broadcastState((prev) => ({
                      ...prev,
                      connectionMode: 'local',
                      customConfig: {
                        ...(prev.customConfig || DEFAULT_GAME_CUSTOM_CONFIG),
                        connectionMode: 'local'
                      }
                    }));
                  }
                }}
                onShuffleTeams={() => {
                  broadcastState((prev) => {
                    const tCount = getTeamCount(prev);
                    const balancedPlayers = balancePlayersIntoTeams(prev.players, tCount);
                    return {
                      ...prev,
                      players: balancedPlayers,
                      teams: syncTeamsRecordFromPlayers(balancedPlayers, prev.teams)
                    };
                  });
                }}
                onSetStartingPlayer={(playerId: string) => {
                  broadcastState((prev) => ({
                    ...prev,
                    startingPlayerId: playerId,
                    customConfig: {
                      ...(prev.customConfig || DEFAULT_GAME_CUSTOM_CONFIG),
                      startingPlayerId: playerId
                    }
                  }));
                }}
                onRegenerateUniqueRoom={() => {
                  const activeMode = room.connectionMode || 'host';
                  const session = createUniqueRoomSession(activeMode, room.activeGame, undefined, room.roomId);
                  regenerateRoomCode(session.roomCode, activeMode, session.sessionKey);
                }}
                onGoToRules={(cfg) => {
                  broadcastState((prev) => ({
                    ...prev,
                    screen: 'rules',
                    theme: cfg.theme,
                    timerConfig: cfg.timer,
                    maxRounds: cfg.rounds,
                    difficulty: cfg.difficulty,
                    connectionMode: cfg.connectionMode,
                    customConfig: { ...cfg.customConfig, contentSource }
                  }));
                }}
                onStartDirectly={(cfg) => {
                  if (room.activeGame) {
                    broadcastState((prev) => ({
                      ...prev,
                      theme: cfg.theme,
                      timerConfig: cfg.timer,
                      maxRounds: cfg.rounds,
                      difficulty: cfg.difficulty,
                      connectionMode: cfg.connectionMode,
                      customConfig: { ...cfg.customConfig, contentSource }
                    }));
                    if (cfg.connectionMode === 'multi') {
                      setViewMode('controller');
                    }
                    prepareAndStartRound(room.activeGame, cfg.theme, cfg.timer, cfg.rounds, cfg.customConfig);
                  }
                }}
                transportStatus={cloudStatus}
                onForceSync={forceSync}
              />
            </motion.div>
          ) : room.screen === 'rules' && room.activeGame ? (
            <motion.div
              key="screen-rules"
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full flex-1 min-h-0"
            >
              <ScreenRules
                extraScoring={
                  room.activeGame === 'limite' && limiteExactBonusFor(room.customConfig) > 0
                    ? `Bônus ligado: cravar o número exato vale ${limiteExactBonusFor(room.customConfig)} pontos.`
                    : null
                }
                gameId={room.activeGame}
                isTvMode={isTvMode}
                players={room.players}
                onAddPlayer={addLobbyPlayer}
                onRemovePlayer={removePlayer}
                onSwitchPlayerTeam={switchPlayerTeam}
                onBack={() => updateScreen('game-setup')}
                onStartRound={() => {
                  if (room.connectionMode === 'multi') {
                    setViewMode('controller');
                  }
                  prepareAndStartRound(
                    room.activeGame!,
                    room.theme,
                    room.timerConfig,
                    room.maxRounds,
                    room.customConfig
                  );
                }}
              />
            </motion.div>
          ) : room.screen === 'playing' ? <PlayingScreen room={room} isTvMode={isTvMode} broadcastState={broadcastState} handleNextRound={handleNextRound} sendDesembolaAction={sendDesembolaAction} /> : room.screen === 'game-over' ? (
            /* Clean Victory Screen focused on Winning Team/Player & MVP, with clickable icon buttons for Achievements, Hall of Fame, Activity Log & Session History */
            <GameOverScreen room={room} setShareFeedback={setShareFeedback} setActiveGameOverPanel={setActiveGameOverPanel} setIsCompareModalOpen={setIsCompareModalOpen} shareFeedback={shareFeedback} isCompareModalOpen={isCompareModalOpen} activeGameOverPanel={activeGameOverPanel} handleReturnToLobby={handleReturnToLobby} handleRematch={handleRematch} handleRematchSetup={handleRematchSetup} handleResetSessionStats={handleResetSessionStats} />
          ) : null}
        </AnimatePresence>
        </ScreenErrorBoundary>
      </WindowWrapper>

      <AvatarChangeToast players={room.players} />

      {/* Dev Multi-Player Simulator Drawer */}
      {devMode && (
        <Suspense fallback={null}>
          <DevControlsDrawer
            room={room}
            onUpdateRoom={broadcastState}
            onRegisterPlayer={registerPlayer}
            onRemovePlayer={removePlayer}
          />
        </Suspense>
      )}

      {renderJoinRoomModal()}
    </div>
    </Suspense>
  );
}

