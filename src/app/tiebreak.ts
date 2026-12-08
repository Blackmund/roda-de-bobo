import type { GameId, GameRoom, Player, TeamId, TiebreakState } from '../types/game';
import { getGameLimits, isIndividualGame } from '../config/gameLimits';
import { isCooperativeMatch } from '../utils/roundPoints';

/**
 * Regra única de desempate (decisão do dono):
 * - Partida que termina empatada no topo (inclusive 0 a 0) ganha uma rodada extra só entre os empatados
 *   (jogadores nos jogos individuais, equipes nos de equipe).
 * - No máximo 3 rodadas extras. Se continuar empatado, a partida acaba em "Empate" e a vitória é dividida.
 * - O formato da rodada extra de cada jogo vem de `GAME_LIMITS[jogo].tiebreak` (config/gameLimits.ts).
 * - Durante o desempate, só os pontos dos empatados contam; os demais podem até jogar, mas não pontuam.
 */
export const MAX_TIEBREAK_ROUNDS = 3;

export type TiebreakMode = TiebreakState['mode'];

export function tiebreakModeFor(gameId: GameId | null | undefined): TiebreakMode {
  return isIndividualGame(gameId) ? 'player' : 'team';
}

/** Quem está no topo (ids de jogador ou de equipe), olhando só para `among` quando informado. */
export function findLeaders(
  mode: TiebreakMode,
  players: Pick<Player, 'id' | 'score'>[],
  teamScores: Partial<Record<TeamId, number>>,
  teamIds: TeamId[],
  among?: string[] | null
): string[] {
  const entries: Array<{ id: string; score: number }> =
    mode === 'player'
      ? players.map((p) => ({ id: p.id, score: p.score || 0 }))
      : teamIds.map((t) => ({ id: t, score: teamScores[t] || 0 }));
  const pool = among && among.length ? entries.filter((e) => among.includes(e.id)) : entries;
  if (pool.length === 0) return [];
  const top = Math.max(...pool.map((e) => e.score));
  return pool.filter((e) => e.score === top).map((e) => e.id);
}

/** Este jogo desempata com rodada extra? (cooperativo de 2 e jogos com regra própria não) */
export function canTiebreak(room: GameRoom): boolean {
  const meta = getGameLimits(room.activeGame);
  if (!meta || meta.tiebreak === 'own-rule') return false;
  return !isCooperativeMatch(room);
}

/** Quantas rodadas da sala um desempate usa: uma por equipe empatada nos jogos de vez por equipe. */
export function tiebreakRoundCount(gameId: GameId | null | undefined, contenders: string[]): number {
  const meta = getGameLimits(gameId);
  if (meta?.tiebreak === 'extra-lap' && tiebreakModeFor(gameId) === 'team') return Math.max(1, contenders.length);
  return 1;
}

export function startTiebreak(room: GameRoom, contenders: string[], nextRoundNum: number): TiebreakState {
  const rounds = tiebreakRoundCount(room.activeGame, contenders);
  return {
    round: (room.tiebreak?.round || 0) + 1,
    mode: tiebreakModeFor(room.activeGame),
    contenders,
    startRound: nextRoundNum,
    rounds
  };
}

/** O jogador disputa o desempate em andamento? (sem desempate, todos disputam) */
export function isTiebreakContender(room: Pick<GameRoom, 'tiebreak' | 'players'>, playerId: string): boolean {
  const tb = room.tiebreak;
  if (!tb) return true;
  if (tb.mode === 'player') return tb.contenders.includes(playerId);
  const team = room.players.find((p) => p.id === playerId)?.team;
  return !!team && tb.contenders.includes(team);
}

/** Equipe da vez durante um desempate de volta (extra-lap): as empatadas, na ordem. */
export function tiebreakTeamForRound(room: Pick<GameRoom, 'tiebreak' | 'roundNumber'>): TeamId | null {
  const tb = room.tiebreak;
  if (!tb || tb.mode !== 'team' || tb.contenders.length === 0) return null;
  const idx = Math.max(0, room.roundNumber - tb.startRound) % tb.contenders.length;
  return tb.contenders[idx] as TeamId;
}

/**
 * Durante o desempate, tira os pontos de quem não está empatado (os pontos da rodada e o placar do jogador).
 * `prev` é a sala antes da rodada, `updatedPlayers` já tem os pontos da rodada somados.
 */
export function filterTiebreakRound(
  prev: GameRoom,
  roundPts: Record<TeamId, number>,
  updatedPlayers: Player[]
): { roundPts: Record<TeamId, number>; players: Player[] } {
  const tb = prev.tiebreak;
  if (!tb) return { roundPts, players: updatedPlayers };
  const pts = { ...roundPts };
  const players = updatedPlayers.map((p) => {
    if (isTiebreakContender(prev, p.id)) return p;
    const before = prev.players.find((x) => x.id === p.id);
    const gained = (p.score || 0) - (before?.score || 0);
    if (tb.mode === 'player' && gained !== 0 && p.team) pts[p.team] = (pts[p.team] || 0) - gained;
    return { ...p, score: before?.score || 0 };
  });
  if (tb.mode === 'team') {
    (Object.keys(pts) as TeamId[]).forEach((t) => {
      if (!tb.contenders.includes(t)) pts[t] = 0;
    });
  }
  return { roundPts: pts, players };
}

export function tiebreakBanner(tb: TiebreakState, names: string[]): string {
  const who = names.join(' x ');
  return `⚡ EMPATE${who ? `: ${who}` : ''}! DESEMPATE ${tb.round}/${MAX_TIEBREAK_ROUNDS} — SÓ OS EMPATADOS PONTUAM`;
}
