import type { DuvidoGameState, GameRoom, TeamId } from '../types/game';
import { ALL_TEAM_IDS, getActiveTeamIds, getNextTeamId } from './teamUtils';

export const normalizeDuvidoAnswer = (answer: string) =>
  answer.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();

export function addDuvidoItem(state: DuvidoGameState, answer?: string): DuvidoGameState {
  if (state.phase !== 'EXECUTION' || !state.challengedTeam) return state;
  const key = answer === undefined ? null : normalizeDuvidoAnswer(answer);
  if (key === '' || (key && state.acceptedItems?.includes(key))) return state;
  // Rodadas salvas antes da checagem automática podem ter itens sem identificação.
  const acceptedItems = [...(state.acceptedItems ?? Array<null>(state.validCount).fill(null)), key];
  const validCount = state.validCount + 1;
  if (validCount < state.currentBid) return { ...state, validCount, acceptedItems };
  return {
    ...state,
    acceptedItems,
    validCount,
    phase: 'RESULT',
    timerActive: false,
    resultWinnerTeam: state.challengedTeam,
    resultReason: `META DE ${state.currentBid} ITENS ALCANÇADA COM SUCESSO!`
  };
}

export function undoDuvidoItem(state: DuvidoGameState): DuvidoGameState {
  const wonOnItem = state.phase === 'RESULT' && state.resultWinnerTeam === state.challengedTeam &&
    state.validCount >= state.currentBid;
  if ((state.phase !== 'EXECUTION' && !wonOnItem) || state.validCount <= 0) return state;
  return {
    ...state,
    phase: 'EXECUTION',
    validCount: state.validCount - 1,
    acceptedItems: state.acceptedItems?.slice(0, -1),
    resultWinnerTeam: null,
    resultReason: ''
  };
}

export function failDuvidoChallenge(state: DuvidoGameState, room: GameRoom, reason: string): DuvidoGameState {
  if (state.phase !== 'EXECUTION' || !state.challengedTeam) return state;
  return {
    ...state,
    phase: 'RESULT',
    timerActive: false,
    resultWinnerTeam: state.doubtingTeam ?? getNextTeamId(state.challengedTeam, getActiveTeamIds(room)),
    resultReason: reason
  };
}

export function invalidateLastDuvidoItem(state: DuvidoGameState, room: GameRoom, reason: string): DuvidoGameState {
  const corrected = undoDuvidoItem(state);
  return failDuvidoChallenge(corrected, room, reason);
}

function canScore(room: GameRoom, team: TeamId) {
  return Boolean(room.teams[team]) &&
    (room.tiebreak?.mode !== 'team' || room.tiebreak.contenders.includes(team));
}

export function duvidoThemeWinner(room: GameRoom): TeamId | null {
  const state = room.duvido;
  const winner = state?.resultWinnerTeam;
  return state?.phase === 'RESULT' && winner && canScore(room, winner) ? winner : null;
}

export function duvidoRoundPoints(room: GameRoom): Record<TeamId, number> {
  const points = { A: 0, B: 0, C: 0, D: 0 };
  const state = room.duvido;
  if (state?.challengedTeam && canScore(room, state.challengedTeam)) {
    points[state.challengedTeam] = state.validCount || 0;
  }
  const winner = duvidoThemeWinner(room);
  // Quem gritou Duvido continua recebendo um ponto quando ganha o tema.
  if (winner && !points[winner]) points[winner] = 1;
  return points;
}

export function duvidoPublishedPoints(room: GameRoom, team: TeamId): number {
  return room.duvido?.creditedPoints?.[team] ?? Number(room.duvido?.creditedTeam === team);
}

export function duvidoThemesWon(room: GameRoom): Record<TeamId, number> {
  const count = (team: TeamId) => Math.max(0, (room.teams[team]?.score ?? 0) - duvidoPublishedPoints(room, team));
  // Em partidas antigas, cada ponto já encerrado equivalia a um tema.
  return room.duvidoThemesWon ?? { A: count('A'), B: count('B'), C: count('C'), D: count('D') };
}

/** Atualiza resultado e placar na mesma publicação da sala. */
export function reconcileDuvidoScore(previous: GameRoom, next: GameRoom): GameRoom {
  if (previous === next || previous.duvido === next.duvido || !next.duvido ||
      previous.screen !== 'playing' || next.screen !== 'playing' ||
      previous.activeGame !== 'duvido' || next.activeGame !== 'duvido' ||
      previous.roomId !== next.roomId || previous.roundNumber !== next.roundNumber) return next;

  const points = duvidoRoundPoints(next);
  if (ALL_TEAM_IDS.every((team) => points[team] === duvidoPublishedPoints(previous, team))) return next;

  const teams = { ...next.teams };
  for (const team of ALL_TEAM_IDS) {
    const entry = teams[team];
    const delta = points[team] - duvidoPublishedPoints(previous, team);
    if (entry && delta) teams[team] = { ...entry, score: entry.score + delta };
  }
  return {
    ...next,
    teams,
    duvidoThemesWon: duvidoThemesWon(previous),
    duvido: { ...next.duvido, creditedPoints: points, creditedTeam: undefined }
  };
}
