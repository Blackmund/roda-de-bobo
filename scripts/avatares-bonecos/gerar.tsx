/**
 * Gera a colecao "bonecos" da galeria: `public/avatars/boneco-*.svg` e as linhas dela em
 * `src/utils/avatarIllustrations.json`. As outras colecoes nao sao tocadas.
 *
 *   npx tsx scripts/avatares-bonecos/gerar.tsx
 *   python scripts/avatares-bonecos/estaticos.py   (depois, para os WebP parados)
 *
 * Tambem grava `public/avatars/corpo/`: o corpo inteiro de cada boneco, usado na tela de vitoria (ver corpo.ts).
 */
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BANCADA } from './bancada';
import { BICHOS } from './bichos';
import { CLASSICOS } from './classicos';
import { corpoDoBoneco, corpoSemCabeca } from './corpo';
import { COISAS } from './coisas';
import { JOGOS } from './jogos';
import { type AvatarDrawing, C, N } from './kit';
import { PERSONAGENS } from './personagens';
import { PROGRAMA } from './programa';

const AQUI = 'scripts/avatares-bonecos';
const SAIDA = 'public/avatars';
const SAIDA_CORPO = 'public/avatars/corpo';
const MANIFESTO = 'src/utils/avatarIllustrations.json';
const DESENHOS: Record<string, AvatarDrawing> = { ...CLASSICOS, ...COISAS, ...BICHOS, ...PROGRAMA, ...BANCADA, ...JOGOS };

