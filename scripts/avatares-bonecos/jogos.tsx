import React from 'react';
import { Head, Nose, Shirt } from './bancada';
import { type AvatarDrawing, C, Eyes, M, Mouth, N, R, Star, T } from './kit';

/**
 * Um boneco para cada jogo do catalogo. O elenco segue as artes originais dos jogos (`public/assets/cazetv`):
 * pele creme, cabelo navy com brilho, camiseta teal ou crimson do programa, olho recortado e lingua crimson.
 * O objeto de cada um vem da cartela do jogo (`components/art/GameCardArt.tsx`). So navy, creme, teal e crimson.
 */
const P = 'none';

const Topete = () => (
  <>
    <path d="M25.6 46 C20 34 21 27 26 22 C22 22.4 18.6 20.6 17 16.6 C21 17.6 25 17 29 14.4 C37 7 48 10 57 7 C68 2.6 81 7 79 18 C83 27 77.6 36 74.4 45 C72.4 41 72 37 70.4 32.6 C58 35.6 46 34.6 38 29 C36.4 34 31 36 29 40 C28 42.4 27 44.4 25.6 46 Z" fill={N} />
    <path d="M57 12.4 C64 9.4 72 10.4 74 17" fill={P} stroke={C} strokeWidth="2.4" />
  </>
);
const Tufo = () => (
  <>
    <path d="M25.6 45 C20.6 30 27 19.6 37 16 C33.4 12 32.4 7.6 34 2.4 C36.6 7 39.6 9 42.6 10 C42.4 5.6 45 1.6 49 -0.6 C48.6 5 51.6 9 57 11 C71 13.6 78.6 29 74.4 45 C71.4 38 68 32.4 60 31 C50 32.6 42 30.4 36 25.4 C34.4 32 28.6 37 25.6 45 Z" fill={N} />
    <path d="M59 16 C65 18.6 69.4 23 71.4 28.6" fill={P} stroke={C} strokeWidth="2.4" />
  </>
);
const Curto = () => (
  <>
    <path d="M25.6 46 C20.6 26 31 11 50 11 C69 11 79.4 26 74.4 46 C71.8 42 71.4 37 70.8 31.6 L64 27.6 C56 30.6 44 30.6 36 27.6 L29.2 31.6 C28.6 37 28.2 42 25.6 46 Z" fill={N} />
    <path d="M38 17 C45 14.6 53 14.4 60 16.4" fill={P} stroke={C} strokeWidth="2.4" />
  </>
);

