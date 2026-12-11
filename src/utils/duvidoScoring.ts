import type { DuvidoGameState, GameRoom, TeamId } from '../types/game';
import { getActiveTeamIds, getNextTeamId } from './teamUtils';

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

export function duvidoResultCredit(room: GameRoom): TeamId | null {
  const state = room.duvido;
  const winner = state?.resultWinnerTeam;
  if (state?.phase !== 'RESULT' || !winner || !room.teams[winner]) return null;
  if (room.tiebreak?.mode === 'team' && !room.tiebreak.contenders.includes(winner)) return null;
  return winner;
}

/** Atualiza resultado e placar na mesma publicação da sala. */
export function reconcileDuvidoScore(previous: GameRoom, next: GameRoom): GameRoom {
  if (previous === next || previous.duvido === next.duvido || !next.duvido ||
      previous.screen !== 'playing' || next.screen !== 'playing' ||
      previous.activeGame !== 'duvido' || next.activeGame !== 'duvido' ||
      previous.roomId !== next.roomId || previous.roundNumber !== next.roundNumber) return next;

  const before = previous.duvido?.creditedTeam ?? null;
  const after = duvidoResultCredit(next);
  if (before === after) return next;

  const teams = { ...next.teams };
  if (before && teams[before]) teams[before] = { ...teams[before], score: teams[before].score - 1 };
  const winner = after && teams[after];
  if (after && winner) teams[after] = { ...winner, score: winner.score + 1 };
  return { ...next, teams, duvido: { ...next.duvido, creditedTeam: after } };
}
