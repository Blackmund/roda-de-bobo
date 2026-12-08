/**
 * Mede os bots por jogo e por nível com sementes fixas.
 *   npx tsx scripts/botBench.ts [amostras=48] [saida.json]
 * Imprime uma tabela Markdown e, se pedido, grava as linhas em JSON.
 */
import { writeFileSync } from 'node:fs';
import { runBotBench } from '../src/tests/botBench';

const n = Number(process.argv[2] || 48);
const out = process.argv[3];
const games = process.env.BOT_GAMES ? process.env.BOT_GAMES.split(',') : undefined;
const pvOpponent = process.env.PV_OPPONENT === 'aleatorio' ? 'aleatorio' : 'medio';
const started = performance.now();
const rows = await runBotBench(n, games, pvOpponent);
if (out) writeFileSync(out, JSON.stringify(rows, null, 1));

const fmt = (value?: number) => value === undefined ? '—' : value.toFixed(2).replace('.', ',');
const byGame = new Map<string, typeof rows>();
for (const row of rows) byGame.set(row.jogo, [...(byGame.get(row.jogo) || []), row]);
console.log('| Jogo | Fácil | Médio | Difícil | Aleatório | Válidas (F/M/D) | Espera média ms (F/M/D) | Espera máx ms (F/M/D) | Ordem |');
console.log('| --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |');
for (const [game, list] of byGame) {
  const get = (policy: string) => list.find((row) => row.perfil === policy)!;
  const [f, m, d, r] = ['facil', 'medio', 'dificil', 'aleatorio'].map(get);
  const validity = [f, m, d].map((row) => `${Math.round(100 * row.aceitas / Math.max(1, row.ações))}%`).join(' / ');
  const wait = [f, m, d].map((row) => row.esperaMédia ?? '—').join(' / ');
  const waitMax = [f, m, d].map((row) => row.esperaMáx ?? '—').join(' / ');
  const byTurns = game === 'perguntas-e-verdades' && pvOpponent === 'aleatorio';
  const ordered = byTurns
    ? d.extra.turnosAteDeclarar < m.extra.turnosAteDeclarar && m.extra.turnosAteDeclarar < f.extra.turnosAteDeclarar
    : f.média < m.média && m.média < d.média;
  const ok = ordered ? (byTurns ? 'ok (turnos)' : 'ok') : 'FALHA';
  console.log(`| ${game} | ${fmt(f.média)} | ${fmt(m.média)} | ${fmt(d.média)} | ${fmt(r?.média)} | ${validity} | ${wait} | ${waitMax} | ${ok} |`);
}
console.log('\n| Jogo | Medida | Fácil | Médio | Difícil | Aleatório |\n| --- | --- | ---: | ---: | ---: | ---: |');
for (const [game, list] of byGame) {
  for (const key of [...new Set(list.flatMap((row) => Object.keys(row.extra || {})))]) {
    const cells = ['facil', 'medio', 'dificil', 'aleatorio'].map((policy) => list.find((row) => row.perfil === policy)?.extra[key]);
    console.log(`| ${game} | ${key} | ${cells.map((v) => v === undefined ? '—' : v.toFixed(3).replace('.', ',')).join(' | ')} |`);
  }
}
console.error(`${rows.length} linhas, ${n} amostras, ${Math.round(performance.now() - started)} ms`);
