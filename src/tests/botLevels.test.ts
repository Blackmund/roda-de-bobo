import assert from 'node:assert/strict';
import test from 'node:test';
import { runBotBench, type BenchRow } from './botBench';

/**
 * Os níveis precisam fazer diferença: Fácil < Médio < Difícil nos jogos em que a IA foi ajustada, medidos com
 * sementes fixas pelo mesmo banco de `scripts/botBench.ts` (o bot medido contra uma IA Média de referência; nos
 * jogos de dupla, a dupla inteira do nível).
 */
const GAMES = ['na-sua-faixa', 'limite', 'duvido', 'quem-sou-eu', 'onde-estou', 'mega-resenha', 'mimica', 'como-eu-pinto', 'estadios', 'adedanha'];
let rows: BenchRow[] = [];
const row = (game: string, policy: string) => rows.find((r) => r.jogo === game && r.perfil === policy)!;

test.before(async () => {
  rows = await runBotBench(Number(process.env.BOT_LEVEL_MATCHES || 32), GAMES);
});

for (const game of GAMES) {
  test(`níveis em ${game}: Fácil < Médio < Difícil e todas as jogadas aceitas`, () => {
    const [f, m, d] = ['facil', 'medio', 'dificil'].map((p) => row(game, p));
    assert.ok(f.média < m.média && m.média < d.média, `${game}: ${f.média} / ${m.média} / ${d.média}`);
    for (const r of [f, m, d]) assert.equal(r.aceitas, r.ações, `${game}/${r.perfil}: jogada recusada`);
  });
}

test('Na Sua Faixa: o Difícil fica bem acima do acaso e o Médio entre os dois', () => {
  const random = row('na-sua-faixa', 'aleatorio').média;
  const medio = row('na-sua-faixa', 'medio').média;
  const dificil = row('na-sua-faixa', 'dificil').média;
  assert.ok(dificil >= random * 1.8, `Difícil ${dificil} contra acaso ${random}`);
  assert.ok(random < medio && medio < dificil, `acaso ${random} < Médio ${medio} < Difícil ${dificil}`);
});

test('Limite: a precisão cresce com o nível e o Difícil quase nunca estoura', () => {
  const [f, m, d] = ['facil', 'medio', 'dificil'].map((p) => row('limite', p).extra);
  assert.ok(f.erroRelativo > m.erroRelativo && m.erroRelativo > d.erroRelativo);
  assert.ok(d.erroRelativo < 0.03, `erro do Difícil ${d.erroRelativo}`);
  assert.ok(d.estouro <= 0.05 && m.estouro <= 0.1);
});

test('Quem Sou Eu: o Difícil precisa de menos perguntas e não chuta às cegas', () => {
  const [f, m, d] = ['facil', 'medio', 'dificil'].map((p) => row('quem-sou-eu', p).extra);
  assert.ok(f.perguntas > m.perguntas && m.perguntas > d.perguntas);
  assert.ok(f.chutesErrados > m.chutesErrados && d.chutesErrados === 0);
});

test('Adedanha: a folha sai em até ~4 s, mais rápida quanto maior o nível', () => {
  const [f, m, d] = ['facil', 'medio', 'dificil'].map((p) => row('adedanha', p));
  for (const r of [f, m, d]) assert.ok((r.esperaMáx ?? 0) <= 4200, `${r.perfil}: ${r.esperaMáx} ms`);
  assert.ok(f.esperaMédia! > m.esperaMédia! && m.esperaMédia! > d.esperaMédia!);
});
