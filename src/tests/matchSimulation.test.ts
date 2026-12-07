import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from './matchSimulation.ts';
import type { GameId } from '../types/game.ts';

/**
 * Partidas inteiras com IA em todas as vagas (2, 4 e 8 jogadores; 3 e 4 equipes) e o diretor decidindo ao acaso:
 * toda rodada termina, a partida chega ao fim e o placar das equipes e a soma dos pontos de cada rodada.
 */
const GAMES: GameId[] = ['mimica', 'mega-resenha', 'repetente', 'respostas-sem-perguntas', 'quem-sou-eu', 'onde-estou', 'pontinhos', 'estadios', 'adedanha', 'como-eu-pinto'];
const TABLES: Array<[number, 2 | 3 | 4]> = [[2, 2], [4, 2], [8, 2], [6, 3], [8, 4]];

test('simulação: Na Sua Faixa termina e dá a vez a todos os bots', async () => {
  for (const [n, teams] of TABLES) {
    const result = await simulate('na-sua-faixa', n, teams, 9);
    assert.deepEqual(result.problems, []);
    assert.equal(result.rounds, Math.ceil(9 / n) * n);
    const order = result.roles.slice(0, n);
    assert.equal(new Set(order).size, n);
    assert.deepEqual(result.roles.slice(0, result.rounds), Array.from({ length: result.rounds }, (_, i) => order[i % n]));
  }
});

for (const game of GAMES) {
  test(`simulacao: ${game} termina com placar consistente (2, 4, 6 e 8 jogadores com IA)`, async () => {
    for (const [n, teams] of TABLES) {
      const res = await simulate(game, n, teams, 3);
      assert.deepEqual(res.problems, [], `${game} com ${n} jogadores e ${teams} equipes`);
    }
  });
}
