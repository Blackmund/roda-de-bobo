import React from 'react';

/**
 * Pecas comuns dos avatares "bonecos": traco grosso navy, olho "pie-cut" e boca com lingua crimson, como nos
 * bonecos do jogo (`public/assets/cazetv`). Prancha 100x100, so com a paleta do programa.
 *
 * Movimento: cada peca que se mexe e um <M a="gesto" o="x y">, com `o` no ponto de giro. `gerar.tsx` transforma
 * o gesto (gestos.css) em um ciclo com pausa e grava tudo em um SVG independente.
 */
export interface AvatarDrawing {
  bg: string;
  /** Cenario preso dentro do circulo, atras do boneco. */
  fundo?: React.ReactNode;
  art: React.ReactNode;
}

export const N = '#0a0b1e';
export const C = '#f5f2eb';
export const T = '#17b8b8';
export const R = '#e6194b';
export const A = '#ffc93c';

export const M: React.FC<{ a: string; o?: string; children: React.ReactNode }> = ({ a, o = '50 50', children }) => {
  const [x, y] = o.split(' ');
  return (
    <g className={`av-m-${a}`} style={{ transformOrigin: `${x}px ${y}px` }}>
      {children}
    </g>
  );
};

/** Olho pie-cut direto na pele (`skin` e a cor do corte). */
const PieEye: React.FC<{ x: number; y: number; s: number; skin: string }> = ({ x, y, s, skin }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke="none">
    <ellipse rx="4.6" ry="7.4" fill={N} />
    <path d="M0 0.4 L7 -5.2 L7 2.2 Z" fill={skin} />
  </g>
);

/** Olho com globo creme, para pecas coloridas. */
const BallEye: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse rx="7.4" ry="9.4" fill={C} stroke={N} strokeWidth="3" />
    <g className="av-m-look" stroke="none">
      <ellipse cx="0.6" cy="1.2" rx="3.7" ry="5.6" fill={N} />
      <path d="M0.8 1 L6 -3.4 L6 2.2 Z" fill={C} />
    </g>
  </g>
);

export const Eyes: React.FC<{ x?: number; y?: number; gap?: number; s?: number; ball?: boolean; skin?: string; winkRight?: boolean }> = ({
  x = 50,
  y = 47,
  gap = 18,
  s = 1,
  ball = false,
  skin = C,
  winkRight = false
}) => {
  const eye = (ex: number) => (ball ? <BallEye x={ex} y={y} s={s} /> : <PieEye x={ex} y={y} s={s} skin={skin} />);
  return (
    <>
      <M a="blink" o={`${x} ${y}`}>{eye(x - gap / 2)}</M>
      <M a={winkRight ? 'wink' : 'blink'} o={`${x} ${y}`}>{eye(x + gap / 2)}</M>
    </>
  );
};

export type MouthKind = 'sorriso' | 'aberta' | 'dentes' | 'lado' | 'serio' | 'o' | 'susto';

export const Mouth: React.FC<{ x?: number; y?: number; s?: number; k?: MouthKind; a?: string }> = ({ x = 50, y = 64, s = 1, k = 'aberta', a = 'talk' }) => {
  let art: React.ReactNode;
  switch (k) {
    case 'aberta':
      art = (
        <>
          <path d="M-11 -3 C-6 -1 6 -1 11 -3 C11 6 6 10.5 0 10.5 C-6 10.5 -11 6 -11 -3 Z" fill={N} strokeWidth="2.6" />
          <path d="M-6 6.4 C-3 3 3 3 6 6.4 C3 9.4 -3 9.4 -6 6.4 Z" fill={R} stroke="none" />
        </>
      );
      break;
    case 'dentes':
      art = (
        <>
          <path d="M-13 -3.5 C-6 -0.5 6 -0.5 13 -3.5 C12.5 6 6 9.5 0 9.5 C-6 9.5 -12.5 6 -13 -3.5 Z" fill="#fff" strokeWidth="2.8" />
          <path d="M-11 2.6 C-5 4.6 5 4.6 11 2.6 M-5 -1 V8 M5 -1 V8 M0 -0.8 V9" fill="none" strokeWidth="1.3" />
        </>
      );
      break;
    case 'sorriso':
      art = <path d="M-9 -1 C-5 5 5 5 9 -1 M-11 -2.5 L-7.6 0.2 M11 -2.5 L7.6 0.2" fill="none" strokeWidth="3" />;
      break;
    case 'lado':
      art = <path d="M-8 2 C-2 4 5 2 9 -3 M10.4 -5 C12 -3.4 11.6 -1.6 10 -0.4" fill="none" strokeWidth="3" />;
      break;
    case 'serio':
      art = <path d="M-8 1.5 C-3 -1.5 3 -1.5 8 1.5" fill="none" strokeWidth="3" />;
      break;
    case 'o':
      art = <ellipse rx="4.6" ry="5.6" fill={N} />;
      break;
    case 'susto':
      art = (
        <>
          <path d="M-9 7 C-10 -2 -5 -6 0 -6 C5 -6 10 -2 9 7 C4 4.6 -4 4.6 -9 7 Z" fill={N} strokeWidth="2.6" />
          <path d="M-4.6 4.4 C-2 0.8 2 0.8 4.6 4.4 C2 3.6 -2 3.6 -4.6 4.4 Z" fill={R} stroke="none" />
        </>
      );
  }
  return (
    <M a={a} o={`${x} ${y - 2}`}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>{art}</g>
    </M>
  );
};

/** Luva de rubber hose em punho com polegar para cima. */
export const ThumbUp: React.FC<{ x: number; y: number; s?: number; flip?: boolean }> = ({ x, y, s = 1, flip }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} strokeWidth="3">
    <path d="M-5 -2 C-5 -8 -1 -10 -1 -15 C-1 -19 5 -19 5 -14 C5 -10 4 -8 4 -5 L10 -5 C14 -5 14 1 11 1 C14 2 13 7 10 7 C12 9 10 12 7 12 L-4 12 C-8 12 -9 9 -9 5 C-9 1 -8 -2 -5 -2 Z" fill={C} />
    <path d="M4 1 H10 M4 6.4 H9" fill="none" strokeWidth="2" />
  </g>
);

export const Star: React.FC<{ x: number; y: number; r?: number; fill: string }> = ({ x, y, r = 6, fill }) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * q).toFixed(1)},${(y + Math.sin(a) * q).toFixed(1)}`;
  }).join(' ');
  return <polygon points={pts} fill={fill} stroke={N} strokeWidth="1.8" />;
};
