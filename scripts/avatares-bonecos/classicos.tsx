import React from 'react';
import type { AvatarDrawing } from './kit';
import { A, C, Eyes, M, Mouth, N, R, Star, T } from './kit';

/**
 * Os 48 avatares de emoji do catalogo antigo, redesenhados no traco dos bonecos do jogo.
 * Cada um tem um gesto proprio (`<M a="...">`).
 */
const P = 'none';

const INVADER = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'];

export const CLASSICOS: Record<string, AvatarDrawing> = {
  // ---------- Fliperama & Cyber ----------
  'invasor': {
    bg: R,
    art: (
      <M a="march" o="50 50">
        <g stroke={P} fill={T}>
          {INVADER.flatMap((row, y) => [...row].map((c, x) => (c === '#' || (y === 3 && c === '.' && x > 1 && x < 9) ? <rect key={`${x}-${y}`} x={6 + x * 8} y={16 + y * 8} width="8.3" height="8.3" /> : null)))}
        </g>
        <Eyes y={44} gap={26} ball s={0.94} />
        <Mouth y={60} s={0.8} k="dentes" />
      </M>
    )
  },
  'joystick': {
    bg: T,
    art: (
      <>
        <M a="wag" o="50 56">
          <path d="M50 58 V26" stroke={N} strokeWidth="11" />
          <path d="M50 58 V26" stroke={C} strokeWidth="4.6" />
          <circle cx="50" cy="20" r="13" fill={R} />
          <path d="M43 17 C44 13.6 46.6 12 49.4 12" stroke={C} strokeWidth="3" fill={P} />
        </M>
        <path d="M14 56 C14 52 17 50 20 50 H80 C83 50 86 52 86 56 V84 C86 88 83 91 79 91 H21 C17 91 14 88 14 84 Z" fill={C} />
        <ellipse cx="50" cy="52" rx="13" ry="4.4" fill={N} />
        <Eyes y={68} gap={24} />
        <Mouth y={80} s={0.8} />
        <M a="press" o="77 60"><circle cx="77" cy="61" r="4.6" fill={A} strokeWidth="2.6" /></M>
        <circle cx="23" cy="61" r="4.6" fill={R} strokeWidth="2.6" />
      </>
    )
  },
  'robo': {
    bg: R,
    art: (
      <M a="tilt" o="50 90">
        <path d="M50 24 V12" strokeWidth="4" fill={P} />
        <M a="press" o="50 11"><circle cx="50" cy="11" r="6" fill={R} /></M>
        <path d="M18 44 H9 V62 H18 M82 44 H91 V62 H82" fill={R} />
        <rect x="18" y="24" width="64" height="58" rx="9" fill={T} />
        <rect x="26" y="33" width="48" height="24" rx="7" fill={N} />
        <Eyes y={45} gap={24} ball s={0.86} />
        <M a="talk" o="50 69">
          <rect x="32" y="63" width="36" height="12" rx="3" fill={C} strokeWidth="3" />
          <path d="M41 63 V75 M50 63 V75 M59 63 V75" strokeWidth="2.6" fill={P} />
        </M>
        <path d="M38 82 V92 M62 82 V92" strokeWidth="7" fill={P} />
      </M>
    )
  },
  'raio': {
    bg: T,
    art: (
      <M a="shake" o="50 50">
        <path d="M58 5 L19 54 H43 L33 95 L82 39 H56 L70 5 Z" fill={A} stroke={C} strokeWidth="3" />
        <Eyes x={50} y={42} gap={17} s={0.92} ball />
        <Mouth x={49} y={57} s={0.72} />
      </M>
    )
  },
  'disco-voador': {
    bg: R,
    art: (
      <M a="hover" o="50 46">
        <M a="pulse" o="50 60"><path d="M36 60 L22 98 H78 L64 60 Z" fill={A} stroke={P} /></M>
        <path d="M27 46 C27 22 37 10 50 10 C63 10 73 22 73 46 Z" fill={C} stroke={C} />
        <path d="M27 46 C27 22 37 10 50 10 C63 10 73 22 73 46 Z" fill={C} />
        <Eyes y={31} gap={20} s={0.98} />
        <Mouth y={42.6} s={0.56} k="sorriso" />
        <path d="M6 57 C10 45 30 43 50 43 C70 43 90 45 94 57 C90 68 70 71 50 71 C30 71 10 68 6 57 Z" fill={T} stroke={C} strokeWidth="2.6" />
        {[20, 35, 50, 65, 80].map((x, i) => <circle key={x} cx={x} cy={i % 4 === 0 ? 57 : 60} r="4" fill={i % 2 ? A : R} strokeWidth="2.4" />)}
      </M>
    )
  },
  'disquete': {
    bg: R,
    art: (
      <M a="tilt" o="50 90">
        <path d="M14 12 H76 L87 23 V88 H14 Z" fill={T} />
        <M a="slide" o="50 20">
          <rect x="29" y="12" width="40" height="22" fill={C} />
          <rect x="54" y="16" width="8" height="14" fill={N} stroke={P} />
        </M>
        <rect x="22" y="43" width="57" height="45" fill={C} />
        <path d="M22 50 H79" stroke={R} strokeWidth="3.6" />
        <Eyes y={62} gap={21} s={0.9} />
        <Mouth y={74.6} s={0.74} />
      </M>
    )
  },
  'pager': {
    bg: T,
    art: (
      <M a="shake" o="50 50">
        <path d="M15 28 C15 23 18 20 23 20 H77 C82 20 85 23 85 28 V74 C85 79 82 82 77 82 H23 C18 82 15 79 15 74 Z" fill={R} />
        <rect x="23" y="28" width="54" height="29" rx="4" fill={T} />
        <Eyes y={42.4} gap={24} ball s={0.94} />
        <Mouth y={69} s={0.8} k="sorriso" />
        <circle cx="28" cy="69" r="5" fill={C} strokeWidth="2.6" />
        <circle cx="72" cy="69" r="5" fill={C} strokeWidth="2.6" />
        <M a="pulse" o="50 50"><path d="M8 36 V64 M92 36 V64" strokeWidth="4" fill={P} /></M>
      </M>
    )
  },
  'gamepad': {
    bg: R,
    art: (
      <M a="tilt" o="50 60">
        <path d="M50 27 C50 16 60 18 60 9" fill={P} strokeWidth="4" />
        <path d="M27 27 H73 C86 27 92 42 94 62 C95 76 90 82 84 82 C77 82 73 72 67 68 H33 C27 72 23 82 16 82 C10 82 5 76 6 62 C8 42 14 27 27 27 Z" fill={C} />
        <path d="M20 40 H26 V46 H32 V52 H26 V58 H20 V52 H14 V46 H20 Z" fill={N} strokeWidth="1" />
        <M a="press" o="80 49">
          <circle cx="80" cy="43" r="4.4" fill={R} strokeWidth="2.4" />
          <circle cx="75" cy="54" r="4.4" fill={T} strokeWidth="2.4" />
        </M>
        <Eyes y={43} gap={17} s={0.94} />
        <Mouth y={57.6} s={0.8} />
      </M>
    )
  },
  'orbe': {
    bg: C,
    art: (
      <>
        <path d="M27 78 H73 L81 94 H19 Z" fill={R} stroke={C} strokeWidth="2.4" />
        <M a="pulse" o="50 46"><circle cx="50" cy="45" r="39.4" fill={P} stroke={R} strokeWidth="3" strokeDasharray="3 8" /></M>
        <circle cx="50" cy="45" r="34" fill={T} stroke={C} strokeWidth="2.6" />
        <path d="M25 42 C26 30 33 22 43 19" stroke={C} strokeWidth="5" fill={P} />
        <M a="look" o="50 45"><Eyes y={43} gap={23} ball s={1.02} /></M>
        <Mouth y={62} s={0.72} k="o" />
      </>
    )
  },
  'oculos-escuros': {
    bg: R,
    art: (
      <>
        <circle cx="50" cy="52" r="38" fill={C} />
        <Eyes y={45} gap={26} s={1.05} />
        <Mouth y={73} s={1.1} k="lado" a="smirk" />
        <M a="glasses" o="50 44">
          <path d="M8 35 H92 L89 42 C88 56 81 60 72 60 C61 60 56 54 54 43 H46 C44 54 39 60 28 60 C19 60 12 56 11 42 Z" fill={N} />
          <path d="M19 42 L27 54 M27 41 L34 52 M62 42 L70 54 M70 41 L77 52" stroke={T} strokeWidth="3.4" fill={P} />
        </M>
      </>
    )
  },
  'foguete': {
    bg: T,
    art: (
      <M a="lift" o="50 60">
        <M a="flame" o="50 78">
          <path d="M37 76 C35 88 45 90 50 99 C55 90 65 88 63 76 Z" fill={A} stroke={P} />
          <path d="M44 76 C43 84 48 86 50 91 C52 86 57 84 56 76 Z" fill={R} stroke={P} />
        </M>
        <path d="M31 50 C20 56 16 66 17 80 L34 72 M69 50 C80 56 84 66 83 80 L66 72" fill={R} stroke={C} strokeWidth="2.6" />
        <path d="M50 3 C66 14 72 32 72 50 C72 62 69 72 65 79 H35 C31 72 28 62 28 50 C28 32 34 14 50 3 Z" fill={C} />
        <path d="M50 3 C58 8.6 63.4 16 67 25 H33 C36.6 16 42 8.6 50 3 Z" fill={R} />
        <Eyes y={43} gap={18} />
        <Mouth y={60} s={0.9} />
      </M>
    )
  },
  'cd-rom': {
    bg: R,
    art: (
      <>
        <circle cx="50" cy="50" r="42" fill={C} />
        <M a="spin" o="50 50">
          {[0, 90, 180, 270].map((a, i) => <path key={a} transform={`rotate(${a + 20} 50 50)`} d="M50 50 L50 10 A40 40 0 0 1 73 17.4 Z" fill={i % 2 ? A : T} stroke={P} />)}
        </M>
        <circle cx="50" cy="50" r="42" fill={P} />
        <circle cx="50" cy="50" r="24" fill={C} />
        <Eyes y={45} gap={17} s={0.86} />
        <Mouth y={59.6} s={0.76} />
      </>
    )
  },

  // ---------- Feras & Mascotes ----------
  'leao': {
    bg: T,
    art: (
      <>
        <M a="jiggle" o="50 52">
          <path d={Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; const r = i % 2 ? 36 : 46; return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(51 + Math.sin(a) * r).toFixed(1)}`; }).join(' ') + ' Z'} fill={R} />
        </M>
        <circle cx="25" cy="29" r="8" fill={A} />
        <circle cx="75" cy="29" r="8" fill={A} />
        <path d="M22 50 C22 31 34 23 50 23 C66 23 78 31 78 50 C78 69 66 80 50 80 C34 80 22 69 22 50 Z" fill={A} />
        <Eyes y={45} gap={23} ball s={0.96} />
        <path d="M34 65 C34 56 42 54 50 58 C58 54 66 56 66 65 C66 74 58 78 50 78 C42 78 34 74 34 65 Z" fill={C} strokeWidth="2.6" />
        <path d="M43.4 55 H56.6 L50 62 Z" fill={N} strokeWidth="2" />
        <Mouth y={69} s={0.66} a="shout" />
      </>
    )
  },
  'tigre': {
    bg: R,
    art: (
      <M a="tilt" o="50 86">
        <path d="M18 36 C10 18 20 10 34 20 M82 36 C90 18 80 10 66 20" fill={A} />
        <path d="M14 53 C14 30 30 18 50 18 C70 18 86 30 86 53 C86 74 70 88 50 88 C30 88 14 74 14 53 Z" fill={A} />
        <path d="M50 19 V32 M40 20 L42 30 M60 20 L58 30 M15 48 L27 51 M15 60 L27 60 M85 48 L73 51 M85 60 L73 60" strokeWidth="5" fill={P} />
        <Eyes y={47} gap={25} ball />
        <path d="M31 68 C31 58 41 56 50 61 C59 56 69 58 69 68 C69 78 60 84 50 84 C40 84 31 78 31 68 Z" fill={C} strokeWidth="2.6" />
        <path d="M43 58 H57 L50 65.6 Z" fill={R} strokeWidth="2.4" />
        <Mouth y={73.6} s={0.72} k="dentes" />
      </M>
    )
  },
  'raposa': {
    bg: T,
    art: (
      <M a="tilt" o="50 88">
        <path d="M14 46 L15 8 L42 26 M86 46 L85 8 L58 26" fill={R} />
        <path d="M20 32 L20.6 18 L31 25 M80 32 L79.4 18 L69 25" fill={N} strokeWidth="1" />
        <path d="M12 46 C22 26 36 22 50 22 C64 22 78 26 88 46 C84 66 66 82 50 93 C34 82 16 66 12 46 Z" fill={R} />
        <path d="M12 46 C24 48 36 54 44 68 L50 74 L56 68 C64 54 76 48 88 46 C84 66 66 82 50 93 C34 82 16 66 12 46 Z" fill={C} strokeWidth="2.6" />
        <Eyes y={48} gap={27} ball s={0.96} />
        <ellipse cx="50" cy="73" rx="6" ry="4.6" fill={N} />
        <Mouth y={82} s={0.62} k="lado" a="smirk" />
      </M>
    )
  },
  'panda': {
    bg: T,
    art: (
      <M a="sleep" o="50 88">
        <circle cx="21" cy="24" r="13" fill={N} />
        <circle cx="79" cy="24" r="13" fill={N} />
        <path d="M11 54 C11 31 28 18 50 18 C72 18 89 31 89 54 C89 76 72 89 50 89 C28 89 11 76 11 54 Z" fill={C} />
        <ellipse cx="33" cy="50" rx="13" ry="15.6" fill={N} transform="rotate(22 33 50)" />
        <ellipse cx="67" cy="50" rx="13" ry="15.6" fill={N} transform="rotate(-22 67 50)" />
        <Eyes y={50} gap={32} ball s={0.86} />
        <path d="M44 62 H56 L50 68 Z" fill={N} strokeWidth="2.4" />
        <Mouth y={76} s={0.86} k="sorriso" />
      </M>
    )
  },
  'sapo': {
    bg: R,
    art: (
      <M a="hop" o="50 90">
        <circle cx="28" cy="30" r="17" fill={T} />
        <circle cx="72" cy="30" r="17" fill={T} />
        <path d="M8 62 C8 42 26 34 50 34 C74 34 92 42 92 62 C92 80 74 90 50 90 C26 90 8 80 8 62 Z" fill={T} />
        <Eyes y={30} gap={44} ball s={1.16} />
        <path d="M46 52 V54.6 M54 52 V54.6" strokeWidth="3.6" />
        <M a="talk" o="50 62">
          <path d="M19 61 C36 67 64 67 81 61 C78 77 64 83 50 83 C36 83 22 77 19 61 Z" fill={N} strokeWidth="2.6" />
          <path d="M36 77 C40 70 60 70 64 77 C56 81.6 44 81.6 36 77 Z" fill={R} stroke={P} />
        </M>
      </M>
    )
  },
  'polvo': {
    bg: T,
    art: (
      <>
        <M a="sway" o="50 56">
          <path d="M24 60 C24 76 8 72 9 84 C10 92 20 91 21 85 M38 66 C38 82 27 82 29 91 C31 97 40 95 40 89 M62 66 C62 82 73 82 71 91 C69 97 60 95 60 89 M76 60 C76 76 92 72 91 84 C90 92 80 91 79 85" fill={P} stroke={N} strokeWidth="13" />
          <path d="M24 60 C24 76 8 72 9 84 C10 92 20 91 21 85 M38 66 C38 82 27 82 29 91 C31 97 40 95 40 89 M62 66 C62 82 73 82 71 91 C69 97 60 95 60 89 M76 60 C76 76 92 72 91 84 C90 92 80 91 79 85" fill={P} stroke={R} strokeWidth="6.6" />
        </M>
        <path d="M17 45 C17 21 32 8 50 8 C68 8 83 21 83 45 C83 60 78 72 66 72 H34 C22 72 17 60 17 45 Z" fill={R} />
        <path d="M27 34 C29 25 34 20 41 17" stroke={C} strokeWidth="4" fill={P} />
        <Eyes y={43} gap={24} ball s={1.06} />
        <Mouth y={62} s={0.74} k="lado" a="smirk" />
      </>
    )
  },
  't-rex': {
    bg: C,
    art: (
      <M a="nod" o="30 90">
        <path d="M16 100 V48 C16 26 28 12 48 12 H72 C84 12 92 20 92 32 V44 C92 50 88 53 82 53 H58 V100 Z" fill={T} />
        <path d="M16 44 L6 50 L16 58 L6 65 L16 72 L6 80 L16 87" fill={R} />
        <M a="jaw" o="58 56">
          <path d="M56 58 H82 C86 58 88 61 87 65 C86 70 82 72 76 72 H56 Z" fill={T} />
        </M>
        <path d="M60 53 L63.4 60 L67 53 L70.4 60 L74 53 L77.4 60 L81 53" fill={C} strokeWidth="2.4" />
        <circle cx="84" cy="26" r="2.4" fill={N} stroke={P} />
        <Eyes x={55} y={31} gap={20} ball s={0.98} />
        <path d="M56 78 H68 C74 78 76 84 72 87 L75 91 M71 87 L69 92" fill={P} stroke={N} strokeWidth="10" /><path d="M54 78 H68 C74 78 76 84 72 87 L75 91 M71 87 L69 92" fill={P} stroke={T} strokeWidth="4" />
      </M>
    )
  },
  'unicornio': {
    bg: R,
    art: (
      <M a="nod" o="50 92">
        <path d="M20 40 C6 44 4 62 14 70 C6 78 12 92 24 92 L40 60 Z" fill={T} />
        <path d="M27 30 L25 13 L39 22 M75 30 L79 14 L65 22" fill={C} />
        <path d="M22 44 C22 28 35 20 52 20 C69 20 79 29 79 44 C79 54 76 60 76 68 C76 82 66 90 52 90 C38 90 28 82 28 68 C28 60 22 54 22 44 Z" fill={C} />
        <M a="jiggle" o="46 22">
          <path d="M30 40 C24 26 34 14 46 18 C56 12 64 20 60 29 C52 26 44 30 42 38 C38 34 32 36 30 40 Z" fill={A} />
        </M>
        <path d="M47 29 L56 1 L64 29 C58 32 52 32 47 29 Z" fill={C} />
        <path d="M50.4 18 L60 14.6 M48.6 25.4 L62 21" strokeWidth="2.4" />
        <Eyes x={52} y={49} gap={24} />
        <path d="M30 70 C38 65 66 65 74 70" strokeWidth="2.6" fill={P} />
        <path d="M43 73 V76 M61 73 V76" strokeWidth="3.6" />
        <Mouth x={52} y={82} s={0.62} k="sorriso" />
      </M>
    )
  },
  'dragao': {
    bg: T,
    art: (
      <>
        <M a="flame" o="50 78">
          <path d="M34 76 C28 90 42 92 50 101 C58 92 72 90 66 76 Z" fill={C} stroke={P} />
          <path d="M43 76 C41 86 48 88 50 94 C52 88 59 86 57 76 Z" fill={R} stroke={P} />
        </M>
        <path d="M30 26 C22 20 20 12 22 4 C30 6 38 12 41 21 M70 26 C78 20 80 12 78 4 C70 6 62 12 59 21" fill={C} />
        <path d="M22 44 L5 36 L14 54 L6 66 L24 62 M78 44 L95 36 L86 54 L94 66 L76 62" fill={T} stroke={C} strokeWidth="2.4" />
        <path d="M20 44 C20 28 32 19 50 19 C68 19 80 28 80 44 C80 54 74 58 74 66 C74 76 64 82 50 82 C36 82 26 76 26 66 C26 58 20 54 20 44 Z" fill={R} stroke={C} strokeWidth="2.6" />
        <Eyes y={42} gap={26} ball />
        <path d="M26 33 L43 38 M74 33 L57 38" strokeWidth="5" />
        <circle cx="43" cy="58" r="2.6" fill={N} stroke={P} />
        <circle cx="57" cy="58" r="2.6" fill={N} stroke={P} />
        <Mouth y={70.6} s={1.04} k="dentes" />
      </>
    )
  },
  'tubarao': {
    bg: T,
    art: (
      <M a="lift" o="50 80">
        <path d="M46 24 C48 12 56 5 68 3 C64 12 66 20 70 28 Z" fill={N} stroke={C} strokeWidth="2.4" />
        <path d="M10 98 C8 60 24 20 50 20 C76 20 92 60 90 98 Z" fill={N} stroke={C} strokeWidth="2.6" />
        <path d="M20 98 C18 74 30 52 50 52 C70 52 82 74 80 98 Z" fill={C} strokeWidth="1" />
        <Eyes y={43} gap={29} ball s={1.02} />
        <M a="jaw" o="50 62">
          <path d="M27 68 C38 59 62 59 73 68 C72 82 62 90 50 90 C38 90 28 82 27 68 Z" fill={R} />
          <path d="M28 68 L33 75 L38 63.6 L44 73 L50 62 L56 73 L62 63.6 L67 75 L72 68 C62 59 38 59 28 68 Z" fill="#fff" strokeWidth="2.2" />
        </M>
      </M>
    )
  },
  'falcao': {
    bg: R,
    art: (
      <M a="nod" o="50 92">
        <path d="M14 104 C14 84 24 74 50 74 C76 74 86 84 86 104 Z" fill={N} />
        <path d="M18 50 C16 26 30 10 52 10 C74 10 84 26 82 48 C82 60 86 68 90 74 L79 74 L80 83 L68 77 L62 87 L52 78 L42 87 L34 77 L22 83 L23 73 L11 73 C16 67 18 60 18 50 Z" fill={C} />
        <Eyes y={42} gap={29} ball s={0.98} />
        <path d="M24 28 L43 36 M76 28 L57 36" strokeWidth="5.6" />
        <path d="M37 53 C40 45 60 45 63 53 C63 62 58 74 50 78 C52 70 48 66 43 64 C38 62 36.4 58 37 53 Z" fill={A} />
        <path d="M40 60 C46 61 54 61 60 58" fill={P} strokeWidth="2.6" />
      </M>
    )
  },
  'kong': {
    bg: T,
    art: (
      <M a="shake" o="50 90">
        <path d="M4 104 C4 80 20 72 50 72 C80 72 96 80 96 104 Z" fill={N} />
        <circle cx="16" cy="46" r="8.6" fill={C} />
        <circle cx="84" cy="46" r="8.6" fill={C} />
        <path d="M16 48 C16 20 32 7 50 7 C68 7 84 20 84 48 C84 72 72 88 50 88 C28 88 16 72 16 48 Z" fill={N} />
        <path d="M50 34 C42 27 26 29 26 44 C26 52 30 55 29 63 C28 76 38 83 50 83 C62 83 72 76 71 63 C70 55 74 52 74 44 C74 29 58 27 50 34 Z" fill={C} />
        <path d="M28 35 C36 32 44 34 49 39 M72 35 C64 32 56 34 51 39" strokeWidth="5" fill={P} />
        <Eyes y={46} gap={20} s={0.84} />
        <path d="M44 59 C46 56 48 58 48 60 M56 59 C54 56 52 58 52 60" fill={P} strokeWidth="3.4" />
        <Mouth y={72} s={1.12} k="dentes" />
      </M>
    )
  },

  // ---------- Festa & Resenha ----------
  'rei-do-camarote': {
    bg: R,
    art: (
      <M a="hop" o="50 88">
        <path d="M12 82 L6 28 L29 46 L50 12 L71 46 L94 28 L88 82 Z" fill={A} />
        <path d="M12 82 H88 L87 93 H13 Z" fill={T} />
        <circle cx="6.6" cy="26" r="5" fill={C} strokeWidth="2.6" />
        <circle cx="50" cy="11" r="5.6" fill={C} strokeWidth="2.6" />
        <circle cx="93.4" cy="26" r="5" fill={C} strokeWidth="2.6" />
        <Eyes y={53} gap={23} ball />
        <Mouth y={71} s={0.9} />
        <path d="M27 87.6 H33 M47 87.6 H53 M67 87.6 H73" stroke={C} strokeWidth="4" />
      </M>
    )
  },
  'guitarra': {
    bg: T,
    art: (
      <M a="wag" o="42 66">
        <g transform="rotate(32 50 50)">
          <rect x="44" y="-10" width="12" height="60" fill={A} stroke={C} strokeWidth="2.4" />
          <path d="M44 4 H56 M44 14 H56 M44 24 H56 M44 33 H56" strokeWidth="2" />
          <path d="M50 41 C60 35 71 41 68 51 C66 57 70 61 74 67 C80 82 67 96 50 96 C33 96 20 82 26 67 C30 61 34 57 32 51 C29 41 40 35 50 41 Z" fill={R} stroke={C} strokeWidth="2.6" />
          <Eyes y={61} gap={20} ball s={0.92} />
          <Mouth y={77} s={0.96} a="shout" />
                  </g>
      </M>
    )
  },
  'pizza': {
    bg: T,
    art: (
      <M a="tilt" o="50 92">
        <path d="M14 26 L50 96 L86 26 Z" fill={A} />
        <path d="M10 25 C10 10 30 6 50 6 C70 6 90 10 90 25 C90 33 82 34 78 30 C62 24 38 24 22 30 C18 34 10 33 10 25 Z" fill={C} />
        <circle cx="28" cy="37" r="5" fill={R} strokeWidth="2.6" />
        <circle cx="72" cy="37" r="5" fill={R} strokeWidth="2.6" />
        <circle cx="50" cy="80" r="4.6" fill={R} strokeWidth="2.6" />
        <Eyes y={46} gap={19} ball s={0.92} />
        <Mouth y={63} s={0.8} />
      </M>
    )
  },
  'caneca': {
    bg: T,
    art: (
      <M a="tilt" o="44 92">
        <path d="M70 42 H82 C92 42 93 52 93 60 C93 70 90 78 80 78 H70" fill={P} stroke={N} strokeWidth="13" />
        <path d="M70 42 H82 C92 42 93 52 93 60 C93 70 90 78 80 78 H70" fill={P} stroke={C} strokeWidth="6" />
        <path d="M14 30 H74 L71 93 H17 Z" fill={A} />
        <M a="foam" o="44 34">
          <path d="M10 32 C4 20 14 12 24 16 C28 5 44 4 49 13 C58 6 72 10 71 20 C82 22 80 36 71 36 C68 42 61 41 59 37 C56 45 47 45 44 38 C38 43 30 42 28 37 C22 41 12 40 10 32 Z" fill={C} />
        </M>
        <Eyes x={44} y={56} gap={23} ball />
        <Mouth x={44} y={76} s={0.98} />
      </M>
    )
  },
  'microfone': {
    bg: R,
    art: (
      <>
        <M a="pulse" o="50 40"><path d="M14 22 C8 32 8 46 14 56 M86 22 C92 32 92 46 86 56" stroke={C} strokeWidth="4" fill={P} /></M>
        <M a="wag" o="50 100">
          <path d="M38 62 H62 L58 102 H42 Z" fill={N} stroke={C} strokeWidth="2.6" />
          <rect x="33" y="57" width="34" height="10" rx="3" fill={T} />
          <path d="M23 35 C23 17 34 7 50 7 C66 7 77 17 77 35 C77 50 68 58 50 58 C32 58 23 50 23 35 Z" fill={C} />
          <path d="M25 24 C38 19 62 19 75 24 M31 14.6 C42 11.4 58 11.4 69 14.6 M50 7 V20 M40 8.6 C37 12 36 16 36 20.6 M60 8.6 C63 12 64 16 64 20.6" strokeWidth="2" fill={P} />
          <Eyes y={33} gap={21} />
          <Mouth y={47.6} s={0.86} a="shout" />
        </M>
      </>
    )
  },
  'dj-da-resenha': {
    bg: R,
    art: (
      <M a="nod" o="50 90">
        <circle cx="50" cy="55" r="33" fill={C} />
        <path d="M15 56 C13 26 30 9 50 9 C70 9 87 26 85 56" fill={P} stroke={N} strokeWidth="13" />
        <path d="M15 56 C13 26 30 9 50 9 C70 9 87 26 85 56" fill={P} stroke={T} strokeWidth="6" />
        <rect x="5" y="44" width="19" height="32" rx="8" fill={R} />
        <rect x="76" y="44" width="19" height="32" rx="8" fill={R} />
        <Eyes y={50} gap={22} />
        <Mouth y={70} s={1} k="sorriso" />
      </M>
    )
  },
  'globo-espelhado': {
    bg: R,
    art: (
      <>
        <path d="M50 0 V12" stroke={C} strokeWidth="4" />
        <circle cx="50" cy="54" r="40" fill={C} />
        <M a="tiles" o="50 54">
          <g stroke={P}>
            {[[24, 30, T], [40, 18, R], [62, 22, A], [74, 38, T], [15, 48, A], [78, 58, R], [20, 68, R], [70, 76, T], [44, 84, A], [30, 80, T], [56, 82, R]].map(([x, y, f], i) => <rect key={i} x={x as number} y={y as number} width="11" height="9" fill={f as string} />)}
          </g>
        </M>
        <path d="M13 40 C30 46 70 46 87 40 M10 56 C30 63 70 63 90 56 M15 72 C32 79 68 79 85 72 M22 26 C36 31 64 31 78 26 M50 14 V94 M36 17 C26 38 26 70 36 91 M64 17 C74 38 74 70 64 91" strokeWidth="1.8" fill={P} />
        <circle cx="50" cy="54" r="40" fill={P} />
        <Eyes y={49} gap={25} ball s={1.08} />
        <Mouth y={71} s={0.98} />
        <M a="pulse" o="86 16"><Star x={86} y={16} r={8} fill={A} /></M>
      </>
    )
  },
  'pimenta': {
    bg: T,
    art: (
      <M a="shake" o="50 60">
        <path d="M22 34 C20 18 34 12 48 14 C68 16 78 28 78 46 C78 68 62 86 24 95 C42 80 44 72 38 62 C31 52 24 46 22 34 Z" fill={R} />
        <path d="M31 32 C31 26 35 22 41 21" stroke={C} strokeWidth="4" fill={P} />
        <path d="M34 15 C46 24 62 24 74 30 C74 18 66 10 56 9 C58 5 62 2 67 2" fill={T} />
        <Eyes x={54} y={43} gap={21} ball s={0.96} />
        <Mouth x={56} y={60} s={0.86} k="susto" />
      </M>
    )
  },
  'pipoca': {
    bg: T,
    art: (
      <>
        <M a="foam" o="50 38">
          <path d="M17 42 C6 34 14 20 26 24 C24 10 42 4 49 14 C57 3 75 9 73 23 C87 19 94 34 83 42 Z" fill={C} />
          <path d="M34 24 C38 22 41 25 40 29 M58 20 C62 19 65 22 63 26 M70 34 C73 31 77 33 77 36" fill={P} strokeWidth="2.4" />
        </M>
        <M a="pop" o="50 20"><path d="M46 8 C42 2 52 -2 54 4 C60 2 62 10 56 12 C54 16 46 14 46 8 Z" fill={A} strokeWidth="2.6" /></M>
        <path d="M13 40 H87 L78 96 H22 Z" fill={C} />
        <path d="M13 40 H26 L32 96 H22 Z M40 40 H60 L57 96 H43 Z M74 40 H87 L78 96 H68 Z" fill={R} strokeWidth="2" />
        <Eyes y={59} gap={25} ball s={1.02} />
        <Mouth y={79} s={0.94} />
      </>
    )
  },
  'na-mosca': {
    bg: T,
    art: (
      <>
        <circle cx="48" cy="54" r="41" fill={R} stroke={C} strokeWidth="2.6" />
        <circle cx="48" cy="54" r="32" fill={C} />
        <circle cx="48" cy="54" r="23" fill={T} />
        <Eyes x={48} y={50} gap={21} ball s={0.94} />
        <Mouth x={48} y={67} s={0.7} k="o" />
        <M a="dart" o="62 36">
          <path d="M60 38 L84 14" stroke={C} strokeWidth="7" />
          <path d="M60 38 L84 14" strokeWidth="3" />
          <path d="M80 18 L80 6 L90 -2 L91 9 L102 10 L94 20 Z" fill={A} />
        </M>
      </>
    )
  },
  'dado': {
    bg: R,
    art: (
      <M a="roll" o="50 52">
        <path d="M50 5 L90 24 V72 L50 95 L10 72 V24 Z" fill={C} />
        <path d="M10 24 L50 44 L90 24 M50 44 V95" fill={P} />
        <path d="M50 5 L90 24 L50 44 L10 24 Z" fill={T} />
        <ellipse cx="50" cy="24" rx="7" ry="4.4" fill={N} stroke={P} />
        <M a="blink" o="30 52"><ellipse cx="22" cy="49" rx="4.4" ry="7" fill={N} stroke={P} /><ellipse cx="38" cy="56" rx="4.4" ry="7" fill={N} stroke={P} /></M>
        <path d="M20 65 C22 73 34 80 40 75" fill={P} strokeWidth="3.4" />
        <g fill={N} stroke={P}><ellipse cx="62" cy="54" rx="4" ry="5.6" /><ellipse cx="70" cy="60" rx="4" ry="5.6" /><ellipse cx="78" cy="65" rx="4" ry="5.6" /></g>
      </M>
    )
  },
  'coringa': {
    bg: R,
    art: (
      <M a="tilt" o="50 90">
        <M a="jiggle" o="50 40">
          <path d="M28 42 C26 22 16 18 7 28 C6 12 26 4 38 22 C42 4 58 4 62 22 C74 4 94 12 93 28 C84 18 74 22 72 42 Z" fill={T} />
          <path d="M38 22 C44 28 47 36 48 42 H28 C27 32 24 24 18 22 C26 14 34 16 38 22 Z" fill={R} />
          <circle cx="7" cy="31" r="5.4" fill={C} strokeWidth="2.6" />
          <circle cx="50" cy="8" r="5.4" fill={C} strokeWidth="2.6" />
          <circle cx="93" cy="31" r="5.4" fill={C} strokeWidth="2.6" />
        </M>
        <path d="M22 46 C22 40 26 37 32 37 H68 C74 37 78 40 78 46 C78 76 66 93 50 93 C34 93 22 76 22 46 Z" fill={C} />
        <path d="M31 43 L45 48 M69 43 L55 48" strokeWidth="4.4" />
        <Eyes y={56} gap={22} s={0.92} />
        <path d="M50 58 C49 63 45 65 48 68 C50 69.6 54 69 54 66" fill={P} strokeWidth="2.8" />
        <Mouth y={76} s={1.16} k="sorriso" a="smirk" />
      </M>
    )
  },

  // ---------- Esporte & Lendas ----------
  'piloto': {
    bg: T,
    art: (
      <M a="shake" o="50 80">
        <path d="M26 104 C27 88 36 84 50 84 C64 84 73 88 74 104 Z" fill={C} />
        <path d="M11 52 C11 24 28 8 50 8 C72 8 89 24 89 52 V70 C89 82 80 89 68 89 H32 C20 89 11 82 11 70 Z" fill={R} />
        <path d="M43 9 H57 V32 H43 Z" fill={C} strokeWidth="2.4" />
        <path d="M15 44 C15 36 20 32 28 32 H72 C80 32 85 36 85 44 V56 C85 64 80 68 72 68 H28 C20 68 15 64 15 56 Z" fill={C} />
        <Eyes y={50} gap={26} s={1.06} />
        <M a="visor" o="50 30"><path d="M12 36 C14 28 22 25 30 25 H70 C78 25 86 28 88 36 L85 41 H15 Z" fill={N} /></M>
        <path d="M36 78 H64 M40 83 H60" strokeWidth="3.4" />
      </M>
    )
  },
  'camisa-10': {
    bg: R,
    art: (
      <M a="roll" o="50 50">
        <circle cx="50" cy="50" r="43" fill={C} />
        <path d="M37 8.6 L50 17 L63 8.6 C55 6 45 6 37 8.6 Z M7.6 44 L18 52 L14 67 L10.6 66 C7 58 6.4 51 7.6 44 Z M92.4 44 L82 52 L86 67 L89.4 66 C93 58 93.6 51 92.4 44 Z M34 90 L38 79 H62 L66 90 C56 94 44 94 34 90 Z" fill={N} strokeWidth="2" />
        <path d="M50 17 V26 M18 52 L25 50 M82 52 L75 50 M38 79 L35 72 M62 79 L65 72" strokeWidth="2.8" fill={P} />
        <Eyes y={43} gap={25} s={1.18} />
        <Mouth y={62} s={1.12} />
      </M>
    )
  },
  'taca-de-ouro': {
    bg: T,
    art: (
      <M a="hop" o="50 94">
        <path d="M26 20 H10 C8 40 16 50 30 52 M74 20 H90 C92 40 84 50 70 52" fill={P} stroke={C} strokeWidth="9" />
        <path d="M26 20 H10 C8 40 16 50 30 52 M74 20 H90 C92 40 84 50 70 52" fill={P} stroke={A} strokeWidth="4.6" />
        <path d="M44 66 H56 V80 H44 Z" fill={A} />
        <path d="M22 9 H78 C78 44 70 69 50 69 C30 69 22 44 22 9 Z" fill={A} stroke={C} strokeWidth="2.4" />
        <rect x="29" y="79" width="42" height="15" fill={R} stroke={C} strokeWidth="2.4" />
        <Eyes y={33} gap={24} ball />
        <Mouth y={52} s={0.92} />
      </M>
    )
  },
  'nocaute': {
    bg: T,
    art: (
      <M a="punch" o="50 80">
        <path d="M30 70 H76 V94 H30 Z" fill={C} />
        <path d="M30 80 H76" strokeWidth="3" />
        <path d="M27 72 C18 62 16 48 18 36 C20 16 34 6 54 6 C76 6 88 20 87 40 C86.4 54 82 64 77 72 Z" fill={R} />
        <path d="M27 60 C14 62 6 54 8 43 C10 34 22 32 29 40 C32 44 32 50 30 54" fill={R} />
        <path d="M34 22 C38 16 44 13.6 51 13.6" stroke={C} strokeWidth="4" fill={P} />
        <Eyes x={57} y={37} gap={24} ball />
        <path d="M42 24 L55 29 M74 24 L61 29" strokeWidth="4.6" />
        <Mouth x={57} y={56} s={0.94} k="dentes" />
      </M>
    )
  },
  'enterrada': {
    bg: R,
    art: (
      <M a="bounce" o="50 94">
        <circle cx="50" cy="50" r="42" fill={A} stroke={C} strokeWidth="2.4" />
        <path d="M50 8 V26 M50 78 V92 M8 50 H20 M80 50 H92 M21 20 C32 32 32 68 21 80 M79 20 C68 32 68 68 79 80" fill={P} strokeWidth="3" />
        <Eyes y={43} gap={24} ball s={1.06} />
        <Mouth y={64} s={1.1} />
      </M>
    )
  },
  'skate': {
    bg: T,
    art: (
      <M a="roll" o="50 50">
        <g transform="rotate(-18 50 50)">
          <M a="spin" o="22 74"><circle cx="22" cy="74" r="9.6" fill={C} /><path d="M22 67 V81 M15 74 H29" strokeWidth="2.2" /></M>
          <M a="spin" o="78 74"><circle cx="78" cy="74" r="9.6" fill={C} /><path d="M78 67 V81 M71 74 H85" strokeWidth="2.2" /></M>
          <path d="M3 34 C5 28 11 29 14 33 C18 38 22 39 28 39 H72 C78 39 82 38 86 33 C89 29 95 28 97 34 C98 54 86 65 72 65 H28 C14 65 2 54 3 34 Z" fill={R} />
          <Eyes y={48} gap={25} ball s={0.86} />
          <Mouth y={58.6} s={0.6} />
        </g>
      </M>
    )
  },
  'surfista': {
    bg: T,
    art: (
      <M a="sway" o="50 96">
        <g transform="rotate(14 50 50)">
          <path d="M50 -4 C70 12 76 36 74 60 C73 78 66 92 50 104 C34 92 27 78 26 60 C24 36 30 12 50 -4 Z" fill={C} />
          <path d="M50 -4 V22 M50 82 V104" stroke={R} strokeWidth="5" />
          <path d="M28 74 C42 80 58 80 72 74 L69 84 C57 88 43 88 31 84 Z" fill={A} strokeWidth="2.6" />
          <Eyes y={42} gap={21} />
          <Mouth y={60} s={1} />
        </g>
        <path d="M-6 88 C4 76 14 76 22 86 C30 96 40 96 48 86 C56 76 66 76 74 86 C82 96 94 96 106 84 V110 H-6 Z" fill={N} stroke={C} strokeWidth="2.6" />
      </M>
    )
  },
  'medalha': {
    bg: T,
    art: (
      <M a="wag" o="50 0">
        <path d="M22 -4 H42 L58 34 H40 Z" fill={R} />
        <path d="M78 -4 H58 L42 34 H60 Z" fill={C} />
        <circle cx="50" cy="62" r="33" fill={A} />
        <circle cx="50" cy="62" r="26" fill={P} strokeWidth="2" />
        <Eyes y={57} gap={21} ball s={0.94} />
        <Mouth y={74} s={0.86} />
      </M>
    )
  },
  'chama': {
    bg: T,
    art: (
      <M a="flame" o="50 94">
        <path d="M50 3 C54 18 72 24 77 40 C80 36 81 31 80 26 C94 42 94 66 84 80 C76 92 64 96 50 96 C36 96 22 92 15 78 C7 62 12 46 24 34 C25 41 28 45 32 46 C30 28 38 12 50 3 Z" fill={R} stroke={C} strokeWidth="2.4" />
        <path d="M51 32 C54 44 68 48 72 62 C76 80 64 92 50 92 C36 92 25 82 28 66 C30 60 34 56 37 54 C39 58 41 60 44 60 C42 48 45 39 51 32 Z" fill={A} strokeWidth="2.4" />
        <Eyes y={66} gap={21} s={0.96} ball />
        <Mouth y={82} s={0.86} k="lado" a="smirk" />
      </M>
    )
  },
  'diamante': {
    bg: R,
    art: (
      <M a="tilt" o="50 92">
        <path d="M25 14 H75 L95 39 L50 95 L5 39 Z" fill={T} />
        <path d="M25 14 L32 39 L50 14 L68 39 L75 14 M5 39 H95" fill={P} strokeWidth="2.6" />
        <M a="shine" o="26 26"><path d="M25 14 L32 39 H5 Z" fill={C} strokeWidth="2.6" /></M>
        <Eyes y={52} gap={22} ball s={0.98} />
        <Mouth y={70} s={0.8} k="lado" a="smirk" />
      </M>
    )
  },
  'ninja': {
    bg: R,
    art: (
      <M a="look" o="50 50">
        <M a="wag" o="82 34"><path d="M80 32 L98 20 L95 34 L100 47 L82 42 Z" fill={T} /></M>
        <path d="M12 104 C13 88 24 82 50 82 C76 82 87 88 88 104 Z" fill={N} />
        <path d="M16 50 C16 24 30 9 50 9 C70 9 84 24 84 50 C84 74 70 88 50 88 C30 88 16 74 16 50 Z" fill={N} stroke={C} strokeWidth="2.6" />
        <path d="M17 34 C36 27 64 27 83 34 L84 43 C64 36 36 36 16 43 Z" fill={T} strokeWidth="2.4" />
        <path d="M22 50 C34 43 66 43 78 50 C78 62 68 66 50 64 C32 66 22 62 22 50 Z" fill={C} />
        <Eyes y={54} gap={24} s={0.96} />
        <path d="M31 46 L45 50.6 M69 46 L55 50.6" strokeWidth="4.4" />
      </M>
    )
  },
  'mago': {
    bg: R,
    art: (
      <M a="nod" o="50 90">
        <path d="M20 54 C10 78 24 104 50 104 C76 104 90 78 80 54 Z" fill={C} />
        <path d="M27 44 H73 C76 60 68 72 50 72 C32 72 24 60 27 44 Z" fill={C} />
        <Eyes y={56.6} gap={21} s={0.86} />
        <path d="M50 57 C48.6 62 45 64 47.4 67 C50 69 54.6 68 54.4 64.6" fill={P} strokeWidth="2.8" />
        <M a="stache" o="50 72">
          <path d="M50 71 C42 66 32 69 26 79 C36 83 46 80 50 74 C54 80 64 83 74 79 C68 69 58 66 50 71 Z" fill={C} />
        </M>
        <path d="M38 92 C40 96 42 99 44 101 M60 90 C59 95 58 98 56 101" fill={P} strokeWidth="2.6" />
        <M a="hat" o="50 40">
          <g transform="translate(4 0) scale(0.92 0.94)">
          <path d="M22 42 C32 26 36 8 58 -2 C56 6 60 10 68 12 C62 16 68 30 78 42 Z" fill={T} />
          <path d="M8 44 C24 35 76 35 92 44 C84 52 66 48 50 48 C34 48 16 52 8 44 Z" fill={T} />
          <path d="M29 34 C42 30 60 30 73 34 L78 41 C62 37 38 37 23 41 Z" fill={R} strokeWidth="2.4" />
          <Star x={49} y={20} r={7} fill={A} />
          </g>
        </M>
      </M>
    )
  }
};
