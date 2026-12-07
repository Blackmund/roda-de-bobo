import assert from 'node:assert/strict';
import test from 'node:test';
import { drawFaixaCard, FAIXA_CARDS } from '../data/naSuaFaixaBank';
import type { GameRoom } from '../types/game';
import { mergeConcurrentSubmissions } from '../utils/concurrentSubmissions';
import { answerFaixa, buildFaixaState, faixaScore, guessFaixa, revealFaixa, updateFaixa } from '../utils/naSuaFaixaEngine';

const ids = ['alvo', 'a', 'b'];
const build = () => buildFaixaState(FAIXA_CARDS[0], ids, 1);
const roomWith = (round: ReturnType<typeof build>) => ({
  roomId: 'TEST', roundNumber: 1, screen: 'playing', activeGame: 'na-sua-faixa', naSuaFaixa: round
} as GameRoom);

test('a escala valida a largura, inclui os extremos da faixa e premia a precisão', () => {
  assert.equal(faixaScore(7, { start: 3, value: 1 }), 1);
  assert.equal(faixaScore(3, { start: 3, value: 1 }), 1);
  assert.equal(faixaScore(6, { start: 4, value: 2 }), 2);
  assert.equal(faixaScore(7, { start: 4, value: 2 }), 0);
  assert.equal(faixaScore(7, { start: 7, value: 4 }), 4);
  assert.equal(faixaScore(7, { start: 6, value: 2 }), 0);
  assert.equal(faixaScore(7, { start: 6.5, value: 4 }), 0);
});

test('apenas o alvo responde, participantes palpitam uma vez e a rodada é idempotente', () => {
  const open = build();
  assert.equal(answerFaixa(open, 'a', 5), open);
  assert.equal(answerFaixa(open, 'alvo', 0), open);
  assert.equal(guessFaixa(open, 'a', { start: 5, value: 4 }), open);
  const guessing = answerFaixa(open, 'alvo', 5);
  assert.equal(answerFaixa(guessing, 'alvo', 4), guessing);
  assert.equal(guessFaixa(guessing, 'alvo', { start: 5, value: 4 }), guessing);
  assert.equal(guessFaixa(guessing, 'fora', { start: 5, value: 4 }), guessing);
  const first = guessFaixa(guessing, 'a', { start: 5, value: 4 });
  assert.equal(guessFaixa(first, 'a', { start: 4, value: 4 }), first);
  const revealed = revealFaixa(first);
  assert.deepEqual(revealed.pointsAwarded, { a: 4 });
  assert.equal(revealFaixa(revealed), revealed);
  assert.deepEqual(revealFaixa(open).pointsAwarded, {});
});

test('reconexão conserva os palpites concorrentes e não reabre a rodada revelada', () => {
  const open = build();
  const guessing = answerFaixa(open, 'alvo', 5);
  const a = roomWith(guessFaixa(guessing, 'a', { start: 5, value: 4 }));
  const b = roomWith(guessFaixa(guessing, 'b', { start: 1, value: 2 }));
  const merged = mergeConcurrentSubmissions(a, b);
  const revealed = revealFaixa(merged.naSuaFaixa!);
  assert.deepEqual(revealed.pointsAwarded, { a: 4, b: 0 });
  assert.equal(mergeConcurrentSubmissions(roomWith(revealed), b).naSuaFaixa, revealed);
  assert.equal(mergeConcurrentSubmissions(a, roomWith(open)).naSuaFaixa, a.naSuaFaixa);
  assert.equal(updateFaixa(merged, 'round-old', revealFaixa), merged);
  assert.equal(updateFaixa({ ...merged, roundNumber: 2 }, open.id, revealFaixa).naSuaFaixa, merged.naSuaFaixa);
});

test('o banco esgotado na sessão ainda prioriza cartas que não saíram na partida', () => {
  const used = FAIXA_CARDS.slice(0, -1).map((card) => card.id);
  const history = FAIXA_CARDS.map((card) => 'faixa:' + card.id);
  assert.equal(drawFaixaCard(history, used).id, FAIXA_CARDS.at(-1)!.id);
});
