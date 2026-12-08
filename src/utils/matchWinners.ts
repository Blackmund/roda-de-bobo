import type { GameHistoryEntry, PlayerScoreSnapshot, TeamId } from '../types/game';

type WinnerEntry = Pick<GameHistoryEntry, 'winnerTeam'> &
  Partial<Pick<GameHistoryEntry, 'winnerPlayerIds' | 'winnerTeams' | 'playerScores'>>;

/**
 * Quem venceu uma partida do historico. Nos jogos individuais vale `winnerPlayerIds` (a equipe do campeao nao
 * leva a vitoria junto); nos de equipe, os membros da(s) equipe(s) vencedora(s). Partidas antigas, sem esses
 * campos, continuam pela equipe de `winnerTeam`.
 */
export function historyWinnerPlayerIds(entry: WinnerEntry): string[] {
  if (Array.isArray(entry.winnerPlayerIds)) return entry.winnerPlayerIds;
  const teams = historyWinnerTeams(entry);
  return (entry.playerScores || []).filter((p) => p.team && teams.includes(p.team)).map((p) => p.id);
}

export function historyWinnerTeams(entry: WinnerEntry): TeamId[] {
  if (Array.isArray(entry.winnerTeams)) return entry.winnerTeams;
  return entry.winnerTeam && entry.winnerTeam !== 'EMPATE' ? [entry.winnerTeam] : [];
}

export function isHistoryWinner(entry: WinnerEntry, ps: Pick<PlayerScoreSnapshot, 'id' | 'team'>): boolean {
  if (Array.isArray(entry.winnerPlayerIds)) return entry.winnerPlayerIds.includes(ps.id);
  return !!ps.team && historyWinnerTeams(entry).includes(ps.team);
}
