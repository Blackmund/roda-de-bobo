import React from 'react';
import { Brows } from './bancada';
import { A, type AvatarDrawing, C, Eyes, M, Mouth, N, R, T, ThumbUp } from './kit';

/** Coisas da resenha: comida de boteco, objetos de jogo e de casa cheia. */
const P = 'none';

export const COISAS: Record<string, AvatarDrawing> = {
  coxinha: {
    bg: T,
    art: (
      <>
        <M a="jiggle" o="46 92">
          <path d="M44 5 C50 22 80 42 80 66 C80 85 66 93 46 93 C26 93 12 85 12 66 C12 42 38 24 44 5 Z" fill={A} />
          <path d="M40 27 L41 29 M52 32 L50 34 M30 43 L32 44 M61 46 L59 47 M20 60 L22 60 M72 62 L70 62 M24 78 L26 77 M66 80 L64 79 M46 88 L46 86" strokeWidth="3" fill={P} />
          <Eyes x={46} y={54} gap={22} s={1.06} skin={A} />
          <Mouth x={46} y={71} s={1.14} k="aberta" />
        </M>
        <M a="raise" o="84 100"><ThumbUp x={84} y={78} s={0.9} flip /></M>
      </>
    )
  },
  brigadeiro: {
    bg: T,
    art: (
      <M a="jiggle" o="50 90">
        <circle cx="50" cy="46" r="35" fill={N} />
        {([[30, 25, 40, C], [44, 18, -20, R], [60, 20, 60, T], [72, 32, 10, C], [22, 40, 80, T], [78, 48, -40, R], [25, 56, 30, R], [40, 29, 70, T], [58, 31, -30, C], [74, 61, 60, T]] as const).map(([x, y, r, f]) => (
          <path key={`${x}${y}`} transform={`rotate(${r} ${x} ${y})`} d={`M${x - 3} ${y} H${x + 3}`} stroke={f} strokeWidth="3.8" fill={P} />
        ))}
        <Eyes y={47} gap={23} ball s={0.92} />
        <Mouth y={63.4} s={0.84} k="dentes" />
        <path d="M14 68 L21 73 L27 68 L34 74 L42 69 L50 75 L58 69 L66 74 L73 68 L79 73 L86 68 L77 95 C62 99 38 99 23 95 Z" fill={R} />
        <path d="M30 80 L33 92 M43 82 L44 94 M57 82 L56 94 M70 80 L67 92" strokeWidth="2.6" fill={P} />
      </M>
    )
  },
  caju: {
    bg: T,
    art: (
      <M a="sway" o="50 6">
        <path d="M50 14 C49 8 51 4 55 1" strokeWidth="5" fill={P} />
        <path d="M52 11 C62 -1 80 2 86 12 C76 20 62 20 52 11 Z" fill={C} />
        <path d="M60 11 C67 9 73 9 78 11" strokeWidth="2.4" fill={P} />
        <path d="M34 78 C28 90 38 101 50 97 C56 95 58 89 64 89 C72 88 71 77 64 75 Z" fill={C} />
        <path d="M50 12 C66 8 74 20 76 36 C79 58 76 79 50 81 C24 79 21 58 24 36 C26 20 34 8 50 12 Z" fill={R} />
        <path d="M33 26 C34 21 37 18 41 17.6" stroke={C} strokeWidth="3.4" fill={P} />
        <Eyes y={41} gap={23} ball />
        <Mouth y={62} s={1.04} k="aberta" />
      </M>
    )
  },
  'latinha-gelada': {
    bg: R,
    art: (
      <M a="shake" o="50 90">
        <M a="foam" o="50 20">
          <path d="M26 22 C18 16 24 6 32 9 C35 1 46 1 49 7 C55 0 66 2 67 9 C76 6 82 16 74 22 Z" fill={C} />
        </M>
        <path d="M24 26 L29 18 H71 L76 26 V84 L71 93 H29 L24 84 Z" fill={T} />
        <path d="M24 26 H76 M24 84 H76" strokeWidth="3" fill={P} />
        <path d="M24 32 L76 32 V77 L24 77 Z" fill={C} strokeWidth="2.6" />
        <path d="M24 77 L76 32 V77 Z" fill={A} strokeWidth="2.6" />
        <Eyes y={49} gap={22} ball />
        <Mouth y={67} s={0.96} k="dentes" />
        <M a="hop" o="14 50"><path d="M12 44 C7 51 9 56 12 56 C16 56 17 51 12 44 Z M88 58 C83 65 85 70 88 70 C92 70 93 65 88 58 Z" fill={C} strokeWidth="2.6" /></M>
      </M>
    )
  },
  'abacaxi-de-oculos': {
    bg: R,
    art: (
      <M a="tilt" o="50 94">
        <M a="wag" o="50 36">
          <path d="M50 38 C36 34 24 26 18 14 C30 14 36 18 40 24 C36 12 40 6 50 -1 C60 6 64 12 60 24 C64 18 70 14 82 14 C76 26 64 34 50 38 Z" fill={T} />
          <path d="M50 9 V30 M32 20 L42 31 M68 20 L58 31" strokeWidth="2.6" fill={P} />
        </M>
        <path d="M50 33 C70 33 78 46 78 64 C78 84 68 96 50 96 C32 96 22 84 22 64 C22 46 30 33 50 33 Z" fill={A} />
        <path d="M30 43 L70 86 M44 35 L77 70 M70 43 L30 86 M56 35 L23 70 M24 78 L38 93 M76 78 L62 93" strokeWidth="1.8" fill={P} />
        <M a="glasses" o="50 56">
          <path d="M23 49 H77 V54 C77 63 71 67 64 67 C57 67 53 63 52 57 H48 C47 63 43 67 36 67 C29 67 23 63 23 54 Z" fill={N} />
          <path d="M30 54.6 L36 61 M58 54.6 L64 61" stroke={C} strokeWidth="3" fill={P} />
        </M>
        <path d="M34 78 C40 72 60 72 66 78 C62 88 38 88 34 78 Z" fill={A} stroke={P} />
        <Mouth y={79} s={1.06} k="lado" a="smirk" />
      </M>
    )
  },
  'roda-da-vez': {
    bg: T,
    art: (
      <>
        <path d="M34 80 L24 104 H76 L66 80 Z" fill={N} />
        <circle cx="50" cy="50" r="41" fill={N} />
        <M a="spin" o="50 50">
          {[R, C, A, T, R, C, A, T].map((f, i) => {
            const p = (g: number) => `${(50 + 37 * Math.cos((g * Math.PI) / 180)).toFixed(2)} ${(50 + 37 * Math.sin((g * Math.PI) / 180)).toFixed(2)}`;
            return <path key={i} d={`M50 50 L${p(i * 45)} A37 37 0 0 1 ${p(i * 45 + 45)} Z`} fill={f} strokeWidth="2.4" />;
          })}
        </M>
        <circle cx="50" cy="50" r="23" fill={C} />
        <Eyes y={46} gap={18} s={0.88} />
        <Mouth y={60} s={0.82} k="aberta" />
        <M a="wag" o="50 4"><path d="M41 1 H59 L50 20 Z" fill={A} /></M>
      </>
    )
  },
  apito: {
    bg: C,
    art: (
      <M a="shake" o="46 60">
        <M a="pulse" o="22 22">
          <path d="M26 24 L18 12 M40 19 L38 5 M14 36 L2 30" stroke={R} strokeWidth="5" fill={P} />
        </M>
        <path d="M44 30 H96 V52 H77 C80 58 80 62 79 68 C76 84 62 94 46 94 C26 94 12 80 12 62 C12 44 26 30 44 30 Z" fill={T} />
        <path d="M54 30 H68 V42 H54 Z" fill={N} strokeWidth="2.6" />
        <path d="M86 30 V52" strokeWidth="3" fill={P} />
        <circle cx="45" cy="63" r="24" fill={C} strokeWidth="2.8" />
        <Eyes x={45} y={58} gap={19} s={0.92} />
        <Mouth x={45} y={73} s={0.86} k="susto" a="shout" />
        <path d="M14 78 C6 82 4 92 8 100" strokeWidth="4" stroke={R} fill={P} />
      </M>
    )
  },
  'cartao-vermelho': {
    bg: T,
    art: (
      <M a="raise" o="50 104">
        <g transform="rotate(-7 50 50)">
          <path d="M22 9 C22 6 24 4 27 4 H73 C76 4 78 6 78 9 V74 C78 77 76 79 73 79 H27 C24 79 22 77 22 74 Z" fill={R} />
          <path d="M29 20 V12 H37" stroke={C} strokeWidth="3" fill={P} />
          <Brows y={24} w={5} tilt={4} />
          <Eyes y={37} gap={22} ball />
          <Mouth y={57} s={1.1} k="susto" a="shout" />
        </g>
        <path d="M40 106 V96 C30 92 28 84 33 80 C36 76 42 78 44 82 L44 74 C44 67 53 67 53 74 V80 C60 78 72 80 71 88 C71 96 64 98 62 106 Z" fill={C} />
        <path d="M54 86 H62 M54 92 H61" strokeWidth="2.4" fill={P} />
      </M>
    )
  },
  'chinelo-voador': {
    bg: R,
    art: (
      <M a="punch" o="50 80">
        <path d="M8 74 L20 66 M4 56 L16 52 M16 90 L26 80" stroke={C} strokeWidth="4.4" fill={P} />
        <g transform="rotate(24 54 50)">
          <path d="M54 2 C72 2 80 16 78 34 C77 46 74 54 74 68 C74 86 68 98 54 98 C40 98 34 86 34 68 C34 54 31 46 30 34 C28 16 36 2 54 2 Z" fill={N} />
          <path d="M54 7 C68 7 74 18 73 33 C72 46 69 54 69 68 C69 84 64 93 54 93 C44 93 39 84 39 68 C39 54 36 46 35 33 C34 18 40 7 54 7 Z" fill={A} strokeWidth="2" />
          <g transform="translate(4 14)">
            <Brows y={39} w={4.4} tilt={3} />
          </g>
          <Eyes x={54} y={63} gap={17} s={0.82} skin={A} />
          <Mouth x={54} y={79} s={0.76} k="serio" />
          <path d="M54 16 C46 24 36 32 34 48 L41 50 C42 38 48 32 54 27 C60 32 66 38 67 50 L74 48 C72 32 62 24 54 16 Z" fill={T} />
          <circle cx="54" cy="17" r="4" fill={C} strokeWidth="2.6" />
        </g>
      </M>
    )
  },
  pandeiro: {
    bg: R,
    art: (
      <M a="shake" o="50 50">
        <circle cx="50" cy="51" r="43" fill={T} />
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <g key={r} transform={`rotate(${r} 50 51)`}>
            <ellipse cx="50" cy="13" rx="9" ry="3.6" fill={N} strokeWidth="1" />
            <M a="press" o="50 13"><ellipse cx="50" cy="13" rx="6.4" ry="5.6" fill={A} strokeWidth="2.6" /></M>
          </g>
        ))}
        <circle cx="50" cy="51" r="31" fill={C} />
        <Eyes y={46} gap={23} s={1.1} />
        <Mouth y={63} s={1.12} k="aberta" />
      </M>
    )
  },
  'caixa-de-som': {
    bg: C,
    art: (
      <>
        <M a="pulse" o="50 50">
          <path d="M10 34 C5 44 5 58 10 68 M90 34 C95 44 95 58 90 68" stroke={R} strokeWidth="5" fill={P} />
        </M>
        <M a="bounce" o="50 96">
          <path d="M30 8 C30 0 70 0 70 8" strokeWidth="6" fill={P} />
          <rect x="19" y="8" width="62" height="86" rx="5" fill={T} />
          <circle cx="36" cy="30" r="12" fill={C} strokeWidth="3" />
          <circle cx="64" cy="30" r="12" fill={C} strokeWidth="3" />
          <M a="look" o="50 30"><Eyes y={30} gap={28} s={0.96} /></M>
          <circle cx="50" cy="67" r="22" fill={N} />
          <M a="press" o="50 67">
            <circle cx="50" cy="67" r="15.4" fill={R} stroke={C} strokeWidth="2.6" />
            <circle cx="50" cy="67" r="5" fill={N} strokeWidth="1" />
          </M>
        </M>
      </>
    )
  },
  'ventilador-no-tres': {
    bg: C,
    art: (
      <>
        <path d="M50 78 V94" strokeWidth="12" fill={P} />
        <path d="M24 104 C24 94 36 91 50 91 C64 91 76 94 76 104 Z" fill={R} />
        <M a="no" o="50 90">
          <circle cx="50" cy="44" r="39" fill={T} />
          <M a="spin" o="50 44">
            {[0, 90, 180, 270].map((r) => (
              <path key={r} transform={`rotate(${r} 50 44)`} d="M50 44 C40 34 38 18 46 10 C58 8 66 18 60 30 C58 36 54 40 50 44 Z" fill={C} strokeWidth="2.8" />
            ))}
          </M>
          <circle cx="50" cy="44" r="39" fill={P} />
          <circle cx="50" cy="45" r="21" fill={R} />
          <Eyes y={41} gap={18} ball s={0.78} />
          <Mouth y={56} s={0.76} k="o" />
        </M>
      </>
    )
  },
  'fita-cassete': {
    bg: T,
    art: (
      <M a="bounce" o="50 82">
        <path d="M6 24 C6 20 8 18 12 18 H88 C92 18 94 20 94 24 V78 C94 82 92 84 88 84 H12 C8 84 6 82 6 78 Z" fill={R} />
        <path d="M14 25 H86 V67 H14 Z" fill={C} strokeWidth="2.8" />
        <path d="M14 31.6 H86" stroke={A} strokeWidth="5" fill={P} />
        {[32, 68].map((x) => (
          <g key={x}>
            <circle cx={x} cy="48" r="13" fill={N} />
            <M a="spin" o={`${x} 48`}>
              <circle cx={x} cy="48" r="9.4" fill={C} strokeWidth="1" />
              <path d={`M${x} 38 V43 M${x} 53 V58 M${x - 10} 48 H${x - 5} M${x + 5} 48 H${x + 10}`} strokeWidth="2.6" fill={P} />
            </M>
            <circle cx={x} cy="48" r="4.6" fill={N} strokeWidth="1" />
          </g>
        ))}
        <Mouth y={59} s={0.7} k="aberta" />
        <path d="M26 84 L31 72 H69 L74 84 Z" fill={A} strokeWidth="2.8" />
        <path d="M40 78 H41 M59 78 H60" strokeWidth="4" fill={P} />
      </M>
    )
  },
  'bomba-relogio': {
    bg: R,
    art: (
      <M a="jiggle" o="46 92">
        <path d="M66 24 C72 12 82 14 84 22" strokeWidth="8" fill={P} />
        <path d="M66 24 C72 12 82 14 84 22" stroke={C} strokeWidth="3" fill={P} />
        <M a="flame" o="85 24">
          <path d="M85 8 L88 17 L97 14 L92 22 L100 27 L91 29 L92 38 L85 32 L77 37 L79 28 L71 24 L80 20 L77 12 Z" fill={A} strokeWidth="2.6" />
        </M>
        <path d="M54 20 L70 30 L64 40 L48 30 Z" fill={T} />
        <circle cx="45" cy="60" r="35" fill={N} />
        <path d="M20 50 C23 41 28 36 35 33" stroke={C} strokeWidth="4" fill={P} />
        <Eyes x={45} y={56} gap={24} ball s={1.02} />
        <Mouth x={45} y={77} s={0.94} k="dentes" />
      </M>
    )
  }
};
