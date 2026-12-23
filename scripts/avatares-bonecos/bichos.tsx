import React from 'react';
import { Brows } from './bancada';
import { A, type AvatarDrawing, C, Eyes, M, Mouth, N, R, Star, T } from './kit';

/** Bichos e lendas do Brasil. */
const P = 'none';

export const BICHOS: Record<string, AvatarDrawing> = {
  'vira-lata-caramelo': {
    bg: T,
    art: (
      <M a="tilt" o="50 88">
        <path d="M28 78 C40 90 60 90 72 78 L76 90 C60 102 40 102 24 90 Z" fill={R} />
        <path d="M25 44 C25 24 36 15 50 15 C64 15 75 24 75 44 C80 56 77 70 67 78 C58 85 42 85 33 78 C23 70 20 56 25 44 Z" fill={A} />
        <M a="wag" o="28 28">
          <path d="M34 20 C22 14 9 26 8 44 C8 58 18 62 24 52 C27 45 27 34 34 20 Z" fill={C} />
        </M>
        <path d="M66 20 C70 6 86 4 91 14 C94 22 86 26 82 24 C82 34 78 36 74 34 Z" fill={C} />
        <path d="M53 30 C62 26 72 32 72 44 C72 54 62 57 55 52 Z" fill={C} stroke={P} />
        <Eyes y={43} gap={22} skin={C} />
        <path d="M31 66 C31 57 40 54 50 54 C60 54 69 57 69 66 C69 76 60 82 50 82 C40 82 31 76 31 66 Z" fill={C} strokeWidth="2.6" />
        <M a="talk" o="50 68">
          <path d="M40 68 C45 71 55 71 60 68 C60 80 57 88 50 88 C43 88 40 80 40 68 Z" fill={R} strokeWidth="2.8" />
          <path d="M50 72 V80" strokeWidth="2.2" fill={P} />
        </M>
        <path d="M43 55 C43 51 57 51 57 55 C57 59 53 62 50 62 C47 62 43 59 43 55 Z" fill={N} strokeWidth="2" />
      </M>
    )
  },
  'onca-pintada': {
    bg: R,
    art: (
      <M a="nod" o="50 88">
        <path d="M30 28 C20 28 12 20 17 11 C24 4 36 8 38 18 Z M70 28 C80 28 88 20 83 11 C76 4 64 8 62 18 Z" fill={A} />
        <path d="M26 21 C21 19 20 15 23 13 C27 11 30 13 31 16 Z M74 21 C79 19 80 15 77 13 C73 11 70 13 69 16 Z" fill={N} stroke={P} />
        <path d="M18 50 C16 28 32 14 50 14 C68 14 84 28 82 50 C88 64 74 88 50 88 C26 88 12 64 18 50 Z" fill={A} />
        <g fill={N} stroke={P}>
          <path d="M44 19 H56 L53 25 H47 Z M38 27 C41 25 45 27 44 31 C41 33 37 31 38 27 Z M62 27 C59 25 55 27 56 31 C59 33 63 31 62 27 Z" />
          <path d="M20 44 L29 47 L21 51 Z M80 44 L71 47 L79 51 Z M19 59 L28 59 L22 65 Z M81 59 L72 59 L78 65 Z M26 72 L33 69 L31 77 Z M74 72 L67 69 L69 77 Z" />
        </g>
        <Brows y={37} w={4.4} tilt={2} />
        <Eyes y={47} gap={24} ball s={0.86} />
        <path d="M50 61 C44 55 29 59 30 70 C31 80 42 84 50 84 C58 84 69 80 70 70 C71 59 56 55 50 61 Z" fill={C} strokeWidth="2.8" />
        <path d="M43 57 C46 55 54 55 57 57 C56 62 53 64 50 64 C47 64 44 62 43 57 Z" fill={R} strokeWidth="2.6" />
        <Mouth y={73} s={0.86} k="dentes" />
      </M>
    )
  },
  jacare: {
    bg: R,
    art: (
      <>
        <M a="jaw" o="50 66">
          <path d="M15 64 C14 84 28 95 50 95 C72 95 86 84 85 64 Z" fill={R} />
          <path d="M24 90 L30 78 L37 93 M44 95 L50 83 L56 95 M63 93 L70 78 L76 90" fill={C} strokeWidth="2.6" />
          <path d="M13 66 C13 88 28 97 50 97 C72 97 87 88 87 66 L82 70 C80 84 68 90 50 90 C32 90 20 84 18 70 Z" fill={T} />
        </M>
        <M a="lift" o="50 60">
          <path d="M22 70 L27 81 L33 72 L39 83 L45 73 L50 84 L55 73 L61 83 L67 72 L73 81 L78 70 Z" fill={C} strokeWidth="2.6" />
          <circle cx="33" cy="27" r="15" fill={T} />
          <circle cx="67" cy="27" r="15" fill={T} />
          <path d="M22 36 C30 30 70 30 78 36 C82 46 92 54 90 68 C80 76 66 73 50 73 C34 73 20 76 10 68 C8 54 18 46 22 36 Z" fill={T} />
          <Eyes y={27} gap={34} ball s={1} />
          <path d="M40 55 C41 51 45 51 46 54 M60 55 C59 51 55 51 54 54" strokeWidth="3.2" fill={P} />
          <path d="M26 58 L27 58 M74 58 L73 58 M32 64 L33 64 M68 64 L67 64" strokeWidth="3.6" fill={P} />
          <path d="M42 40 H58 M45 45 H55" strokeWidth="2.4" fill={P} />
        </M>
      </>
    )
  },
  tucano: {
    bg: T,
    art: (
      <M a="tilt" o="40 100">
        <path d="M14 106 C10 74 8 24 40 18 C60 15 68 30 66 48 C66 66 72 84 70 106 Z" fill={N} />
        <path d="M34 60 C44 54 60 60 61 74 C62 88 60 98 58 106 H30 C24 90 26 68 34 60 Z" fill={C} strokeWidth="2" />
        <path d="M27 40 C27 29 36 24 45 25 C56 26 61 34 60 45 C59 57 50 60 42 58 C32 56 27 50 27 40 Z" fill={A} strokeWidth="2" />
        <M a="jaw" o="54 56">
          <path d="M52 56 C64 57 78 60 88 70 C76 80 58 76 50 66 Z" fill={R} />
        </M>
        <path d="M50 34 C66 22 96 24 98 48 C99 62 96 74 90 76 C89 66 82 60 52 58 C48 50 47 42 50 34 Z" fill={A} />
        <path d="M83 30 C94 34 99 44 98 54 C97.6 66 95 74 90 76 C89.4 70 87 66 83 63.6 C87 54 87 40 83 30 Z" fill={N} strokeWidth="2" />
        <path d="M58 40 C64 35 70 34 75 35" stroke={C} strokeWidth="3" fill={P} />
        <Eyes x={39} y={40} gap={0} ball s={0.9} />
      </M>
    )
  },
  'bicho-preguica': {
    bg: T,
    art: (
      <>
        <path d="M8 15 C32 10 68 20 92 13" strokeWidth="13" fill={P} />
        <path d="M8 15 C32 10 68 20 92 13" stroke={A} strokeWidth="6" fill={P} />
        <M a="sway" o="50 14">
          <path d="M28 60 C10 50 10 26 17 10 M72 60 C90 50 90 26 83 10" strokeWidth="19" fill={P} />
          <path d="M28 60 C10 50 10 26 17 10 M72 60 C90 50 90 26 83 10" stroke={C} strokeWidth="12.4" fill={P} />
          <path d="M12 8 V21 M18 6 V20 M24 8 V20 M88 8 V21 M82 6 V20 M76 8 V20" strokeWidth="3.6" fill={P} />
          <path d="M20 58 C20 38 34 28 50 28 C66 28 80 38 80 58 C80 80 66 92 50 92 C34 92 20 80 20 58 Z" fill={C} />
          <path d="M41 29 L45 38 L50 27 L55 38 L59 29" fill={N} strokeWidth="2.6" />
          <path d="M44 50 C36 46 26 54 25 64 C30 68 42 64 46 58 Z M56 50 C64 46 74 54 75 64 C70 68 58 64 54 58 Z" fill={N} strokeWidth="2" />
          <M a="blink" o="50 56">
            <path d="M34 55 H44 C44 62 34 62 34 55 Z M56 55 H66 C66 62 56 62 56 55 Z" fill={C} stroke={P} />
          </M>
          <path d="M44 65 C44 61 56 61 56 65 C56 69 53 71 50 71 C47 71 44 69 44 65 Z" fill={N} strokeWidth="2" />
          <Mouth y={77} s={1.06} k="sorriso" />
        </M>
      </>
    )
  },
  'mico-leao': {
    bg: R,
    art: (
      <M a="jiggle" o="50 60">
        <path d="M50 4 L57 13 L67 7 L69 18 L81 16 L79 28 L91 31 L85 41 L95 49 L86 56 L93 67 L82 70 L85 82 L73 82 L71 94 L60 89 L50 98 L40 89 L29 94 L27 82 L15 82 L18 70 L7 67 L14 56 L5 49 L15 41 L9 31 L21 28 L19 16 L31 18 L33 7 L43 13 Z" fill={A} />
        <path d="M50 34 C42 26 27 31 27 46 C27 56 33 60 34 68 C36 78 42 82 50 82 C58 82 64 78 66 68 C67 60 73 56 73 46 C73 31 58 26 50 34 Z" fill={C} />
        <path d="M50 12 V24 M38 15 L42 26 M62 15 L58 26" strokeWidth="2.6" fill={P} />
        <Eyes y={47} gap={23} ball s={0.96} />
        <path d="M46 60 H47 M53 60 H54" strokeWidth="3.4" fill={P} />
        <Mouth y={71} s={0.94} k="o" />
      </M>
    )
  },
  coruja: {
    bg: C,
    art: (
      <M a="tilt" o="50 92">
        <path d="M16 12 C26 20 36 20 50 20 C64 20 74 20 84 12 C88 30 88 60 84 74 C80 90 66 96 50 96 C34 96 20 90 16 74 C12 60 12 30 16 12 Z" fill={T} />
        <path d="M31 70 C36 62 64 62 69 70 C70 84 62 92 50 92 C38 92 30 84 31 70 Z" fill={C} strokeWidth="2.6" />
        <path d="M40 75 L44 79 L48 75 M52 75 L56 79 L60 75 M46 84 L50 88 L54 84" strokeWidth="2.4" fill={P} />
        <M a="wag" o="16 56"><path d="M14 48 C4 60 4 76 14 86 C24 78 26 60 14 48 Z" fill={R} /></M>
        <path d="M86 48 C96 60 96 76 86 86 C76 78 74 60 86 48 Z" fill={R} />
        <circle cx="32" cy="42" r="18" fill={C} />
        <circle cx="68" cy="42" r="18" fill={C} />
        <M a="look" o="50 42">
          <Eyes y={42} gap={36} s={1.5} />
        </M>
        <path d="M50 46 L58 54 L50 66 L42 54 Z" fill={A} />
      </M>
    )
  },
  'galo-cantor': {
    bg: T,
    art: (
      <M a="nod" o="46 96">
        <path d="M30 26 C22 18 26 8 34 10 C34 2 46 0 49 8 C54 0 66 4 65 13 C74 12 76 22 69 28 Z" fill={R} />
        <path d="M27 46 C26 28 36 20 49 20 C62 20 70 30 69 44 C69 56 72 62 78 72 L70 74 L76 88 L66 86 L68 106 H20 L21 88 L10 90 L18 74 L10 74 C20 64 27 58 27 46 Z" fill={C} />
        <M a="jaw" o="60 54">
          <path d="M58 58 C70 60 78 64 84 72 C74 78 62 74 56 66 Z" fill={A} />
          <path d="M57 68 C64 72 66 84 60 90 C52 90 49 78 52 70 Z" fill={R} />
        </M>
        <path d="M60 36 C74 34 88 40 96 50 C84 56 70 60 58 58 C54 50 55 42 60 36 Z" fill={A} />
        <Eyes x={47} y={38} gap={20} s={1} />
        <Brows y={25} w={3.6} tilt={2} />
        <path d="M30 80 L34 86 L39 80 M42 90 L46 96 L51 90" strokeWidth="2.6" fill={P} />
      </M>
    )
  },
  'boi-bumba': {
    bg: T,
    art: (
      <M a="no" o="50 90">
        <M a="wag" o="16 30">
          <path d="M16 34 C10 48 14 58 8 70 M20 36 C18 50 22 60 18 74" stroke={R} strokeWidth="5" fill={P} />
          <path d="M24 38 C24 50 28 58 26 70" stroke={A} strokeWidth="5" fill={P} />
        </M>
        <M a="wag" o="84 30">
          <path d="M84 34 C90 48 86 58 92 70 M80 36 C82 50 78 60 82 74" stroke={R} strokeWidth="5" fill={P} />
          <path d="M76 38 C76 50 72 58 74 70" stroke={A} strokeWidth="5" fill={P} />
        </M>
        <path d="M32 30 C18 34 4 24 8 4 C14 16 26 18 36 18 Z M68 30 C82 34 96 24 92 4 C86 16 74 18 64 18 Z" fill={C} />
        <path d="M30 26 C36 14 64 14 70 26 C76 40 72 54 70 64 C70 80 62 92 50 92 C38 92 30 80 30 64 C28 54 24 40 30 26 Z" fill={N} />
        <M a="shine" o="50 27"><Star x={50} y={27} r={10} fill={A} /></M>
        <Eyes y={47} gap={24} ball s={0.92} />
        <path d="M28 72 C28 62 38 59 50 59 C62 59 72 62 72 72 C72 86 62 95 50 95 C38 95 28 86 28 72 Z" fill={C} />
        <ellipse cx="42" cy="69" rx="3" ry="4" fill={N} strokeWidth="1" />
        <ellipse cx="58" cy="69" rx="3" ry="4" fill={N} strokeWidth="1" />
        <path d="M45 74 C44 84 56 84 55 74" stroke={A} strokeWidth="3.6" fill={P} />
        <Mouth y={87} s={0.8} k="sorriso" />
      </M>
    )
  },
  'pinguim-friorento': {
    bg: R,
    art: (
      <M a="shake" o="50 80">
        <path d="M12 106 C12 84 20 76 20 50 C20 26 32 12 50 12 C68 12 80 26 80 50 C80 76 88 84 88 106 Z" fill={N} />
        <path d="M50 34 C44 24 28 28 28 44 C28 58 36 70 50 70 C64 70 72 58 72 44 C72 28 56 24 50 34 Z" fill={C} strokeWidth="2" />
        <path d="M30 90 C34 84 66 84 70 90 V106 H30 Z" fill={C} strokeWidth="2" />
        <Eyes y={43} gap={21} s={0.96} />
        <path d="M39 56 C44 50 56 50 61 56 C56 59 44 59 39 56 Z" fill={A} strokeWidth="2.8" />
        <M a="talk" o="50 58"><path d="M42 58 C46 60 54 60 58 58 C57 64 53 66 50 66 C47 66 43 64 42 58 Z" fill={A} strokeWidth="2.8" /></M>
        <path d="M17 72 C36 82 64 82 83 72 L85 84 C64 94 36 94 15 84 Z" fill={T} />
        <M a="wag" o="66 84"><path d="M60 82 L74 80 L79 101 L64 103 Z" fill={T} /><path d="M66 103 V97 M71 102 V96" strokeWidth="2.4" fill={P} /></M>
        <M a="hat" o="50 26">
          <path d="M22 28 C22 12 34 5 50 5 C66 5 78 12 78 28 Z" fill={T} />
          <path d="M18 24 C34 19 66 19 82 24 V33 C66 28 34 28 18 33 Z" fill={C} />
          <circle cx="50" cy="4" r="6" fill={C} strokeWidth="2.8" />
        </M>
      </M>
    )
  },
  curupira: {
    bg: C,
    art: (
      <M a="tilt" o="50 92">
        <M a="flame" o="50 60">
          <path d="M20 62 C6 48 8 32 18 26 C18 34 22 36 25 34 C22 20 30 8 42 2 C40 12 46 16 50 14 C52 8 58 4 64 4 C60 12 68 18 74 32 C78 34 82 30 82 24 C93 32 94 50 80 62 Z" fill={R} />
          <path d="M30 40 C28 30 34 22 40 18 M52 26 C54 22 57 20 60 18 M70 44 C71 40 70 36 68 33" stroke={A} strokeWidth="3" fill={P} />
        </M>
        <path d="M27 54 L6 44 C8 58 14 68 28 68 Z M73 54 L94 44 C92 58 86 68 72 68 Z" fill={T} />
        <path d="M26 52 C26 40 36 36 50 36 C64 36 74 40 74 52 C76 66 74 78 66 85 C58 92 42 92 34 85 C26 78 24 66 26 52 Z" fill={T} />
        <path d="M26 52 C30 42 34 46 38 39 C41 45 46 44 50 37 C54 44 59 45 62 39 C66 46 70 42 74 52 C76 42 68 32 50 32 C32 32 24 42 26 52 Z" fill={R} strokeWidth="2.6" />
        <Eyes y={58} gap={22} ball s={0.96} />
        <path d="M47 69 C49 71 52 71 54 69" strokeWidth="2.8" fill={P} />
        <Mouth y={78} s={0.94} k="dentes" />
        <path d="M31 72 L37 74 M69 72 L63 74" stroke={A} strokeWidth="3" fill={P} />
      </M>
    )
  },
  'mula-sem-cabeca': {
    bg: T,
    art: (
      <>
        <path d="M14 106 C18 88 30 80 32 62 C40 57 60 57 68 62 C70 80 82 88 86 106 Z" fill={N} />
        <path d="M29 74 C40 80 60 80 71 74 L73 82 C60 89 40 89 27 82 Z" fill={A} strokeWidth="2.6" />
        <circle cx="50" cy="86" r="5" fill={C} strokeWidth="2.6" />
        <M a="flame" o="50 66">
          <path d="M30 66 C12 58 12 36 24 26 C24 34 28 38 32 36 C28 20 38 8 50 1 C49 12 56 18 62 24 C66 24 67 20 66 14 C80 26 90 50 70 66 C58 71 42 71 30 66 Z" fill={R} />
          <path d="M35 64 C25 56 28 44 36 38 C38 44 42 44 44 42 C42 32 47 26 52 22 C52 32 60 36 64 42 C71 50 71 58 64 64 C56 68 44 68 35 64 Z" fill={A} strokeWidth="2.6" />
          <Eyes y={49} gap={16} s={0.86} skin={A} />
          <Mouth y={60} s={0.7} k="aberta" />
        </M>
      </>
    )
  },
  'boto-galante': {
    bg: T,
    art: (
      <>
        <path d="M8 106 C10 90 22 84 34 82 H66 C78 84 90 90 92 106 Z" fill={C} />
        <path d="M38 82 L50 104 L62 82 Z" fill={T} strokeWidth="2.6" />
        <M a="tilt" o="50 86">
          <path d="M24 50 C24 30 34 22 50 22 C66 22 76 30 76 50 C76 74 66 86 50 86 C34 86 24 74 24 50 Z" fill={R} />
          <path d="M32 68 C32 56 40 55 50 55 C60 55 68 56 68 68 C68 78 60 82 50 82 C40 82 32 78 32 68 Z" fill={C} strokeWidth="2.8" />
          <Eyes y={45} gap={24} ball s={0.88} winkRight />
          <Mouth y={69} s={1} k="lado" a="smirk" />
          <M a="hat" o="50 30">
            <path d="M28 28 C28 12 34 5 42 7 C46 9 54 9 58 7 C66 5 72 12 72 28 Z" fill={C} />
            <path d="M28 20 C40 24 60 24 72 20 V29 H28 Z" fill={N} strokeWidth="2" />
            <path d="M8 29 C20 24 80 24 92 29 C86 38 70 36 50 36 C30 36 14 38 8 29 Z" fill={C} />
          </M>
        </M>
      </>
    )
  }
};