/** Olho arregalado das artes do Limite e do Duvido. */
const Arregalado: React.FC<{ x: number; y?: number }> = ({ x, y = 46 }) => (
  <>
    <circle cx={x} cy={y} r="9" fill={C} strokeWidth="2.8" />
    <M a="look" o={`${x} ${y}`}><circle cx={x + 1} cy={y + 1} r="3.6" fill={N} stroke={P} /></M>
  </>
);
const Medo = () => (
  <path d="M32 35.6 C35.6 34.6 39.4 32.6 41.6 29.8 M58.4 29.8 C60.6 32.6 64.4 34.6 68 35.6" fill={P} strokeWidth="3" />
);
const Animado = () => (
  <path d="M33 36 C35.6 32 40.4 31.4 43.6 33.4 M56.4 33.4 C59.6 31.4 64.4 32 67 36" fill={P} strokeWidth="3" />
);
const Suor: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <path transform={`translate(${x} ${y})`} d="M0 -6 C4 -0.6 4 4 0 4 C-4 4 -4 -0.6 0 -6 Z" fill={T} strokeWidth="2" />
);
const Mao: React.FC<{ x: number; y: number; r?: number; s?: number; flip?: boolean }> = ({ x, y, r = 0, s = 1, flip }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${flip ? -s : s} ${s})`}>
    <path d="M-5 13 C-8 9 -9 5 -11 1 C-13 -3 -9 -6 -6.6 -2.6 L-5 0 L-6.6 -9.4 C-7 -13.6 -1.8 -14.4 -1 -10 L-0.4 -3 L0.6 -11 C1.2 -15 6 -14.4 5.6 -10 L4.8 -2 L7.4 -7.6 C9.4 -11 13.4 -9 12 -5 L8.6 5 C7.8 9 6.4 11 4.6 13 Z" fill={C} strokeWidth="2.8" />
  </g>
);
/** Punho segurando um cabo. */
const Punho: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-9 -7 C-5 -11 7 -10 9 -6 C11 -2 10 6 7 9 C2 12 -6 12 -9 8 C-12 4 -12 -3 -9 -7 Z" fill={C} strokeWidth="2.8" />
    <path d="M0 -4 H8.6 M0 0.8 H9 M0 5.4 H8" fill={P} strokeWidth="2" />
  </g>
);
/** "?" em traco, para nao depender de fonte. */
const Duvida: React.FC<{ x: number; y: number; s?: number; cor: string; w?: number }> = ({ x, y, s = 1, cor, w = 4.4 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={cor} strokeWidth={w} fill={P}>
    <path d="M-5 -5.4 C-5 -12 5.4 -12 5.4 -5 C5.4 -0.6 0 -0.6 0 4 M0 10 V10.2" />
  </g>
);

const Corpo: React.FC<{ camisa: string; a?: string; children: React.ReactNode }> = ({ camisa, a = 'tilt', children }) => (
  <>
    <Shirt fill={camisa} />
    <M a={a} o="50 82">{children}</M>
  </>
);
/** Enquadra um pouco mais aberto, para caber o objeto do jogo e a camiseta. */
const Quadro: React.FC<{ x?: number; y?: number; s?: number; children: React.ReactNode }> = ({ x = 6, y = 6, s = 0.88, children }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>
);

const Carta: React.FC<{ r: number; cor: string }> = ({ r, cor }) => (
  <g transform={`rotate(${r} 20 106)`}>
    <rect x="8" y="62" width="25" height="35" rx="3" fill={C} strokeWidth="2.6" />
    <Duvida x={20.5} y={79} s={0.86} cor={cor} />
  </g>
);

export const JOGOS: Record<string, AvatarDrawing> = {
  'jurado-da-nota': {
    bg: R,
    art: (
      <Quadro x={14} y={7} s={0.86}>
        <Corpo camisa={T} a="nod">
          <Head />
          <Tufo />
          <Animado />
          <Eyes y={46} gap={20} s={1.04} />
          <Nose y={1} />
          <Mouth y={67} s={1.1} k="aberta" />
          <path d="M31.4 58 C31.6 60.6 33 62.6 35 63.6 M68.6 58 C68.4 60.6 67 62.6 65 63.6" fill={P} strokeWidth="2" />
        </Corpo>
        <M a="wag" o="6 104">
          <path d="M6 58 V96" stroke={N} strokeWidth="11" />
          <path d="M6 58 V96" stroke={R} strokeWidth="5" />
          <circle cx="6" cy="40" r="21" fill={C} />
          <circle cx="6" cy="33.6" r="5.6" fill={P} strokeWidth="5" />
          <circle cx="6" cy="46.6" r="6.8" fill={P} strokeWidth="5" />
          <Punho x={6} y={82} s={1.05} />
        </M>
      </Quadro>
    )
  },
  'bobo-das-perguntas': {
    bg: T,
    art: (
      <Quadro x={9} y={9} s={0.86}>
        <Corpo camisa={R}>
          <Head />
          <M a="hat" o="50 34">
            <path d="M28 34 C14 30 2 34 0 48 C-6 28 8 12 26 16 C34 18 38 24 40 30 Z" fill={T} />
            <path d="M34 26 C30 12 40 0 58 0 C80 0 96 16 92 44 C88 30 80 24 72 26 C70 32 68 34 64 36 Z" fill={R} />
            <path d="M50 1 C42 8 40 18 42 30 H60 C60 18 58 8 50 1 Z" fill={C} strokeWidth="2.8" />
            <circle cx="0" cy="51" r="5" fill={R} strokeWidth="2.6" />
            <circle cx="92" cy="47" r="5" fill={T} strokeWidth="2.6" />
            <path d="M25 40 C32 28 68 28 75 40 L73.6 45 C64 35 36 35 26.4 45 Z" fill={N} strokeWidth="2" />
          </M>
          <path d="M33 40 C37 38 41 39.6 44.6 43 M55.4 43 C59 38.4 63 36.6 68 38" fill={P} strokeWidth="3.6" />
          <Eyes y={51} gap={19} s={0.88} />
          <Nose y={4} />
          <M a="smirk" o="50 68">
            <path d="M33.6 64 C40 74.6 60 74.6 66.4 62.6 M31 63.6 L35.6 63 M64 60.6 L69 63" fill={P} strokeWidth="3" />
          </M>
        </Corpo>
        <M a="wag" o="20 106">
          <Carta r={-38} cor={R} />
          <Carta r={-14} cor={T} />
          <Carta r={10} cor={R} />
          <Punho x={17} y={98} s={1.1} />
        </M>
      </Quadro>
    )
  },
  'desconfiado-do-duvido': {
    bg: T,
    art: (
      <Quadro x={2} y={8} s={0.88}>
        <Corpo camisa={R} a="no">
          <Head />
          <Curto />
          <M a="browL" o="40 37"><path d="M31.6 38.6 C35.6 35.6 40.6 36.6 45.6 40.4" fill={P} strokeWidth="4.4" /></M>
          <M a="brow" o="60 37"><path d="M54.4 40.4 C58.4 34.6 64 32.6 69 34.6" fill={P} strokeWidth="4.4" /></M>
          <path d="M32 47.4 H47 C47 55 32 55 32 47.4 Z" fill={C} strokeWidth="2.8" />
          <path d="M39.6 48 H45 C45 52 39.6 52 39.6 48 Z" fill={N} stroke={P} />
          <circle cx="61.4" cy="48" r="8.4" fill={C} strokeWidth="2.8" />
          <M a="look" o="61 48"><circle cx="63" cy="48.6" r="3.6" fill={N} stroke={P} /></M>
          <Nose y={2.6} />
          <Mouth y={69} s={1.1} k="serio" />
          <path d="M46 75 C48.6 76.4 51.4 76.4 54 75" fill={P} strokeWidth="2" />
        </Corpo>
        <M a="shake" o="92 24">
          <path d="M76 2 H106 C110 2 112 4 112 8 V32 C112 36 110 38 106 38 H92 L80 48 L82 38 H76 C72 38 70 36 70 32 V8 C70 4 72 2 76 2 Z" fill={C} />
          <Duvida x={84} y={19} s={1.05} cor={R} w={5} />
          <path d="M100 8.4 V21.6 M100 29.6 V29.8" stroke={R} strokeWidth="5.2" fill={P} />
        </M>
      </Quadro>
    )
  },
  'suando-no-limite': {
    bg: C,
    fundo: (
      <>
        {Array.from({ length: 24 }, (_, i) => (
          <path key={i} transform={`rotate(${i * 15} 50 51)`} d={i % 2 ? 'M50 5.6 V9' : 'M50 5.6 V12'} stroke={i % 2 ? T : N} strokeWidth={i % 2 ? 2.4 : 3.6} />
        ))}
        <path d="M50 51 L50 3 A48 48 0 0 1 91.6 27 Z" fill={R} strokeWidth="2.6" />
        <M a="wag" o="50 51"><path d="M46 51 L58 8 L56 52 Z" fill={N} strokeWidth="2" /></M>
      </>
    ),
    art: (
      <>
        <Quadro x={5} y={17} s={0.82}>
          <Corpo camisa={T} a="shake">
            <Head />
            <Topete />
            <Medo />
            <Arregalado x={39.6} />
            <Arregalado x={61.6} />
            <Nose y={2} />
            <Mouth y={69} s={1.1} k="susto" a="shout" />
            <M a="hop" o="27 40"><Suor x={30} y={45} /></M>
          </Corpo>
          <M a="hop" o="86 40"><Suor x={87} y={36} /><Suor x={94} y={52} /></M>
        </Quadro>
      </>
    )
  },
  'sirene-do-proibido': {
    bg: T,
    art: (
      <Quadro x={6} y={20} s={0.8}>
        <Corpo camisa={R} a="shake">
          <Head />
          <Topete />
          <Medo />
          <Eyes y={47} gap={21} s={1.04} />
          <Nose y={2} />
          <Mouth y={69} s={1.14} k="susto" a="shout" />
        </Corpo>
        <M a="pulse" o="50 -4"><path d="M22 -10 L12 -16 M26 -22 L20 -31 M78 -10 L88 -16 M74 -22 L80 -31" stroke={C} strokeWidth="4.6" fill={P} /></M>
        <path d="M35 6 V-8 C35 -27 65 -27 65 -8 V6 Z" fill={R} />
        <path d="M41 -7 C41 -13 44 -16.4 48.6 -17" stroke={C} strokeWidth="3.4" fill={P} />
        <path d="M28 4 H72 V13 H28 Z" fill={C} />
        <M a="wag" o="6 100"><Mao x={5} y={76} r={-14} s={1.24} /></M>
        <M a="wag" o="94 100"><Mao x={95} y={76} r={14} s={1.24} flip /></M>
      </Quadro>
    )
  },
  'tem-ou-nao-tem': {
    bg: N,
    fundo: [12, 29, 46, 63, 80].map((y, i) => (
      <rect key={y} x="-2" y={y} width="104" height="12.6" fill={i === 0 ? T : R} stroke={C} strokeWidth="2.2" />
    )),
    art: (
      <>
        <Quadro x={15} y={17} s={0.82}>
          <path d="M50 4 C78 4 86 30 82 44 C88 62 78 84 50 84 C22 84 12 62 18 44 C14 30 22 4 50 4 Z M4 124 C2 88 20 76 50 76 C80 76 98 88 96 124 Z" fill={C} stroke={C} strokeWidth="6" />
          <Corpo camisa={T} a="nod">
            <Head />
            <Topete />
            <Animado />
            <Eyes y={46} gap={20} s={1.04} />
            <Nose y={1} />
            <Mouth y={67} s={1.14} k="aberta" />
          </Corpo>
          <M a="punch" o="4 96">
            <path d="M-6 58 L-13 38 C-15 32 -7 29 -5 35 L1 52 C8 50 15 53 15 60 L14 68 C13 75 5 78 -1 76 C-7 74 -8 66 -6 58 Z" fill={C} strokeWidth="3" />
            <path d="M2 58 C6 57 9 59 9 62 M2 65 C6 64 8 66 8 69" fill={P} strokeWidth="2" />
          </M>
        </Quadro>
      </>
    )
  },
  'boca-de-ziper': {
    bg: R,
    art: (
      <Quadro>
        <Corpo camisa={T} a="shake">
          <Head />
          <Topete />
          <Medo />
          <Arregalado x={39.4} />
          <Arregalado x={61.4} />
          <Nose y={2} />
          <path d="M31 68 H69" strokeWidth="8.6" fill={P} />
          <path d="M31 68 H69" stroke={C} strokeWidth="4.6" strokeDasharray="0.1 5.4" fill={P} />
          <M a="slide" o="66 68">
            <rect x="62" y="62" width="10" height="12" rx="2.4" fill={R} strokeWidth="2.6" />
            <rect x="65" y="73" width="5" height="10" rx="2" fill={R} strokeWidth="2.4" />
          </M>
        </Corpo>
        <M a="wag" o="4 100"><Mao x={3} y={72} r={-10} s={1.2} /></M>
        <M a="wag" o="96 100"><Mao x={97} y={72} r={10} s={1.2} flip /></M>
      </Quadro>
    )
  },
  'carta-na-testa': {
    bg: T,
    art: (
      <Quadro x={8} y={14} s={0.84}>
        <Corpo camisa={R}>
          <Head />
          <Curto />
          <M a="look" o="50 52">
            <circle cx="39.6" cy="53" r="8.6" fill={C} strokeWidth="2.8" />
            <circle cx="61.6" cy="53" r="8.6" fill={C} strokeWidth="2.8" />
            <circle cx="40.6" cy="48.6" r="3.4" fill={N} stroke={P} />
            <circle cx="60.6" cy="48.6" r="3.4" fill={N} stroke={P} />
          </M>
          <Nose y={6} />
          <Mouth y={72} s={0.94} k="o" />
          <path d="M23.4 34 C36 30 64 30 76.6 34 V41 C64 37 36 37 23.4 41 Z" fill={R} strokeWidth="2.8" />
          <M a="hat" o="50 34">
            <rect x="32" y="-12" width="36" height="46" rx="3" fill={C} />
            <rect x="37" y="-7" width="26" height="36" rx="1" fill={P} stroke={R} strokeWidth="2.6" />
            <Duvida x={50} y={11} s={1.16} cor={R} w={5} />
          </M>
        </Corpo>
      </Quadro>
    )
  },
  'cifrao-da-mega-resenha': {
    bg: R,
    art: (
      <>
        <M a="hop" o="50 94">
          <circle cx="54" cy="54" r="37" fill={N} />
          <circle cx="48" cy="52" r="38" fill={T} />
          <circle cx="48" cy="52" r="30.6" fill={C} strokeWidth="2.8" />
          <path d="M58 25.6 C56 21.6 40 21 39.4 28 C39 35 58 32 57.6 39.6 C57 46.6 40.6 46 38.4 41.6 M48 17.6 V21.4 M48 45.6 V49.6" transform="translate(4.8 2.6) scale(0.9)" stroke={R} strokeWidth="5" fill={P} />
          <Eyes x={48} y={56} gap={27} s={0.92} />
          <Mouth x={48} y={68} s={1.06} k="aberta" />
        </M>
        {([[12, 14, T], [88, 16, C], [92, 84, C]] as const).map(([x, y, f]) => <M key={x} a="press" o={`${x} ${y}`}><Star x={x} y={y} r={8} fill={f} /></M>)}
      </>
    )
  },
  'gemeos-do-repetente': {
    bg: C,
    art: (
      <>
        {([[-8, R, 'tilt'], [44, T, 'nod']] as const).map(([x, camisa, a]) => (
          <Quadro key={x} x={x} y={30} s={0.64}>
            <Corpo camisa={camisa} a={a}>
              <Head />
              <Topete />
              <Animado />
              <Eyes y={46} gap={20} s={1.06} />
              <Nose y={1} />
              <Mouth y={67} s={1.2} k="aberta" />
            </Corpo>
          </Quadro>
        ))}
        <M a="pulse" o="50 18">
          <path d="M35 4 H65 C69 4 71 6 71 10 V22 C71 26 69 28 65 28 H57 L50 35 L43 28 H35 C31 28 29 26 29 22 V10 C29 6 31 4 35 4 Z" fill={T} />
          <path d="M40 12.6 H60 M40 20 H60" strokeWidth="4.4" fill={P} />
        </M>
      </>
    )
  },
  'resposta-perdida': {
    bg: T,
    art: (
      <M a="tilt" o="50 92">
        <rect x="12" y="22" width="76" height="58" rx="5" fill={C} />
        <path d="M12 27 C12 24 14 22 17 22 H83 C86 22 88 24 88 27 V35 H12 Z" fill={R} />
        <path d="M20 28.6 H44" stroke={C} strokeWidth="4" fill={P} />
        <Eyes y={50} gap={27} s={1.1} />
        <M a="brow" o="50 38"><path d="M29 41 C32 38 37 38 40 40 M60 40 C63 37 68 37 71 40" strokeWidth="3" fill={P} /></M>
        <Mouth y={67} s={1.04} k="lado" a="smirk" />
        {[27, 50, 73].map((x, i) => (
          <M key={x} a={i === 1 ? 'hop' : 'press'} o={`${x} 90`}>
            <rect x={x - 9.6} y="79" width="19.2" height="21" rx="2.6" fill={N} stroke={i === 1 ? R : T} strokeWidth="3" />
            <Duvida x={x} y={89} s={0.62} cor={i === 1 ? R : T} w={5} />
          </M>
        ))}
        <M a="hat" o="50 20"><Duvida x={50} y={8} s={1} cor={C} w={5.4} /></M>
      </M>
    )
  },
  'pino-do-geoguess': {
    bg: T,
    art: (
      <>
        <ellipse cx="50" cy="84" rx="43" ry="17" fill={R} />
        <ellipse cx="50" cy="84" rx="33" ry="12" fill={C} strokeWidth="2.8" />
        <ellipse cx="50" cy="84" rx="25" ry="8" fill={T} strokeWidth="2.6" />
        <M a="hop" o="50 86">
          <path d="M50 87 C30 64 19 50 19 34 A31 31 0 0 1 81 34 C81 50 70 64 50 87 Z" fill={C} />
          <circle cx="50" cy="35" r="23.6" fill={R} strokeWidth="2.8" />
          <Eyes y={31} gap={21} ball s={0.96} />
          <Mouth y={46} s={0.86} k="aberta" />
        </M>
      </>
    )
  },
  'perdido-no-mapa': {
    bg: R,
    art: (
      <Quadro x={11} y={26} s={0.76}>
        <Corpo camisa={T} a="no">
          <Head />
          <Topete />
          <Medo />
          <Nose y={6} />
          <Mouth y={71} s={0.94} k="o" />
          <M a="look" o="50 46">
            <path d="M42 42 H58 V52 H42 Z" fill={N} strokeWidth="2" />
            <circle cx="36" cy="47" r="12.6" fill={N} />
            <circle cx="64" cy="47" r="12.6" fill={N} />
            <circle cx="36" cy="47" r="8" fill={T} stroke={C} strokeWidth="2.6" />
            <circle cx="64" cy="47" r="8" fill={T} stroke={C} strokeWidth="2.6" />
            <path d="M32.6 46 C33 43.6 34.6 42.6 36.6 42.6 M60.6 46 C61 43.6 62.6 42.6 64.6 42.6" stroke={C} strokeWidth="2" fill={P} />
          </M>
        </Corpo>
        <Punho x={18} y={64} s={0.96} />
        <g transform="translate(100 0) scale(-1 1)"><Punho x={18} y={64} s={0.96} /></g>
        <M a="hop" o="50 6">
          <path d="M50 8 C40 -4 34 -10 34 -18 A16 16 0 0 1 66 -18 C66 -10 60 -4 50 8 Z" fill={C} />
          <circle cx="50" cy="-17" r="6" fill={R} strokeWidth="2.8" />
        </M>
      </Quadro>
    )
  },
  'pontinho-da-dica': {
    bg: N,
    art: (
      <>
        {([[88, 40, 8.6, R], [80, 74, 7.4, C], [14, 30, 6.6, C], [16, 78, 5.6, R], [50, 92.6, 4.6, T]] as const).map(([x, y, r, f], i) => (
          <M key={i} a={i % 2 ? 'press' : 'hop'} o={`${x} ${y}`}><circle cx={x} cy={y} r={r} fill={f} stroke={C} strokeWidth="2.6" /></M>
        ))}
        <M a="jiggle" o="48 82">
          <circle cx="48" cy="50" r="33" fill={T} stroke={C} strokeWidth="3.6" />
          <path d="M25 42 C28 32 34 27 42 25" stroke={C} strokeWidth="3.6" fill={P} />
          <Eyes x={48} y={47} gap={24} ball s={1.1} />
          <Mouth x={48} y={65} s={1.14} k="aberta" />
        </M>
      </>
    )
  },
  'artista-do-rabisco': {
    bg: C,
    fundo: <path d="M8 34 C8 18 26 14 30 26 C34 40 14 44 16 30 C18 14 40 8 46 16 M70 10 C84 4 94 16 86 26 C78 34 70 22 80 18" stroke={R} strokeWidth="4.4" fill={P} />,
    art: (
      <>
        <Quadro x={4} y={14} s={0.84}>
          <Corpo camisa={T}>
            <Head />
            <Tufo />
            <Animado />
            <Eyes y={46} gap={20} s={1.02} winkRight />
            <Nose y={1} />
            <Mouth y={67} s={1} k="lado" a="smirk" />
          </Corpo>
          <M a="wag" o="92 106">
            <g transform="rotate(20 92 80)">
              <path d="M85 98 V52 L92 36 L99 52 V98 Z" fill={R} />
              <path d="M85 52 L92 36 L99 52 C96 49 94 54 92 51 C90 54 88 49 85 52 Z" fill={C} strokeWidth="2.6" />
              <path d="M92 54 V94" strokeWidth="2.4" fill={P} />
            </g>
            <Punho x={91} y={82} s={1.12} />
          </M>
        </Quadro>
      </>
    )
  },
  'peca-do-com-terra': {
    bg: C,
    art: (
      <M a="jiggle" o="50 92">
        <M a="wag" o="67 46">
          <path d="M67 48 V34" strokeWidth="6" fill={P} />
          <path d="M67 3 L83 25 H76 L87 38 H47 L58 25 H51 Z" fill={R} />
        </M>
        <path d="M13 20 H45 V47 H87 V90 H13 Z" fill={T} />
        <path d="M13 47 H45 M45 47 V52 M45 85 V90" strokeWidth="2.6" fill={P} />
        <circle cx="29" cy="33" r="7.4" fill={C} strokeWidth="3" />
        <Eyes y={62} gap={27} ball s={1} />
        <Mouth y={79} s={1.02} k="aberta" />
      </M>
    )
  },
  'carta-da-faixa': {
    bg: T,
    art: (
      <M a="tilt" o="50 94">
        <rect x="8" y="38" width="22" height="42" rx="3" fill={R} transform="rotate(-14 19 59)" />
        <rect x="70" y="38" width="22" height="42" rx="3" fill={R} transform="rotate(14 81 59)" />
        <rect x="22" y="8" width="56" height="84" rx="6" fill={C} />
        <Eyes y={54} gap={24} s={1.14} />
        <Mouth y={74} s={1.12} k="aberta" />
        <M a="wag" o="78 32"><path d="M76 28 L95 19 L92 31 L99 41 L77 38 Z" fill={R} /></M>
        <path d="M17 26 H83 V40 H17 Z" fill={R} />
        <path d="M27 33 H36 M43 33 H57 M64 33 H73" stroke={C} strokeWidth="4.4" fill={P} />
      </M>
    )
  },
  'letra-embolada': {
    bg: R,
    fundo: (
      <>
        <path d="M-4 60 C10 20 34 18 30 44 S4 74 24 86 S70 100 84 78 S70 40 92 34 S110 60 100 70" strokeWidth="11" fill={P} />
        <path d="M-4 60 C10 20 34 18 30 44 S4 74 24 86 S70 100 84 78 S70 40 92 34 S110 60 100 70" stroke={T} strokeWidth="5" fill={P} />
      </>
    ),
    art: (
      <>
        <M a="roll" o="50 50">
          <g transform="rotate(-8 50 50)">
            <rect x="21" y="18" width="58" height="62" rx="4" fill={C} />
            <Eyes y={40} gap={24} s={1.06} />
            <Mouth y={60} s={1.2} k="susto" a="shout" />
          </g>
        </M>
        <path d="M14 66 C30 58 38 78 54 72 S78 62 90 74" strokeWidth="11" fill={P} />
        <path d="M14 66 C30 58 38 78 54 72 S78 62 90 74" stroke={T} strokeWidth="5" fill={P} />
      </>
    )
  },
  'stop-da-adedanha': {
    bg: T,
    art: (
      <>
        <M a="shake" o="50 48">
          <path d="M33 6 H67 L92 31 V65 L67 90 H33 L8 65 V31 Z" fill={C} />
          <path d="M35.6 12.6 H64.4 L85.4 33.6 V62.4 L64.4 83.4 H35.6 L14.6 62.4 V33.6 Z" fill={R} strokeWidth="2.8" />
          <path d="M28 33 C32 29 39 31 43 35 M57 35 C61 31 68 29 72 33" strokeWidth="4.4" fill={P} />
          <Eyes y={45} gap={25} ball s={1.04} />
          <Mouth y={66} s={1.24} k="aberta" a="shout" />
        </M>
        <M a="wag" o="80 104"><Mao x={81} y={82} r={10} s={1.34} flip /></M>
      </>
    )
  }
};
