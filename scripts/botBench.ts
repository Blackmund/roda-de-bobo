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
const started = performance.now();
const rows = await runBotBench(n, games);
if (out) writeFileSync(out, JSON.stringify(rows, null, 1));

const fmt = (value: number | null) => value === null ? '—' : value.toFixed(2).replace('.', ',');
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
  const ok = f.média < m.média && m.média < d.média ? 'ok' : 'FALHA';
  console.log(`| ${game} | ${fmt(f.média)} | ${fmt(m.média)} | ${fmt(d.média)} | ${fmt(r.média)} | ${validity} | ${wait} | ${waitMax} | ${ok} |`);
}
console.log('\n| Jogo | Medida | Fácil | Médio | Difícil | Aleatório |\n| --- | --- | ---: | ---: | ---: | ---: |');
for (const [game, list] of byGame) {
  for (const key of Object.keys(list[0].extra || {})) {
    const cells = ['facil', 'medio', 'dificil', 'aleatorio'].map((policy) => list.find((row) => row.perfil === policy)?.extra[key]);
    console.log(`| ${game} | ${key} | ${cells.map((v) => v === undefined ? '—' : v.toFixed(3).replace('.', ',')).join(' | ')} |`);
  }
}
console.error(`${rows.length} linhas, ${n} amostras, ${Math.round(performance.now() - started)} ms`);
