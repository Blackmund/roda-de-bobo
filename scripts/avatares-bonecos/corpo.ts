/**
 * Corpo inteiro dos bonecos, para a tela de vitoria: a cabeca e o tronco de cada boneco (o mesmo desenho da
 * galeria, sem o circulo) em cima de um corpo padrao do programa: braco, short e tenis.
 *
 * Cada arquivo traz as quatro poses e escolhe uma pelo fragmento da URL, sem JavaScript:
 *   corpo/boneco-x.svg           parado
 *   corpo/boneco-x.svg#palma     bate palma
 *   corpo/boneco-x.svg#vitoria   bracos para cima, balancando
 *   corpo/boneco-x.svg#ombro     da de ombros
 * `corpo/_corpo.svg` e so o corpo, para os avatares sem boneco (a tela poe o retrato redondo no lugar da cabeca).
 */
import { C, N, T } from './kit';

type Pt = [number, number];
type Pose = 'parado' | 'palma' | 'vitoria' | 'ombro';
const POSES: Record<Pose, { l: [Pt, Pt]; r: [Pt, Pt]; frente?: boolean }> = {
  parado: { l: [[16, 98], [9, 132]], r: [[84, 98], [91, 132]] },
  palma: { l: [[16, 98], [46, 100]], r: [[84, 98], [54, 98]], frente: true },
  vitoria: { l: [[17, 94], [2, 50]], r: [[83, 94], [98, 50]] },
  ombro: { l: [[16, 98], [4, 112]], r: [[84, 98], [96, 112]] }
};
const NOMES = Object.keys(POSES) as Pose[];

const tubo = ([a, b]: [Pt, Pt], w: number, cor: string) =>
  `<path d="M${a[0]} ${a[1]} L${b[0]} ${b[1]}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round"/>`;

/** Os dois bracos de uma pose. No contorno, so a silhueta creme mais grossa. */
function bracos(pose: Pose, contorno: boolean, manga: string): string {
  const p = POSES[pose];
  return (['l', 'r'] as const)
    .map((lado) => {
      const seg = p[lado];
      const [a, mao] = seg;
      const desenho = contorno
        ? tubo(seg, 19, C) + `<circle cx="${mao[0]}" cy="${mao[1]}" r="9" fill="${C}"/>`
        : tubo(seg, 13.8, N) +
          tubo(seg, 7.4, C) +
          tubo([a, [+(a[0] * 0.62 + mao[0] * 0.38).toFixed(1), +(a[1] * 0.62 + mao[1] * 0.38).toFixed(1)]], 7.4, manga) +
          `<circle cx="${mao[0]}" cy="${mao[1]}" r="5.8" fill="${C}" stroke="${N}" stroke-width="3.2"/>`;
      return pose === 'vitoria' ? `<g class="braco-${lado}" style="transform-origin:${a[0]}px ${a[1]}px">${desenho}</g>` : desenho;
    })
    .join('');
}

const pose = (nome: Pose, html: string) => `<g class="pz pz-${nome}">${html}</g>`;
const todosBracos = (contorno: boolean, frente: boolean) =>
  NOMES.filter((n) => !!POSES[n].frente === frente)
    .map((n) => pose(n, bracos(n, contorno, T)))
    .join('');

function pernas(contorno: boolean): string {
  const L: [Pt, Pt][] = [
    [[33, 146], [32, 182]],
    [[67, 146], [68, 182]]
  ];
  if (contorno)
    return (
      L.map((p) => tubo(p, 19, C)).join('') +
      `<path d="M15 181 C15 173 45 173 47 181 L49 194 H13 Z M85 181 C85 173 55 173 53 181 L51 194 H87 Z M15 116 H85 L87 154 H55 L50 143 L45 154 H13 Z" fill="${C}" stroke="${C}" stroke-width="9" stroke-linejoin="round"/>`
    );
  return (
    L.map((p) => tubo(p, 13.8, N) + tubo(p, 7.4, C)).join('') +
    `<path d="M18 182 C18 175.6 42 175.6 44 182 L46 192 H16 Z M82 182 C82 175.6 58 175.6 56 182 L54 192 H84 Z" fill="#e6194b" stroke="${N}" stroke-width="3.4" stroke-linejoin="round"/>` +
    `<path d="M17 188 H45 M55 188 H83" stroke="${C}" stroke-width="2.4"/>` +
    `<path d="M16 116 H84 L86 153 H55.4 L50 142 L44.6 153 H14 Z" fill="${N}" stroke="${N}" stroke-width="3.4" stroke-linejoin="round"/>` +
    `<path d="M22 128 V150 M78 128 V150" stroke="${T}" stroke-width="2.6"/>`
  );
}

