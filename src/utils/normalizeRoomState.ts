import type { GameId, GameRoom, Player, ScreenState, TeamId } from '../types/game';
import { GAME_LIMITS } from '../config/gameLimits';
import { publicFaixaRoom } from './naSuaFaixaEngine';
import { TEAM_META } from './teamUtils';
import { DEFAULT_AVATAR } from './avatarCatalog';
import { validPlayerAvatar } from './retroAvatars';
import { normalizePVSumPositions } from './perguntasEVerdadesEngine';

/**
 * Porta única de entrada para todo estado de sala que chega de fora (servidor, MQTT, BroadcastChannel,
 * Supabase e localStorage). Descarta o que não tem forma de sala e completa o que falta com valores seguros,
 * para nenhuma tela quebrar com um campo ausente (ex.: o TypeError antigo de WindowWrapperView em
 * `resumableRoom.teams.A.name`, quando a sala salva vinha do servidor sem a equipe A).
 */
export const ROOM_SCHEMA_VERSION = 2;

const SCREENS: ScreenState[] = ['mode-select', 'lobby', 'game-setup', 'rules', 'playing', 'round-summary', 'game-over'];
const TEAM_IDS: TeamId[] = ['A', 'B', 'C', 'D'];
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

function normalizePlayer(raw: unknown, i: number): Player | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const team: TeamId = TEAM_IDS.includes(raw.team) ? raw.team : 'A';
  return {
    ...(raw as Player),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : `Jogador ${i + 1}`,
    avatar: raw.avatar === '' ? '' : validPlayerAvatar(raw.avatar) ?? DEFAULT_AVATAR,
    color: typeof raw.color === 'string' ? raw.color : '#17B8B8',
    team,
    isVip: !!raw.isVip,
    score: num(raw.score, 0),
    connected: raw.connected !== false,
    lastActive: num(raw.lastActive, 0),
    powerCards: isObj(raw.powerCards) ? raw.powerCards : { ligacao: false, troca: false, x2: false, menos1: false }
  } as Player;
}

/** Devolve a sala normalizada, ou null quando o que chegou não é uma sala. */
export function normalizeRoomState(raw: unknown): GameRoom | null {
  if (!isObj(raw)) return null;
  if (typeof raw.roomId !== 'string' || !raw.roomId) return null;
  if (typeof raw.schemaVersion === 'number' && raw.schemaVersion > ROOM_SCHEMA_VERSION) return null;
  if (raw.players !== undefined && !Array.isArray(raw.players)) return null;
  if (raw.teams !== undefined && raw.teams !== null && !isObj(raw.teams)) return null;

  const players = ((raw.players as unknown[]) || []).map(normalizePlayer).filter((p): p is Player => !!p);
  const rawTeams = isObj(raw.teams) ? raw.teams : {};
  const teams = {} as GameRoom['teams'];
  TEAM_IDS.forEach((t) => {
    const src = rawTeams[t];
    const required = t === 'A' || t === 'B';
    if (!isObj(src) && !required) return;
    const base = isObj(src) ? src : {};
    (teams as Record<string, unknown>)[t] = {
      ...base,
      id: t,
      name: typeof base.name === 'string' && base.name ? base.name : TEAM_META[t].defaultName,
      score: num(base.score, 0),
      members: Array.isArray(base.members) ? base.members : players.filter((p) => p.team === t).map((p) => p.id)
    };
  });

  const stats = isObj(raw.sessionStats) ? raw.sessionStats : {};
  const room: GameRoom = {
    ...(raw as GameRoom),
    screen: SCREENS.includes(raw.screen) ? raw.screen : 'lobby',
    activeGame: typeof raw.activeGame === 'string' && raw.activeGame in GAME_LIMITS ? (raw.activeGame as GameId) : null,
    players,
    teams,
    roundNumber: Math.max(1, num(raw.roundNumber, 1)),
    maxRounds: Math.max(1, num(raw.maxRounds, 3)),
    timerConfig: num(raw.timerConfig, 0),
    theme: typeof raw.theme === 'string' ? raw.theme : 'Geral',
    lastUpdated: num(raw.lastUpdated, 0),
    sessionStats: {
      ...stats,
      totalMatches: num(stats.totalMatches, 0),
      victoriesA: num(stats.victoriesA, 0),
      victoriesB: num(stats.victoriesB, 0),
      totalPointsA: num(stats.totalPointsA, 0),
      totalPointsB: num(stats.totalPointsB, 0),
      history: Array.isArray(stats.history) ? stats.history : []
    } as GameRoom['sessionStats'],
    roundLog: Array.isArray(raw.roundLog) ? raw.roundLog : []
  };
  // tela de jogo sem jogo ativo renderizaria em branco: volta ao lobby
  if ((room.screen === 'playing' || room.screen === 'rules' || room.screen === 'game-over') && !room.activeGame) {
    room.screen = 'lobby';
  }
  if (room.perguntasEVerdades) {
    room.perguntasEVerdades = {
      ...room.perguntasEVerdades,
      selectedPositionsQ1: normalizePVSumPositions(room.perguntasEVerdades.selectedPositionsQ1)
    };
  }
  return publicFaixaRoom(room);
}
