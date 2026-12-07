import type { FaixaCard, FaixaTema } from '../data/naSuaFaixaBank';
import type { GameRoom } from '../types/game';

export const POSITIONS = [1, 2, 3, 4, 5, 6, 7] as const;
export const FAIXA_POINTS = [1, 2, 4] as const;
export type FaixaPoints = (typeof FAIXA_POINTS)[number];
export interface FaixaGuess {
  start: number;
  value: FaixaPoints;
}

export interface FaixaState {
  id: string;
  card: FaixaCard;
  phase: 'ANSWER' | 'GUESS' | 'REVEAL';
  playerIds: string[];
  subjectId: string;
  answer?: number;
  guesses: Record<string, FaixaGuess>;
  pointsAwarded: Record<string, number>;
  usedCards: number[];
  observations: { playerId: string; tema: FaixaTema; answer: number }[];
}

export function buildFaixaState(
  card: FaixaCard, playerIds: string[], roundNumber: number, previous?: FaixaState
): FaixaState {
  const order = previous?.playerIds ?? playerIds;
  const observations = previous?.observations ?? [];
  return {
    id: Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4))).join('-'),
    card,
    phase: 'ANSWER',
    playerIds: order,
    subjectId: order[(roundNumber - 1) % order.length],
    guesses: {},
    pointsAwarded: {},
    usedCards: [...(previous?.usedCards ?? []), card.id],
    observations: previous?.answer === undefined ? observations : [
      ...observations, { playerId: previous.subjectId, tema: previous.card.tema, answer: previous.answer }
    ]
  };
}

export const faixaWidth = (value: FaixaPoints) => value === 4 ? 1 : value === 2 ? 3 : 5;

export function validFaixaGuess(guess: FaixaGuess): boolean {
  return FAIXA_POINTS.includes(guess.value) && Number.isInteger(guess.start) &&
    guess.start >= 1 && guess.start + faixaWidth(guess.value) - 1 <= POSITIONS.length;
}

export function faixaScore(answer: number, guess: FaixaGuess): number {
  return validFaixaGuess(guess) && answer >= guess.start && answer < guess.start + faixaWidth(guess.value)
    ? guess.value : 0;
}

export function answerFaixa(state: FaixaState, playerId: string, answer: number): FaixaState {
  if (state.phase !== 'ANSWER' || playerId !== state.subjectId || !POSITIONS.some((n) => n === answer)) return state;
  return { ...state, answer, phase: 'GUESS' };
}

export function guessFaixa(state: FaixaState, playerId: string, guess: FaixaGuess): FaixaState {
  if (state.phase !== 'GUESS' || playerId === state.subjectId || !state.playerIds.includes(playerId) ||
      Object.hasOwn(state.guesses, playerId) || !validFaixaGuess(guess)) return state;
  return { ...state, guesses: { ...state.guesses, [playerId]: guess } };
}

export function revealFaixa(state: FaixaState): FaixaState {
  if (state.phase === 'REVEAL') return state;
  const answer = state.answer;
  const pointsAwarded = answer === undefined ? {} : Object.fromEntries(
    Object.entries(state.guesses).map(([id, guess]) => [id, faixaScore(answer, guess)])
  );
  return { ...state, phase: 'REVEAL', pointsAwarded };
}

export function updateFaixa(
  room: GameRoom, roundId: string, update: (state: FaixaState) => FaixaState
): GameRoom {
  const state = room.naSuaFaixa;
  if (room.screen !== 'playing' || room.activeGame !== 'na-sua-faixa' ||
      state?.id !== roundId || state.usedCards.length !== room.roundNumber) return room;
  const next = update(state);
  return next === state ? room : { ...room, naSuaFaixa: next };
}