const css = readFileSync(join(AQUI, 'gestos.css'), 'utf8');
const gestos = new Map([...css.matchAll(/@gesto (\w+): ([\w-]+) ([\d.]+)s ([^*]+?) \*\//g)].map((m) => [m[1], { quadros: m[2], dur: Number(m[3]), curva: m[4] }]));
const quadros = new Map(
  [...css.matchAll(/@keyframes ([\w-]+) \{(.*)\}\s*$/gm)].map((m) => [
    m[1],
    [...m[2].matchAll(/([\d.%,\s]+|to)\s*\{([^}]*)\}/g)].flatMap((q) => q[1].split(',').map((p) => ({ em: p.trim() === 'to' ? 1 : parseFloat(p) / 100, estilo: q[2].trim() })))
  ])
);

const semente = (id: string) => [...id].reduce((h, c) => (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0, 5381);
const n = (v: number) => String(Math.round(v * 100) / 100);

/** Repete o gesto por ~2 s e deixa o boneco descansar ate o fim do ciclo. */
function cicloComPausa(nome: string, ciclo: number): string {
  const g = gestos.get(nome);
  const passos = g && quadros.get(g.quadros);
  if (!g || !passos) throw new Error(`gesto sem animacao: ${nome}`);
  const opaco = passos.some((p) => p.estilo.includes('opacity'));
  const repouso = `transform:none${opaco ? ';opacity:1' : ''}`;
  const vezes = Math.max(1, Math.round(2.2 / g.dur));
  const inicio = 0.3;
  const linhas = [`0%{${repouso}}`];
  const ordenados = [...passos].sort((a, b) => a.em - b.em);
  if (ordenados[0].em > 0) ordenados.unshift({ em: 0, estilo: repouso });
  if (ordenados[ordenados.length - 1].em < 1) ordenados.push({ em: 1, estilo: repouso });
  for (let i = 0; i < vezes; i++) {
    for (const p of ordenados) {
      if (p.em === 0 && i > 0) continue;
      linhas.push(`${n(((inicio + (i + p.em) * g.dur) / ciclo) * 100)}%{${p.estilo.replace(/;\s*$/, '').replace(/: /g, ':').replace(/; /g, ';')}}`);
    }
  }
  // giro completo termina em 360 graus, que e o proprio repouso: nao volta para tras
  const gira = nome === 'spin';
  const volta = ((inicio * 2 + vezes * g.dur) / ciclo) * 100;
  linhas.push(gira ? '100%{transform:rotate(360deg)}' : `${n(volta)}%,100%{${repouso}}`);
  return `@keyframes ${nome}{${linhas.join('')}}`;
}

/** Copia so do contorno, em creme e mais grossa: vira a borda de figurinha que separa o boneco do fundo escuro. */
function contorno(html: string): string {
  return html
    .replace(/ fill="(?!none)[^"]*"/g, '')
    .replace(/ stroke="(?!none)[^"]*"/g, '')
    .replace(/ stroke-width="([\d.]+)"/g, (_, w) => ` stroke-width="${n(Number(w) + 5)}"`);
}

function svg(id: string, nome: string, d: AvatarDrawing): string {
  const desenha = (no: React.ReactNode) =>
    renderToStaticMarkup(<>{no}</>)
      .replace(/class="av-m-(\w+)" style="transform-origin:([^"]+)"/g, 'class="$1" style="transform-origin:$2"')
      .replace(/></g, '>\n<');
  const arte = desenha(d.art);
  const fundo = d.fundo ? desenha(d.fundo) : '';
  const s = semente(id);
  const ciclo = 5.6 + (s % 21) / 10;
  const atraso = `-${n((s % 37) / 10)}s`;
  const usados = [...new Set([...(fundo + arte).matchAll(/class="(\w+)"/g)].map((m) => m[1]))];
  const regras = usados.map((g) => (g === 'blink' ? `.blink{animation:blink 4.6s linear ${atraso} infinite}` : `.${g}{animation:${g} ${n(ciclo)}s ${gestos.get(g)?.curva} ${atraso} infinite}`));
  const pisca = '@keyframes blink{0%,93%,100%{transform:none}96.5%{transform:scaleY(.08)}}';
  const camada = 'class="corpo" transform-origin="50 100" stroke-linecap="round" stroke-linejoin="round"';
  const nomeXml = nome.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" id="still" viewBox="0 0 200 200">
<title>${nomeXml}</title>
<style>@media (prefers-reduced-motion:no-preference){
.corpo{animation:corpo 3.8s ease-in-out ${atraso} infinite}
${regras.join('\n')}
}
#still:target *{animation:none}
@keyframes corpo{50%{transform:translateY(.8px) scale(1.012,.986)}}
${usados.map((g) => (g === 'blink' ? pisca : cicloComPausa(g, ciclo))).join('\n')}
</style>
<clipPath id="c"><path d="M0 0H200V106H186A86 86 0 0 1 14 106H0Z"/></clipPath>
<circle cx="100" cy="106" r="92" fill="${C}"/>
<g clip-path="url(#c)"><g transform="translate(14 18) scale(1.72)"><g ${camada} fill="${C}" stroke="${C}" stroke-width="8.4">
${contorno(arte)}
</g></g></g>
<circle cx="100" cy="106" r="86" fill="${d.bg}" stroke="${N}" stroke-width="5"/>${fundo && `
<clipPath id="f"><circle cx="100" cy="106" r="83.5"/></clipPath>
<g clip-path="url(#f)"><g transform="translate(14 18) scale(1.72)" stroke-linecap="round" stroke-linejoin="round" stroke="${N}" stroke-width="3.4">
${fundo}
</g></g>`}
<g clip-path="url(#c)"><g transform="translate(14 18) scale(1.72)"><g ${camada} stroke="${N}" stroke-width="3.4">
${arte}
</g></g></g>
<path d="M186 106A86 86 0 0 1 14 106" fill="none" stroke="${N}" stroke-width="5"/>
</svg>
`;
}

mkdirSync(SAIDA, { recursive: true });
mkdirSync(SAIDA_CORPO, { recursive: true });
for (const f of readdirSync(SAIDA)) if (/^boneco-.*\.svg$/.test(f)) unlinkSync(join(SAIDA, f));
for (const f of readdirSync(SAIDA_CORPO)) if (/\.svg$/.test(f)) unlinkSync(join(SAIDA_CORPO, f));
writeFileSync(join(SAIDA_CORPO, '_corpo.svg'), corpoSemCabeca());
const linhas: { id: string; name: string; category: string }[] = [];
let maior = 0;
let total = 0;
for (const [category, itens] of Object.entries(PERSONAGENS)) {
  for (const [chave, name] of Object.entries(itens)) {
    const desenho = DESENHOS[chave];
    if (!desenho) throw new Error(`sem desenho: ${chave}`);
    const id = `boneco-${chave}`;
    const texto = svg(id, name, desenho);
    maior = Math.max(maior, texto.length);
    total += texto.length;
    writeFileSync(join(SAIDA, `${id}.svg`), texto);
    writeFileSync(join(SAIDA_CORPO, `${id}.svg`), corpoDoBoneco(name, texto));
    linhas.push({ id, name, category });
  }
}
const sobra = Object.keys(DESENHOS).filter((k) => !linhas.some((l) => l.id === `boneco-${k}`));
if (sobra.length) throw new Error(`desenho sem nome em personagens.ts: ${sobra.join(', ')}`);

const atual = JSON.parse(readFileSync(MANIFESTO, 'utf8')) as typeof linhas;
const tudo = [...atual.filter((l) => !l.id.startsWith('boneco-')), ...linhas];
writeFileSync(MANIFESTO, `[\n${tudo.map((l) => `  {"id": ${JSON.stringify(l.id)}, "name": ${JSON.stringify(l.name)}, "category": ${JSON.stringify(l.category)}}`).join(',\n')}\n]\n`);
console.log(`${linhas.length} bonecos, ${Math.round(total / 1024)} KB, maior ${Math.round(maior / 1024)} KB`);
