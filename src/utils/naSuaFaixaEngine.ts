import type { FaixaCard, FaixaTema } from '../data/naSuaFaixaBank';
import type { GameRoom } from '../types/game';

export const FAIXA_LENGTH = 1000;
export const FAIXA_TARGET = 12;
export const FAIXA_POINTS = [1, 2, 3] as const;
export const FAIXA_WIDTHS = { 1: 280, 2: 210, 3: 140 } as const;
export type FaixaPoints = (typeof FAIXA_POINTS)[number];
export interface FaixaGuess {
  start: number;
  value: FaixaPoints;
}

export const FAIXA_PHASES = ['CARD', 'ANSWER', 'GUESS', 'COVERED', 'UNCOVER', 'REVEAL'] as const;
export interface FaixaState {
  rulesVersion: 2;
  id: string;
  card: FaixaCard;
  side?: 0 | 1;
  phase: (typeof FAIXA_PHASES)[number];
  playerIds: string[];
  subjectId: string;
  turnIndex: number;
  answer?: number;
  guesses: Record<string, FaixaGuess>;
  pointsAwarded: Record<string, number>;
  usedCards: number[];
  observations: { playerId: string; tema: FaixaTema; answer: number }[];
}

export const faixaFace = (s: FaixaState) => s.side === undefined ? undefined : s.card.faces[s.side];
export const faixaWidth = (value: FaixaPoints) => FAIXA_WIDTHS[value];
export const faixaPercent = (n: number) => n / FAIXA_LENGTH * 100;
export const faixaPosition = (n: number) => Number.isInteger(n) && n >= 0 && n <= FAIXA_LENGTH;

/**
 * Ordem da mesa para a proxima carta: quem saiu da sala sai da roda; quem entrou no meio da partida espera a
 * volta terminar e entra no fim da ordem. A vez de ser o "dono da carta" passa para o proximo que continua na sala.
 */
export function nextFaixaOrder(
  playerIds: string[], roundNumber: number, previous?: Pick<FaixaState, 'playerIds' | 'subjectId'>
): { order: string[]; subjectId: string } {
  if (!previous || previous.playerIds.length === 0) {
    return { order: playerIds, subjectId: playerIds[(Math.max(1, roundNumber) - 1) % Math.max(1, playerIds.length)] };
  }
  const prevOrder = previous.playerIds;
  let order = prevOrder.filter((id) => playerIds.includes(id));
  const prevIdx = Math.max(0, prevOrder.indexOf(previous.subjectId));
  let subjectId: string | undefined;
  let wrapped = false;
  for (let i = 1; i <= prevOrder.length; i++) {
    const idx = (prevIdx + i) % prevOrder.length;
    if (idx <= prevIdx) wrapped = true;
    if (order.includes(prevOrder[idx])) {
      subjectId = prevOrder[idx];
      break;
    }
  }
  const newcomers = playerIds.filter((id) => !order.includes(id));
  if (wrapped || !subjectId) {
    order = [...order, ...newcomers];
    subjectId = order[0];
  }
  return { order, subjectId: subjectId ?? playerIds[0] };
}

export function buildFaixaState(
  card: FaixaCard, playerIds: string[], roundNumber: number, previous?: FaixaState
): FaixaState {
  const { order, subjectId } = nextFaixaOrder(playerIds, roundNumber, previous);
  const observations = previous?.observations ?? [];
  const previousFace = previous && faixaFace(previous);
  return {
    rulesVersion: 2,
    id: Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4))).join('-'),
    card,
    phase: 'CARD',
    playerIds: order,
    subjectId,
    turnIndex: 1,
    guesses: {},
    pointsAwarded: {},
    usedCards: [...(previous?.usedCards ?? []), card.id],
    observations: previous?.answer === undefined || !previousFace ? observations : [
      ...observations, { playerId: previous.subjectId, tema: previousFace.tema, answer: previous.answer }
    ]
  };
}

export function faixaTurn(s: FaixaState): string | undefined {
  if (s.phase === 'CARD' || s.phase === 'ANSWER' || s.phase === 'UNCOVER') return s.subjectId;
  if (s.phase !== 'GUESS') return undefined;
  return s.playerIds[(s.playerIds.indexOf(s.subjectId) + s.turnIndex) % s.playerIds.length];
}

export function validFaixaGuess(guess: FaixaGuess): boolean {
  return FAIXA_POINTS.includes(guess.value) && faixaPosition(guess.start) &&
    guess.start + faixaWidth(guess.value) <= FAIXA_LENGTH;
}

export function faixaScore(answer: number, guess: FaixaGuess): number {
  return faixaPosition(answer) && validFaixaGuess(guess) &&
    answer >= guess.start && answer <= guess.start + faixaWidth(guess.value) ? guess.value : 0;
}

export function chooseFaixaSide(s: FaixaState, playerId: string, side: number): FaixaState {
  if (s.phase !== 'CARD' || playerId !== s.subjectId || (side !== 0 && side !== 1)) return s;
  return { ...s, phase: 'ANSWER', side };
}

export function lockFaixa(s: FaixaState, playerId: string): FaixaState {
  if (s.phase !== 'ANSWER' || playerId !== s.subjectId) return s;
  return { ...s, phase: 'GUESS' };
}

export function guessFaixa(s: FaixaState, playerId: string, guess: FaixaGuess): FaixaState {
  if (s.phase !== 'GUESS' || playerId !== faixaTurn(s) || !validFaixaGuess(guess)) return s;
  const turnIndex = s.turnIndex + 1;
  return {
    ...s, turnIndex, phase: turnIndex === s.playerIds.length ? 'COVERED' : 'GUESS',
    guesses: { ...s.guesses, [playerId]: guess }
  };
}

export function requestFaixaReveal(s: FaixaState): FaixaState {
  return s.phase === 'COVERED' ? { ...s, phase: 'UNCOVER' } : s;
}

export function revealFaixa(s: FaixaState, playerId: string, answer: number): FaixaState {
  if (s.phase !== 'UNCOVER' || playerId !== s.subjectId || !faixaPosition(answer)) return s;
  const pointsAwarded = Object.fromEntries(Object.entries(s.guesses).map(([id, guess]) => [id, faixaScore(answer, guess)]));
  return { ...s, phase: 'REVEAL', answer, pointsAwarded };
}

export function cancelFaixaRound(s: FaixaState): FaixaState {
  return s.phase === 'REVEAL' ? s : { ...s, phase: 'REVEAL' };
}

/** Normaliza o formato legado, que gravava a linha secreta no estado público. */
export function publicFaixaRoom(room: GameRoom): GameRoom {
  const s = room.naSuaFaixa;
  if (!s) return room;
  if (s.rulesVersion !== 2) {
    return room.activeGame === 'na-sua-faixa' && room.screen === 'playing'
      ? { ...room, screen: 'lobby', activeGame: null, roundNumber: 1, naSuaFaixa: undefined }
      : { ...room, naSuaFaixa: undefined };
  }
  if (s.phase === 'REVEAL' || !Object.hasOwn(s, 'answer')) return room;
  const { answer: _answer, ...publicRound } = s;
  return { ...room, naSuaFaixa: publicRound };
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
