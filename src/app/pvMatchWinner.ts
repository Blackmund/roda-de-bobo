import type { GameHistoryEntry, GameRoom, Team, TeamId } from '../types/game';
import { applyPVMatchResult, PV_MATCH_WIN_POINTS } from '../utils/perguntasEVerdadesEngine';
import { buildMatchMVPSnapshot } from '../utils/sessionPersistence';
import { getActiveTeamIds } from '../utils/teamUtils';

/**
 * Fim de partida do Perguntas e Verdades: o vencedor leva os pontos para a equipe dele (qualquer uma, A a D),
 * as outras equipes continuam na sala e o historico da sessao guarda o placar de todas.
 */
export function applyPVMatchWinner(prev: GameRoom, winnerPlayerId: string, reason: string, now = Date.now()): GameRoom {
  const winPlayer = prev.players.find((pl) => pl.id === winnerPlayerId);
  const winTeam: TeamId | undefined = winPlayer?.team;

  const teams: GameRoom['teams'] = { ...prev.teams };
  if (winTeam) {
    const base: Team = prev.teams[winTeam] || { id: winTeam, name: `Equipe ${winTeam}`, score: 0, members: [] };
    teams[winTeam] = { ...base, score: (base.score || 0) + PV_MATCH_WIN_POINTS };
  }
  const scoreOf = (t: TeamId) => teams[t]?.score || 0;
  const pointsOf = (t: TeamId) => (winTeam === t ? PV_MATCH_WIN_POINTS : 0);

  // UX-19: estatisticas da partida a partir da propria serie, sem somar sobre valores antigos.
  const pvPrev = prev.perguntasEVerdades;
  const pvMatchRounds = Math.max(1, pvPrev?.matchRoundNumber || 1);
  const pvWins = {
    ...(pvPrev?.roundWinsByPlayer || {}),
    [winnerPlayerId]: (pvPrev?.roundWinsByPlayer?.[winnerPlayerId] || 0) + 1
  };
  const updatedPlayers = applyPVMatchResult(prev.players, winnerPlayerId, pvMatchRounds, pvWins);

  const teamIds = Array.from(new Set<TeamId>([...getActiveTeamIds(prev), ...(winTeam ? [winTeam] : [])]));
  const best = Math.max(0, ...teamIds.map(scoreOf));
  const leaders = teamIds.filter((t) => scoreOf(t) === best);
  const winnerTeam: TeamId | 'EMPATE' = best > 0 && leaders.length === 1 ? leaders[0] : 'EMPATE';

  const updatedRoundLog = [
    ...(prev.roundLog || []),
    {
      id: 'pv_win_' + now,
      roundNumber: pvPrev?.auctionRound || 1,
      gameId: 'perguntas-e-verdades' as const,
      gameName: 'PERGUNTAS E VERDADES',
      winnerTeam,
      pointsA: pointsOf('A'),
      pointsB: pointsOf('B'),
      cumulativeScoreA: scoreOf('A'),
      cumulativeScoreB: scoreOf('B'),
      headline: `👑 ${winPlayer?.name || 'Jogador'} venceu em Perguntas e Verdades!`,
      subheadline: reason,
      topPlayerName: winPlayer?.name,
      timestamp: now
    }
  ];

  const historyItem: GameHistoryEntry = {
    id: 'match_' + now,
    gameId: 'perguntas-e-verdades',
    gameName: 'PERGUNTAS E VERDADES',
    timestamp: now,
    winnerTeam,
    scoring: 'individual',
    winnerPlayerIds: [winnerPlayerId],
    winnerTeams: [],
    sharedVictory: false,
    scoreA: scoreOf('A'),
    scoreB: scoreOf('B'),
    scoreC: scoreOf('C'),
    scoreD: scoreOf('D'),
    roundsPlayed: pvMatchRounds,
    theme: 'O Jogo do Diabo: Perguntas e Verdades',
    playerScores: updatedPlayers.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      team: p.team,
      score: p.score,
      roundsPlayed: p.roundsPlayed,
      roundsWon: p.roundsWon,
      accuracy: p.accuracy
    })),
    mvp: buildMatchMVPSnapshot(updatedPlayers, scoreOf('A'), scoreOf('B'), pvMatchRounds, prev.teams.A?.name, prev.teams.B?.name),
    roundLog: updatedRoundLog
  };

  const stats = prev.sessionStats;
  return {
    ...prev,
    screen: 'game-over',
    players: updatedPlayers,
    roundLog: updatedRoundLog,
    perguntasEVerdades: pvPrev ? { ...pvPrev, phase: 'FINISHED', winnerPlayerId, winReason: reason } : undefined,
    teams,
    sessionStats: {
      ...stats,
      totalMatches: stats.totalMatches + 1,
      // jogo individual: a vitoria e do jogador (winnerPlayerIds), nao conta como vitoria de equipe
      victoriesA: stats.victoriesA,
      victoriesB: stats.victoriesB,
      victoriesC: stats.victoriesC || 0,
      victoriesD: stats.victoriesD || 0,
      totalPointsA: stats.totalPointsA + scoreOf('A'),
      totalPointsB: stats.totalPointsB + scoreOf('B'),
      totalPointsC: (stats.totalPointsC || 0) + scoreOf('C'),
      totalPointsD: (stats.totalPointsD || 0) + scoreOf('D'),
      history: [...stats.history, historyItem]
    }
  };
}
