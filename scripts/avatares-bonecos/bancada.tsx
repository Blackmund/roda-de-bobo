import React from 'react';
import { A, type AvatarDrawing, C, Eyes, M, Mouth, N, R, T, ThumbUp } from './kit';

/**
 * Bonecos inspirados na bancada do programa. Sao desenhos de humor no traco do jogo (sem foto): cada pessoa
 * se reconhece pela silhueta de cabelo, barba e oculos e por um gesto proprio. As feicoes seguem as caricaturas
 * da colecao original (feitas a partir de fotos): bone do Igor, fone do Luisinho, platinado do Chico, cartao do Beltrao.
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
        <g transform="translate(-5.5 0) scale(1.11 1)">
          <Head />
          {/* barba cheia nas bochechas e no queixo, como nas fotos */}
          <path d={BEARD} fill={N} strokeWidth="2" />
          <path d="M33 74 C36 79 41 81.6 45 82.6 M67 74 C64 79 59 81.6 55 82.6" fill="none" stroke={C} strokeWidth="1.8" />
          {/* cabelo ondulado com volume em cima */}
          <path d="M24.6 44 C20.6 30 24 15 36 10 C42 5 52 5 58 8.4 C67 7.6 76.6 14 77.4 26 C78 33 77 39 75.4 44 C73 39 72 34 70 30 C63 31.4 57 28.4 53 23 C48 29 38 31.4 30.6 30 C28 34 26.4 39 24.6 44 Z" fill={N} />
          <path d="M33 18 C36 13 42 11.6 46 13.4 M53 12 C58 10.4 64 12 67 16" fill="none" stroke={C} strokeWidth="2.2" />
        </g>
        <Brows y={33.8} w={3.6} />
        <Eyes y={45} gap={20.6} s={0.8} />
        <M a="glasses" o="50 45">
          <g fill="none" strokeWidth="3">
            <rect x="27.6" y="37.6" width="20" height="13.6" rx="3" />
            <rect x="52.4" y="37.6" width="20" height="13.6" rx="3" />
            <path d="M47.6 42.6 C49.2 41 50.8 41 52.4 42.6 M27.6 42.6 L21 41.2 M72.4 42.6 L79 41.2" />
          </g>
        </M>
        <Nose y={1.6} />
        <BeardMouth k="aberta" y={66.6} s={1} />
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
        {/* barba rala por baixo do bigode */}
        <path d="M27 60 C31 73 40 80 50 80 C60 80 69 73 73 60 C73.6 72 64 84 50 84 C36 84 26.4 72 27 60 Z" fill={N} strokeWidth="2" />
        <path d="M25.4 44 C21 28 28 13 45 11 C60 7 77 13 76 30 C75.8 36 75.4 40 74.4 44 C71.6 40 71 36 69.6 31 C60 31 50 28 43 21.6 C40 27 33 30 30.4 33 C28.4 37 27.4 40 25.4 44 Z" fill={N} />
        <path d="M47 16.4 C54 21 62 23.4 69 23.6" fill="none" stroke={C} strokeWidth="2.2" />
        {/* o fone de narrador */}
        <path d="M20.6 50 C16.6 22 31 5.6 50 5.6 C69 5.6 83.4 22 79.4 50" fill="none" stroke={N} strokeWidth="8.4" />
        <path d="M20.6 50 C16.6 22 31 5.6 50 5.6 C69 5.6 83.4 22 79.4 50" fill="none" stroke={T} strokeWidth="3.4" />
        <rect x="12.4" y="40" width="13" height="21" rx="5" fill={T} />
        <rect x="74.6" y="40" width="13" height="21" rx="5" fill={T} />
        <path d="M16 45 V56 M84 45 V56" fill="none" stroke={C} strokeWidth="2" />
        <Brows y={37} w={5} />
        <Eyes y={47.6} />
        <Nose y={1} />
        <path d="M36.6 63.4 C39.4 57.8 46 57.2 50 59.6 C54 57.2 60.6 57.8 63.4 63.4 C58 62.4 54 62.6 50 62.8 C46 62.6 42 62.4 36.6 63.4 Z" fill={N} strokeWidth="2" />
        <path d="M39 66 C43 64.4 57 64.4 61 66 C60 74 56 77.6 50 77.6 C44 77.6 40 74 39 66 Z" fill={C} strokeWidth="1" />
        <Mouth y={66.6} s={0.74} k="aberta" a="shout" />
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
        <Brows y={36.4} w={4.6} tilt={-2.2} />
        <Eyes y={47.4} s={0.9} winkRight />
        <Nose />
        <BeardMouth k="dentes" y={66.4} s={1.06} />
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
        {/* costeleta saindo do boné */}
        <path d="M26 46 C25 40 25.6 35 27 31 L31 31 C30 36 29.4 41 28.6 46 Z M74 46 C75 40 74.4 35 73 31 L69 31 C70 36 70.6 41 71.4 46 Z" fill={N} />
        <M a="hat" o="50 26">
          <path d="M24.6 33.6 C23 17 34.6 8.4 50 8.4 C65.4 8.4 77 17 75.4 33.6 C62 29.6 38 29.6 24.6 33.6 Z" fill={R} />
          <path d="M24.6 33.6 C38 29.6 62 29.6 75.4 33.6 L75.6 38.4 C62 34.4 38 34.4 24.4 38.4 Z" fill={C} />
          <path d="M50 8.4 V30.6 M37 11.6 C34 17 33.4 24 34 30.6" fill="none" strokeWidth="2.2" />
          {/* aba virada para o lado */}
          <path d="M29 22 C21 16.6 10 16 4.6 21.6 C3.4 24.6 5.6 27 9 26.4 C15 25.2 21.4 26 27 29 Z" fill={R} />
          <circle cx="50" cy="8.4" r="2.6" fill={C} strokeWidth="2.2" />
        </M>
        <Brows y={38.6} w={4.4} tilt={1} />
        <M a="look" o="50 48">
          <Eyes y={48.6} s={0.92} />
        </M>
        <Nose y={1} />
        <path d="M39.4 64.6 C44 61.4 57 61.4 60.6 63 C62 67 58 72 51 72 C44.6 72 40 69.4 39.4 64.6 Z" fill={C} strokeWidth="2" />
        <Mouth y={66.4} s={0.82} k="lado" a="smirk" />
        <ellipse cx="80.4" cy="50" rx="2.8" ry="3.4" fill={C} strokeWidth="2" />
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
      <M a="raise" o="82 104">
        <g transform="translate(80 78) rotate(12)">
          <rect x="-8" y="-13" width="16" height="22" rx="2" fill={A} />
          <path d="M-9 8 C-12 4 -13 10 -10 13 C-6 17 4 17 6 12 C8 8 3 6 0 7" fill={C} strokeWidth="2.8" />
        </g>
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
        {/* platinado, raspado dos lados */}
        <path d="M25.6 42 C24 28 31 15.4 50 14.6 C69 15.4 76 28 74.4 42 C72 37.6 71 33.6 70 30.6 C62 27.6 38 27.6 30 30.6 C29 33.6 28 37.6 25.6 42 Z" fill={C} />
        <path d="M34 21 L36.4 26 M41 18 L42.6 23.6 M48.6 16.6 L49 22.6 M56 17.2 L55 23 M63 19.6 L61 24.6" fill="none" strokeWidth="1.8" />
        <path d="M26 44 C25.6 40 26 36 27 33 M74 44 C74.4 40 74 36 73 33" fill="none" strokeWidth="2" strokeDasharray="1.6 2.6" />
        <Brows y={37.4} w={4.4} tilt={-1} />
        <M a="glasses" o="50 47">
          <path d="M27 42.4 C27 40.6 28.4 40 30 40 H46.4 C47.8 40 48.6 41 48.4 42.6 L47.4 50 C47 52.6 45 54 42.4 54 H33.4 C30.6 54 28.6 52.4 28.2 49.8 Z" fill={N} />
          <path d="M73 42.4 C73 40.6 71.6 40 70 40 H53.6 C52.2 40 51.4 41 51.6 42.6 L52.6 50 C53 52.6 55 54 57.6 54 H66.6 C69.4 54 71.4 52.4 71.8 49.8 Z" fill={N} />
          <path d="M48.4 43 C49.4 41.6 50.6 41.6 51.6 43 M27 42 L21 41 M73 42 L79 41" fill="none" strokeWidth="2.6" />
          <path d="M31.6 44 L36.6 44 M55.6 44 L60.6 44" fill="none" stroke={C} strokeWidth="1.8" />
        </M>
        <Nose y={2.4} />
        <Mouth y={70} s={0.88} k="aberta" />
        <M a="stache" o="50 62">
          <path d="M35.6 64.6 C38 59 44.6 57.4 50 60.4 C55.4 57.4 62 59 64.4 64.6 C59 65.8 54 65.4 50 64 C46 65.4 41 65.8 35.6 64.6 Z" fill={N} strokeWidth="2" />
        </M>
        <circle cx="21.6" cy="59" r="2.6" fill="none" stroke={N} strokeWidth="2.2" />
      </M>
      <M a="raise" o="84 100">
        <g transform="translate(85 76)">
          <circle r="10" fill={A} />
          <circle r="6.6" fill="none" strokeWidth="1.8" />
          <text y="3.4" fill={N} stroke="none" textAnchor="middle" fontFamily="'Arial Black', Arial, sans-serif" fontWeight="900" fontSize="9">$</text>
        </g>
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
      <Shirt fill={T} logoX={70}>
        <path d="M36 84 L47 104 M64 84 L53 104" fill="none" stroke={C} strokeWidth="2.4" />
        <g transform="translate(50 109) rotate(-4)">
          <rect x="-13" y="-6" width="26" height="15" rx="1.5" fill={C} strokeWidth="2.4" />
          <rect x="-13" y="-6" width="26" height="4.4" fill={R} stroke="none" />
          <text y="6.2" fill={N} stroke="none" textAnchor="middle" fontFamily="'Arial Black', Arial, sans-serif" fontWeight="900" fontSize="3.6">ESTAGIÁRIO</text>
        </g>
      </Shirt>
      <M a="tilt" o="50 82">
        <g transform="translate(4 0) scale(0.92 1.03)">
          <Head />
          <path d="M26 54 C28 68 37 78 50 78 C63 78 72 68 74 54 C76.4 67 70 85 50 85 C30 85 23.6 67 26 54 Z" fill={N} strokeWidth="2" />
          {/* cabelo cheio e ondulado em cima, lados baixos */}
          <path d="M25.6 42 C19 29 21 15 30 8.6 C35 2 45 0 51 3 C58 -1 69 2 72.6 10 C79 16 79 29 74.4 42 C73.6 36 73 32 71.4 29 C62 31 51 29 44 24 C40 28 33.6 30.4 30.6 32 C28.6 35 27 38 25.6 42 Z" fill={N} />
          <path d="M34 12 C37.4 7.6 42 7.6 44.4 11 M51 8 C54.6 4.4 60 4.6 62.6 8.6 M63.6 16.6 C67 14.6 70.6 16 71.6 19.6" fill="none" stroke={C} strokeWidth="2.2" />
        </g>
        <path d="M35 36.4 L46.4 34.6 M53.6 34.6 L65 36.4" fill="none" strokeWidth="5.4" />
        <Eyes y={45.6} gap={17} s={0.82} />
        <Nose y={0.4} />
        <path d="M37 62.6 C40.4 57.4 46.4 57 50 59.6 C53.6 57 59.6 57.4 63 62.6 C58 63.8 54 63.6 50 62.8 C46 63.6 42 63.8 37 62.6 Z" fill={N} strokeWidth="2" />
        <Mouth y={67.4} s={0.72} k="lado" a="smirk" />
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
