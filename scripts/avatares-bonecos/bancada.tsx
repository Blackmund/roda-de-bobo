import React from 'react';
import { A, type AvatarDrawing, C, Eyes, M, Mouth, N, R, T, ThumbUp } from './kit';

/**
 * Bonecos inspirados na bancada do programa. Sao desenhos de humor no traco do jogo (sem foto): cada pessoa
 * se reconhece pela silhueta de cabelo, barba e oculos e por um gesto proprio.
 */

export const HEAD = 'M26 43 C26 25 36 17 50 17 C64 17 74 25 74 43 C74 52 75.5 57 73 64 C70 74 60 80 50 80 C40 80 30 74 27 64 C24.5 57 26 52 26 43 Z';
export const BEARD =
  'M25.6 50 C27.4 55 30 57.4 33.6 57.2 C38 56.6 40.6 58.4 43.6 58.8 C47.6 57 52.4 57 56.4 58.8 C59.4 58.4 62 56.6 66.4 57.2 C70 57.4 72.6 55 74.4 50 C75.8 57 75.4 61 73.6 66 C70.4 77 60 83.4 50 83.4 C40 83.4 29.6 77 26.4 66 C24.6 61 24.2 57 25.6 50 Z';

/** A camiseta do programa, como nos bonecos dos jogos: lisa, manga marcada e o logo no peito. */
export const Shirt: React.FC<{ fill: string; collar?: string; logoX?: number; children?: React.ReactNode }> = ({ fill, collar = C, logoX = 64, children }) => (
  <M a="shrug" o="50 100">
    <path d="M8 124 C9 90 20 85 38 81 C43 88 57 88 62 81 C80 85 91 90 92 124 Z" fill={fill} />
    <path d="M25 95 L27 124 M75 95 L73 124" fill="none" strokeWidth="2.8" />
    {children}
    <Logo x={logoX} y={87.4} />
    <path d="M42 72 V83 C45 88 55 88 58 83 V72 Z" fill={collar} />
  </M>
);