/** Camiseta do programa, para quem nao tem tronco no desenho (bichos e objetos). */
const CAMISETA =
  `<path d="M8 124 C9 90 20 85 38 81 C43 88 57 88 62 81 C80 85 91 90 92 124 Z" fill="${T}"/>` +
  `<path d="M25 95 L27 124 M75 95 L73 124" fill="none" stroke-width="2.8"/>` +
  `<g transform="translate(64 87.4)" fill="${N}" stroke="none" text-anchor="middle" font-family="'Arial Black', Arial, sans-serif" font-weight="900"><text y="2" font-size="4">RODA</text><text y="4.4" font-size="2">DE</text><text y="7.8" font-size="4">BOBO</text></g>` +
  `<path d="M42 72 V83 C45 88 55 88 58 83 V72 Z" fill="${C}"/>`;

const POSE_CSS =
  `.pz{display:none}.pz-parado{display:inline}` +
  NOMES.filter((n) => n !== 'parado')
    .map((n) => `#${n}:target .pz-parado{display:none}#${n}:target .pz-${n}{display:inline}`)
    .join('') +
  `@media (prefers-reduced-motion:no-preference){.braco-l{animation:braco-l 1.1s ease-in-out infinite}.braco-r{animation:braco-r 1.1s ease-in-out infinite}}` +
  `@keyframes braco-l{50%{transform:rotate(-9deg)}}@keyframes braco-r{50%{transform:rotate(9deg)}}`;

const KIT = 'transform="translate(14 18) scale(1.72)"';
const abre = `<g ${KIT} stroke-linecap="round" stroke-linejoin="round">`;
const CONTORNO = `<g class="contorno">`;
const CONTORNO_CSS = `.contorno *{fill:${C};stroke:${C};stroke-width:8.6px}`;

function documento(nome: string, estilo: string, miolo: string): string {
  const nomeXml = nome.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 4 216 356">
<title>${nomeXml}</title>
<style>${estilo}
${POSE_CSS}
${CONTORNO_CSS}</style>
<g id="palma"><g id="ombro"><g id="vitoria">
${miolo}
</g></g></g>
</svg>
`;
}

/** Corpo inteiro a partir do SVG da galeria gerado por `gerar.tsx`. */
export function corpoDoBoneco(nome: string, galeria: string): string {
  const estilo = (galeria.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1];
  const [, contornoBruto, corBruto] = galeria.split('<g clip-path="url(#c)">');
  const corta = (x: string) => x.slice(0, x.indexOf('</g></g></g>') + '</g></g></g>'.length);
  const contorno = corta(contornoBruto);
  const cor = corta(corBruto);
  const temTronco = cor.includes('M8 124 C9 90');
  const camiseta = temTronco ? '' : CAMISETA;
  const miolo =
    `${abre}${CONTORNO}${pernas(true)}${todosBracos(true, false)}${todosBracos(true, true)}${camiseta}</g></g>\n` +
    `<g>${contorno.replace(/^<g /, '<g ')}\n` +
    `${abre}<g stroke="${N}" stroke-width="3.4">${pernas(false)}${todosBracos(false, false)}${camiseta}</g></g>\n` +
    `<g>${cor}\n` +
    `${abre}<g stroke="${N}" stroke-width="3.4">${todosBracos(false, true)}</g></g>`;
  return documento(nome, estilo, miolo);
}

/** So o corpo, com a gola: o retrato redondo do jogador fica no lugar da cabeca. */
export function corpoSemCabeca(): string {
  const miolo =
    `${abre}${CONTORNO}${pernas(true)}${todosBracos(true, false)}${todosBracos(true, true)}${CAMISETA}</g></g>\n` +
    `${abre}<g stroke="${N}" stroke-width="3.4">${pernas(false)}${todosBracos(false, false)}${CAMISETA}${todosBracos(false, true)}</g></g>`;
  return documento('Corpo', '', miolo);
}
