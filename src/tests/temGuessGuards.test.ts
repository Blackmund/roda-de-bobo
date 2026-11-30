import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTemGuessToState } from '../utils/temGuess.ts';
import type { TemOuNaoTemGameState } from '../types/game.ts';

const state = (): TemOuNaoTemGameState =>
  ({
    phase: 'GUESSING',
    roundData: { pergunta: 'Frutas?', respostas: [] },
    items: [
      { texto: 'Banana', sinonimos_aceitos: [], votos: 40, revealed: false },
      { texto: 'Maçã', sinonimos_aceitos: [], votos: 35, revealed: false },
      { texto: 'Uva', sinonimos_aceitos: [], votos: 25, revealed: false }
    ],
    activeTeam: 'A',
    turnStepIndex: 0,
    strikes: { A: 0, B: 0, C: 0, D: 0 },
    maxStrikes: 2,
    eliminatedTeams: [],
    freeDomainTeam: null,
    roundScore: { A: 0, B: 0, C: 0, D: 0 }
  }) as unknown as TemOuNaoTemGameState;

test('Tem ou Nao Tem: clique duplo no mesmo acerto nao soma os votos duas vezes nem pula a vez', () => {
  // a TV calculou o indice (0) antes do clique; os dois cliques chegam com o mesmo indice
  const once = applyTemGuessToState(state(), 'A', 'banana', ['A', 'B'], 0);
  assert.equal(once.roundScore.A, 40);
  assert.equal(once.activeTeam, 'B');
  const twice = applyTemGuessToState(once, 'A', 'banana', ['A', 'B'], 0);
  assert.equal(twice, once, 'segundo clique nao muda nada');
  assert.equal(twice.roundScore.A, 40);
  assert.equal(twice.activeTeam, 'B');
});

test('Tem ou Nao Tem: palpite que chega depois do fim da rodada nao marca ponto nem falta', () => {
  const ended = { ...state(), phase: 'ROUND_END' as const };
  assert.equal(applyTemGuessToState(ended, 'A', 'banana', ['A', 'B'], 0), ended);
  assert.equal(applyTemGuessToState(ended, 'A', 'abacaxi', ['A', 'B'], -1), ended);
});

test('Tem ou Nao Tem: erro continua marcando falta e eliminando na 2a', () => {
  let s = applyTemGuessToState(state(), 'A', 'abacaxi', ['A', 'B'], -1);
  assert.equal(s.strikes.A, 1);
  s = applyTemGuessToState({ ...s, activeTeam: 'A' }, 'A', 'kiwi', ['A', 'B'], -1);
  assert.deepEqual(s.eliminatedTeams, ['A']);
  assert.equal(s.freeDomainTeam, 'B');
});
