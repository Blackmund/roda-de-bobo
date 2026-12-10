import test from 'node:test';
import assert from 'node:assert/strict';
import { colocacao, contagem, pecas, relogio } from '../components/desembola/desembolaUi';
import { collectRoundExtras } from '../utils/matchExtras';
import type { GameRoom } from '../types/game';
import type { DesembolaPlayerResult } from '../types/desembola';

const w = (word: string, points: number, unique = false) => ({ word, path: [], points, unique });
const results: DesembolaPlayerResult[] = [
  { playerId: 'a', points: 5, stars: 1, survivedMs: 1000, words: [w('LATAS', 3), w('MAR', 2, true)] },
  { playerId: 'b', points: 5, stars: 1, survivedMs: 9000, words: [w('LATAS', 3), w('RIMA', 2)] },
  { playerId: 'c', points: 2, stars: 0, survivedMs: 4000, words: [w('RIMA', 2)] }
];

test('Desembola: a revelação mostra as palavras em comum antes das únicas e junta quem achou', () => {
  const ordem = contagem(results);
  assert.deepEqual(ordem.map((c) => c.word), ['RIMA', 'LATAS', 'MAR']);
  assert.deepEqual(ordem[0].by.map((b) => b.playerId), ['b', 'c']);
});

test('Desembola: empate divide o lugar e a Sobrevivência ordena pelo tempo', () => {
  assert.deepEqual(colocacao(results, 'festa').map((r) => r.place), [1, 1, 3]);
  assert.deepEqual(colocacao(results, 'sobrevivencia').map((r) => r.playerId), ['b', 'c', 'a']);
});

test('Desembola: QU é uma peça só, o relógio arredonda para cima e a vitória recebe os números da rodada', () => {
  assert.deepEqual(pecas('queijo'), ['QU', 'E', 'I', 'J', 'O']);
  assert.equal(relogio(60001), '1:01');
  assert.equal(relogio(-5), '0:00');
  const extras = collectRoundExtras({ activeGame: 'desembola', desembola: { results } } as unknown as GameRoom);
  assert.deepEqual(extras.filter((e) => e.owner === 'a'), [{ owner: 'a', key: 'palavras', value: 2 }, { owner: 'a', key: 'maiorPalavra', value: 5 }]);
});