const Logo: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`} fill={N} stroke="none" textAnchor="middle" fontFamily="'Arial Black', Arial, sans-serif" fontWeight="900">
    <text y="2" fontSize="4">RODA</text>
    <text y="4.4" fontSize="2">DE</text>
    <text y="7.8" fontSize="4">BOBO</text>
  </g>
);

export const Ears = () => (
  <>
    {[1, -1].map((d) => (
      <g key={d} transform={d === 1 ? undefined : 'translate(100 0) scale(-1 1)'}>
        <path d="M27 43 C20 40 16.6 45 18 51 C19.4 57 23.6 60 28 57" fill={C} />
        <path d="M24.6 47.4 C21.6 47.4 21.6 52 24.4 53.4" fill="none" strokeWidth="2.2" />
      </g>
    ))}
  </>
);

export const Head = () => (
  <>
    <Ears />
    <path d={HEAD} fill={C} />
  </>
);

export const Nose = ({ y = 0 }) => (
  <path transform={`translate(0 ${y})`} d="M50.6 46 C50.4 50 45.4 52.6 47 56 C48.4 58.6 53.6 58.4 54 55" fill="none" strokeWidth="2.8" />
);

export const Brows: React.FC<{ y?: number; w?: number; tilt?: number }> = ({ y = 36, w = 4, tilt = 0 }) => (
  <>
    <M a="browL" o="40 37">
      <path d={`M34 ${y + 1.5 - tilt} C37 ${y - 2.5} 42 ${y - 2.5} 45.6 ${y + tilt}`} fill="none" strokeWidth={w} />
    </M>
    <M a="brow" o="60 37">
      <path d={`M54.4 ${y + tilt} C58 ${y - 2.5} 63 ${y - 2.5} 66 ${y + 1.5 - tilt}`} fill="none" strokeWidth={w} />
    </M>
  </>
);

/** Boca aberta com labio creme por cima da barba. */
export const BeardMouth: React.FC<{ k?: 'aberta' | 'dentes'; y?: number; s?: number }> = ({ k = 'dentes', y = 66, s = 0.86 }) => (
  <>
    {k === 'aberta' && (
      <path transform={`translate(50 ${y}) scale(${s})`} d="M-15 -6.4 C-7 -4 7 -4 15 -6.4 C15.4 8 8 14.6 0 14.6 C-8 14.6 -15.4 8 -15 -6.4 Z" fill={C} strokeWidth="1" />
    )}
    <Mouth y={y} s={s} k={k} />
  </>
);

const CazeRosto = () => (
      <M a="laugh" o="50 82">
        <g transform="translate(-4.5 0) scale(1.09 1)">
          <Head />
          {/* barba rala, so na linha do queixo */}
          <path d="M27 62 C31 74 40 79 50 79 C60 79 69 74 73 62 C73.4 73 64 84 50 84 C36 84 26.6 73 27 62 Z" fill={N} strokeWidth="2" />
          <path d="M25 42 C22 26 30 12 48 11 C60 9 72 14 75 27 C76.4 33 76 38 75 42 C72.6 38 72 34 70 30 C62 32 56 30 51 27 C45 31 36 31 31 30 C28 34 27.4 38 25 42 Z" fill={N} />
          <path d="M37 19 C42 15.6 48 15.4 53 17" fill="none" stroke={C} strokeWidth="2.2" />
        </g>
        <Brows y={34.6} w={3.4} />
        <Eyes y={46} gap={20} s={0.86} />
        <M a="glasses" o="50 46">
          <g fill="none" strokeWidth="3.2">
            <rect x="29.4" y="38.4" width="18.4" height="15" rx="4" />
            <rect x="52.2" y="38.4" width="18.4" height="15" rx="4" />
            <path d="M47.8 44 C49.4 42.4 50.8 42.4 52.2 44 M29.4 44 L22.6 42.6 M70.6 44 L77.4 42.6" />
          </g>
        </M>
        <Nose y={2} />
        <Mouth y={65.5} s={1.02} k="aberta" />
      </M>
);

const Caze: AvatarDrawing = {
  bg: R,
  art: (
    <>
      <Shirt fill={T} />
      <CazeRosto />
    </>
  )
};

const LuisinhoRosto = () => (
      <M a="tilt" o="50 82">
        <Head />
        <path d="M25.4 44 C21 28 28 13 45 11 C60 7 77 13 76 30 C75.8 36 75.4 40 74.4 44 C71.6 40 71 36 69.6 31 C60 31 50 28 43 21.6 C40 27 33 30 30.4 33 C28.4 37 27.4 40 25.4 44 Z" fill={N} />
        <path d="M47 16.4 C54 21 62 23.4 69 23.6" fill="none" stroke={C} strokeWidth="2.2" />
        <Brows y={37} w={5} />
        <Eyes y={47.6} />
        <Nose y={1} />
        {/* bigode e cavanhaque */}
        <path d="M37.6 63.6 C40 58.6 46 58 50 60 C54 58 60 58.6 62.4 63.6 C58 62.6 54 62.8 50 63 C46 62.8 42 62.6 37.6 63.6 Z" fill={N} strokeWidth="2" />
        <Mouth y={66.6} s={0.74} k="aberta" a="shout" />
        <path d="M43 76.4 C46 74.8 54 74.8 57 76.4 C56 81.6 53 83.4 50 83.4 C47 83.4 44 81.6 43 76.4 Z" fill={N} strokeWidth="2" />
      </M>
);

const Luisinho: AvatarDrawing = {
  bg: T,
  art: (
    <>
      <M a="pulse" o="26 68">
        <path d="M11 58 C7 64 7 72 11 78 M4 53 C-2 62 -2 74 4 83" fill="none" stroke={C} strokeWidth="3.4" />
      </M>
      <Shirt fill={R} />
      <LuisinhoRosto />
      <M a="wag" o="14 106">
        <g transform="translate(-6 7)">
        <path d="M27 76 L19 100" stroke={N} strokeWidth="8.6" fill="none" />
        <path d="M27 76 L19 100" stroke={A} strokeWidth="3.4" fill="none" />
        <circle cx="30.4" cy="70" r="8.6" fill={C} />
        <path d="M25 66 L36 73 M29 62.4 L37.6 67.8 M23 70.6 L31.6 76.4" strokeWidth="1.6" fill="none" />
        <path d="M13 87 C18 83 28 84 30 89 C31.6 94 28 99 21 100 C15 100 11 92 13 87 Z" fill={C} />
        <path d="M22 88.6 H29 M21.4 93.4 H28.4" strokeWidth="2" fill="none" />
        </g>
      </M>
    </>
  )
};

const Donan: AvatarDrawing = {
  bg: C,
  art: (
    <>
      <Shirt fill={T} />
      <M a="nod" o="50 82">
        <Head />
        <path d={BEARD} fill={N} strokeWidth="2" />
        {/* cabelo curto, com entradas */}
        <path d="M25.6 45 C22.6 28 30 14 50 13 C70 14 77.4 28 74.4 45 C71.4 42 71 37 70.6 32.4 C67.4 31 65.4 28.4 64 24.6 C55 27.6 45 27.6 36 24.6 C34.6 28.4 32.6 31 29.4 32.4 C29 37 28.6 42 25.6 45 Z" fill={N} />
        <path d="M40 18.4 C46 16.6 54 16.6 60 18.4" fill="none" stroke={C} strokeWidth="2.2" />
        <Brows y={36.6} w={4.2} />
        <Eyes y={47} winkRight />
        <Nose />
        <BeardMouth k="dentes" y={66.4} s={1.02} />
      </M>
      <M a="raise" o="84 100">
        <ThumbUp x={84} y={86} s={0.92} flip />
      </M>
    </>
  )
};

const IgorRosto = () => (
      <M a="tilt" o="50 82">
        <Head />
        <path d={BEARD} fill={N} strokeWidth="2" />
        <M a="jiggle" o="50 32">
          <path d="M25.6 44 C23.4 36 23.6 28 26.6 22 L23 17.6 L31 15.6 L30 8.6 L38 11 L40 3.4 L47 8.6 L52 2 L57 8 L64.6 4 L65.6 11.4 L73.6 11 L71.6 17.6 L77.6 20 L73.8 25 C76.4 31 76.4 38 74.4 44 C71.6 40 71.2 35 69.8 31 L63 27 L58 31 L51 26.6 L45 31 L38 27 L30.2 31 C28.8 35 28.4 40 25.6 44 Z" fill={N} />
          <path d="M37 21.6 L40.4 14.6 M48.6 19.6 L52.4 12.4 M60 20.4 L63 14.4" fill="none" stroke={C} strokeWidth="2.2" />
        </M>
        <Brows y={37} w={4.4} tilt={1} />
        <M a="look" o="50 47">
          <Eyes y={47.4} />
        </M>
        <Nose />
        <path d="M39.4 64.6 C44 61.4 57 61.4 60.6 63 C62 67 58 72 51 72 C44.6 72 40 69.4 39.4 64.6 Z" fill={C} strokeWidth="2" />
        <Mouth y={66.4} s={0.82} k="lado" a="smirk" />
      </M>
);

const Igor: AvatarDrawing = {
  bg: R,
  art: (
    <>
      <Shirt fill={T} />
      <IgorRosto />
    </>
  )
};

const CURLS: [number, number, number][] = [
  [27, 37, 7], [25, 28, 7.6], [30, 19, 8], [39, 13, 8.4], [50, 10.6, 8.6], [61, 13, 8.4], [70, 19, 8], [75, 28, 7.6], [73, 37, 7],
  [37, 23, 7.6], [46, 20.6, 8], [55, 20.6, 8], [64, 23.6, 7.6]
];
export const Curls: React.FC<{ grow?: number }> = ({ grow = 0 }) => (
  <M a="jiggle" o="50 34">
    <g fill={N}>{CURLS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r + grow} />)}</g>
    <g fill="none" stroke={C} strokeWidth="2">
      <path d="M27 27 C26 23 31 21.6 32.4 25 M38 15.4 C38 11 44 11 44.4 15 M53 13 C54 9 60 10 59.4 14.4 M66.6 21 C68 17 73.4 19 72 23 M46 23.4 C46.6 19.6 52 20 51.8 24" />
    </g>
  </M>
);

const Simoes: AvatarDrawing = {
  bg: T,
  art: (
    <>
      <Shirt fill={R} />
      <M a="laugh" o="50 82">
        <Head />
        <path d="M26 54 C28 60 31 61 34 61 C40 60 45 62 50 61.4 C55 62 60 60 66 61 C69 61 72 60 74 54 C75.4 62 73 70 68 75.4 C63 80.4 57 82 50 82 C43 82 37 80.4 32 75.4 C27 70 24.6 62 26 54 Z" fill={N} strokeWidth="2" />
        <Curls />
        <Brows y={38.6} w={4} />
        <Eyes y={48.4} s={0.94} />
        <Nose y={1.6} />
        <BeardMouth k="aberta" y={69} s={0.8} />
      </M>
    </>
  )
};

const Belt: AvatarDrawing = {
  bg: R,
  art: (
    <>
      <Shirt fill={T} logoX={69} />
      <M a="no" o="50 82">
        <Head />
        <path d="M25.4 52 C27 60 30 63 34 63 C39 61.4 45 63 50 62.4 C55 63 61 61.4 66 63 C70 63 73 60 74.6 52 C77 61 77 70 71 79 C65 88 57 91 50 91 C43 91 35 88 29 79 C23 70 23 61 25.4 52 Z" fill={N} strokeWidth="2" />
        <path d="M33 77 C34.6 81 37 83 40 84.4 M67 77 C65.4 81 63 83 60 84.4" fill="none" stroke={C} strokeWidth="2" />
        <g transform="translate(-2 -5.4) scale(1.04 0.98)">
          <Curls />
        </g>
        <Eyes y={48} gap={23} s={0.8} />
        <M a="glasses" o="50 48">
          <g fill="none" strokeWidth="3.8">
            <circle cx="38.5" cy="48" r="9.6" />
            <circle cx="61.5" cy="48" r="9.6" />
            <path d="M48 46.6 C49 44.8 51 44.8 52 46.6 M28.9 46 L24 44.6 M71.1 46 L76 44.6" />
          </g>
        </M>
        <path d="M50.4 51 C50 54.6 46.6 56 48 58.6 C49.6 60.6 53.4 60.2 53.6 57.4" fill="none" strokeWidth="2.6" />
        <path d="M38 69 C43 66 57 66 62 69 C60 77.4 40 77.4 38 69 Z" fill={C} strokeWidth="1" />
        <Mouth y={70.6} s={0.72} k="sorriso" />
      </M>
    </>
  )
};

const Chico: AvatarDrawing = {
  bg: C,
  art: (
    <>
      <Shirt fill={R} />
      <M a="nod" o="50 82">
        <Head />
        <path d="M25.6 45 C24.6 40 24.6 34 26 29 H74 C75.4 34 75.4 40 74.4 45 C71.6 42 71 38 70.4 34 H29.6 C29 38 28.4 42 25.6 45 Z" fill={N} />
        <Brows y={39.4} w={4.4} />
        <Eyes y={49} s={0.94} />
        <Nose y={2} />
        <Mouth y={69.6} s={0.84} k="dentes" />
        <M a="stache" o="50 62">
          <path d="M34.6 64.6 C37 58.4 44.6 56.6 50 60 C55.4 56.6 63 58.4 65.4 64.6 C60 66.6 54 66 50 64.4 C46 66 40 66.6 34.6 64.6 Z" fill={N} strokeWidth="2" />
        </M>
        <M a="hat" o="50 30">
          <path d="M24.4 31 C22 14 34 6.4 50 6.4 C66 6.4 78 14 75.6 31 C60 27.4 40 27.4 24.4 31 Z" fill={T} />
          <path d="M50 6.4 V28.4 M36.6 9.6 C33 15 32 22 32.6 29 M63.4 9.6 C67 15 68 22 67.4 29" fill="none" strokeWidth="2.2" />
          <path d="M55 27.6 C68 27 83 28 91 34 C92.4 36.6 90 38.4 87 37.6 C78 34.6 66 33.6 55 34.4 Z" fill={C} />
          <circle cx="50" cy="6.4" r="2.8" fill={C} strokeWidth="2.4" />
        </M>
      </M>
    </>
  )
};

const Bruninho: AvatarDrawing = {
  bg: T,
  art: (
    <>
      <Shirt fill={R} />
      <M a="laugh" o="50 82">
        <Head />
        <path d="M25.4 46 C27.4 55 31 57.4 35 57 C40 56 45 58.4 50 57.8 C55 58.4 60 56 65 57 C69 57.4 72.6 55 74.6 46 C78 58 77 68 71.6 76 C66 84.6 58 87.6 50 87.6 C42 87.6 34 84.6 28.4 76 C23 68 22 58 25.4 46 Z" fill={N} strokeWidth="2" />
        {/* cabelo bem baixo */}
        <path d="M29.6 33 C30.6 20 38 13.6 50 13.6 C62 13.6 69.4 20 70.4 33 C66 27.6 60 25.6 50 25.6 C40 25.6 34 27.6 29.6 33 Z" fill={N} />
        <Brows y={37} w={4.8} />
        <Eyes y={47.4} />
        <Nose />
        <BeardMouth k="dentes" y={67} s={1.06} />
      </M>
    </>
  )
};

const Stag: AvatarDrawing = {
  bg: C,
  art: (
    <>
      <Shirt fill={T} />
      <M a="tilt" o="50 82">
        <g transform="translate(3 -1) scale(0.94 1.02)">
          <Head />
          <path d="M26 52 C28 64 33 72 41 75 C44 71.6 56 71.6 59 75 C67 72 72 64 74 52 C75.6 62 74 70 68 76.4 C63 81.6 57 83.4 50 83.4 C43 83.4 37 81.6 32 76.4 C26 70 24.4 62 26 52 Z" fill={N} strokeWidth="2" />
          <path d="M26.4 40 C23.4 24 32 11.6 50 11 C68 11.6 76.6 24 73.6 40 C71.6 37 71 33 69.6 29 C66 24.6 58 23 50 23 C42 23 34 24.6 30.4 29 C29 33 28.4 37 26.4 40 Z" fill={N} />
          <path d="M37 62.4 C40 57.6 46 57.4 50 59.6 C54 57.4 60 57.6 63 62.4 C58 63.6 54 63 50 62.4 C46 63 42 63.6 37 62.4 Z" fill={N} strokeWidth="2" />
          <Brows y={38.6} w={4} />
          <Eyes y={48.4} s={0.92} />
          <Nose y={1} />
          <Mouth y={67} s={0.72} k="lado" a="smirk" />
        </g>
        {/* a venda do jogo da nota: fica na testa e cai nos olhos */}
        <M a="mask" o="50 27">
          <path d="M26 24 L20 26 M74 24 L80 26" strokeWidth="4" stroke={N} fill="none" />
          <path d="M27 21 C36 17.4 64 17.4 73 21 C76.6 26 75 34 69 35.6 C62 37.4 56 35.4 50 31.4 C44 35.4 38 37.4 31 35.6 C25 34 23.4 26 27 21 Z" fill={R} />
          <path d="M33 27.6 C35.6 30.4 40 30.4 42.6 27.6 M57.4 27.6 C60 30.4 64.4 30.4 67 27.6" stroke={C} strokeWidth="2.6" fill="none" />
        </M>
      </M>
    </>
  )
};

export const BANCADA: Record<string, AvatarDrawing> = {
  caze: Caze,
  luisinho: Luisinho,
  donan: Donan,
  igor: Igor,
  simoes: Simoes,
  belt: Belt,
  chico: Chico,
  bruninho: Bruninho,
  stag: Stag
};
