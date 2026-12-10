import test from 'node:test';
import assert from 'node:assert/strict';
import { colocacao, contagem, fioRestante, isLastRound, metaTexto, pecas, relogio } from '../components/desembola/desembolaUi';
import { buildVictoryModel } from '../app/victory/victoryModel';
import { collectRoundExtras } from '../utils/matchExtras';
import type { GameRoom } from '../types/game';
import { desembolaGoals, normalizeDesembolaConfig, type DesembolaPlayerResult, type DesembolaState } from '../types/desembola';

const w = (word: string, points: number, unique = false) => ({ word, path: [], points, unique });
const results: DesembolaPlayerResult[] = [
  { playerId: 'a', points: 5, stars: 1, survivedMs: 1000, goals: [], words: [w('LATAS', 3), w('MAR', 2, true)] },
  { playerId: 'b', points: 5, stars: 1, survivedMs: 9000, goals: [], words: [w('LATAS', 3), w('RIMA', 2)] },
  { playerId: 'c', points: 2, stars: 0, survivedMs: 4000, goals: [], words: [w('RIMA', 2)] }
];

test('Desembola: a revelação mostra as palavras em comum antes das únicas e junta quem achou', () => {
  const ordem = contagem(results);
  assert.deepEqual(ordem.map((c) => c.word), ['RIMA', 'LATAS', 'MAR']);
  assert.deepEqual(ordem[0].by.map((b) => b.playerId), ['b', 'c']);
});

test('Desembola: empate divide o lugar e a Sobrevivência ordena pelo tempo', () => {
  assert.deepEqual(colocacao(results, 'festa').map((r) => r.place), [1, 1, 3]);
  // Na Sobrevivência os pontos são os segundos, e o mesmo segundo desempata por palavras.
  const vivos = results.map((r, i) => ({ ...r, points: [9, 9, 4][i], survivedMs: [9100, 9300, 4000][i], words: r.words.slice(i === 0 ? 0 : 1) }));
  assert.deepEqual(colocacao(vivos, 'sobrevivencia').map((r) => [r.playerId, r.place]), [['a', 1], ['b', 2], ['c', 3]]);
});

test('Desembola: fio da Sobrevivência, metas e última rodada seguem o motor', () => {
  assert.ok(Math.abs(fioRestante(1000, 1000 + 47704, 1000) - 1) < 0.001);
  assert.equal(fioRestante(60000, 48704, 1000), 0);
  assert.deepEqual(desembolaGoals([4, 4, 6, 7, 3], 3).map((g) => g.current), [2, 2, 5]);
  assert.equal(metaTexto(desembolaGoals([], 3)[0]), '5 palavras de 4 letras');
  const rodada = { round: 3, config: normalizeDesembolaConfig({ rounds: 3 }) } as DesembolaState;
  assert.equal(isLastRound(rodada), true);
  assert.equal(isLastRound({ ...rodada, nextConfig: normalizeDesembolaConfig({ rounds: 5 }) }), false);
  assert.equal(isLastRound({ ...rodada, config: normalizeDesembolaConfig({ rounds: 0 }) }), false);
});

test('Desembola: QU é uma peça só, o relógio arredonda para cima e a vitória recebe os números da rodada', () => {
  assert.deepEqual(pecas('queijo'), ['QU', 'E', 'I', 'J', 'O']);
  assert.equal(relogio(60001), '1:01');
  assert.equal(relogio(-5), '0:00');
  const extras = collectRoundExtras({ activeGame: 'desembola', desembola: { phase: 'reveal', results } } as unknown as GameRoom);
  assert.deepEqual(extras.filter((e) => e.owner === 'a'), [{ owner: 'a', key: 'palavrasEncontradas', value: 2 }, { owner: 'a', key: 'maiorPalavra', value: 5 }]);
});

test('Desembola: no fim, as estrelas vêm antes dos pontos, e a Sobrevivência conta segundos', () => {
  const players = ['a', 'b', 'c'].map((id, i) => ({ id, name: id, score: [10, 30, 5][i], roundsPlayed: 3, roundsWon: 1 }));
  const room = (mode: 'festa' | 'sobrevivencia', round: number) => ({
    activeGame: 'desembola', players, teams: {}, roundLog: [], sessionStats: { history: [{ gameId: 'desembola', winnerPlayerIds: ['a'] }] },
    desembola: { round, config: normalizeDesembolaConfig({ mode }), totals: { a: { stars: 2, points: 10 }, b: { stars: 1, points: 30 }, c: { stars: 0, points: 5 } } }
  }) as unknown as GameRoom;
  const festa = buildVictoryModel(room('festa', 3));
  assert.deepEqual(festa.ranking.map((e) => [e.id, e.note]), [['a', '★ 2'], ['b', '★ 1'], ['c', '★ 0']]);
  assert.equal(festa.line, '2 estrelas');
  assert.equal(festa.medals.find((m) => m.id === 'quase-la')?.detail, 'ficou a 1 estrela');
  assert.equal(festa.unit, 'pts');
  assert.equal(buildVictoryModel(room('sobrevivencia', 1)).unit, 's');
});
