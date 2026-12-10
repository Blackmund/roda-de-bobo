import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, withSeed } from './matchSimulation.ts';
import { simulateDesembola } from './desembolaSimulation.ts';
import { GAME_LIMITS } from '../config/gameLimits.ts';
import type { GameId } from '../types/game.ts';

/**
 * Toda partida termina: os 18 jogos (mais o Onde Estou, que usa o motor do Quem Sou Eu), com IA em todas as vagas
 * e o diretor decidindo ao acaso, chegam ao fim em no maximo MAX_STEPS passos do diretor, com varias sementes.
 * A semente fixa o Math.random (IAs e diretor); o que usa crypto ou relogio (ids, embaralhamento do Barenpark)
 * continua variando, entao cada execucao ainda cobre partidas um pouco diferentes.
 */
const MAX_STEPS = 8000;
const SEEDS = [11, 22, 33];
const TABLES: Array<[number, 2 | 3 | 4]> = [[2, 2], [5, 2], [8, 4]];
const GAMES = Object.keys(GAME_LIMITS) as GameId[];

test('a lista de jogos cobre os 18 jogos do catalogo', () => {
  assert.ok(GAMES.length >= 18, `so ${GAMES.length} jogos em GAME_LIMITS`);
});

for (const game of GAMES) {
  test(`toda partida de ${game} termina em ate ${MAX_STEPS} passos (sementes ${SEEDS.join(', ')})`, async () => {
    for (const seed of SEEDS) {
      for (const [n, teams] of TABLES) {
        if (game === 'desembola') {
          const res = simulateDesembola('festa', n, seed);
          assert.equal(res.room.screen, 'game-over');
          assert.equal(res.room.sessionStats.history.at(-1)?.roundsPlayed, 3);
          continue;
        }
        const res = await withSeed(seed, () => simulate(game, n, teams, 3));
        const where = `${game}, semente ${seed}, ${n} jogadores, ${teams} equipes`;
        assert.deepEqual(res.problems, [], where);
        assert.ok(res.steps <= MAX_STEPS, `${where}: ${res.steps} passos`);
      }
    }
  });
}
