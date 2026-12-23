import React from 'react';
import { Brows } from './bancada';
import { A, type AvatarDrawing, C, Eyes, M, Mouth, N, R, Star, T } from './kit';

/** Objetos do proprio programa: o Bobo de Ouro, o cinturao da mimica e o sofa do estudio. */
const P = 'none';

export const PROGRAMA: Record<string, AvatarDrawing> = {
  'bobo-de-ouro': {
    bg: N,
    art: (
      <M a="tilt" o="50 90">
        <circle cx="50" cy="62" r="33" fill={A} />
        <circle cx="50" cy="62" r="26.6" fill={P} strokeWidth="2.4" />
        <M a="hat" o="50 40">
          <path d="M24 46 C20 34 14 30 6 32 C8 16 24 12 34 24 C36 12 42 6 50 2 C58 6 64 12 66 24 C76 12 92 16 94 32 C86 30 80 34 76 46 C60 38 40 38 24 46 Z" fill={R} />
          <path d="M50 2 C42 12 40 26 41 40 H59 C60 26 58 12 50 2 Z" fill={C} strokeWidth="2.6" />
          <circle cx="7" cy="34" r="5" fill={T} strokeWidth="2.6" />
          <circle cx="93" cy="34" r="5" fill={T} strokeWidth="2.6" />
          <path d="M22 48 C38 37 62 37 78 48 L76 54 C60 44 40 44 24 54 Z" fill={T} strokeWidth="2.8" />
        </M>
        <Eyes y={63} gap={20} s={0.88} skin={A} />
        <Mouth y={77} s={0.88} k="aberta" />
      </M>
    )
  },
  'cinturao-da-mimica': {
    bg: T,
    fundo: <path d="M0 42 C14 38 26 38 34 40 V76 C26 78 14 78 0 74 Z M100 42 C86 38 74 38 66 40 V76 C74 78 86 78 100 74 Z" fill={R} />,
    art: (
      <M a="jiggle" o="50 56">
        <circle cx="15" cy="58" r="8.6" fill={A} strokeWidth="2.8" />
        <circle cx="85" cy="58" r="8.6" fill={A} strokeWidth="2.8" />
        <path d="M50 14 C58 22 72 20 80 26 C76 38 86 48 86 58 C84 78 64 88 50 96 C36 88 16 78 14 58 C14 48 24 38 20 26 C28 20 42 22 50 14 Z" transform="translate(9 3) scale(0.82 0.94)" fill={A} />
        <circle cx="50" cy="59" r="22" fill={C} strokeWidth="2.8" />
        <Eyes y={55} gap={17} s={0.84} />
        <Mouth y={68} s={0.76} k="dentes" />
        <M a="shine" o="50 28"><Star x={50} y={28} r={7} fill={R} /></M>
      </M>
    )
  },
  'sofa-do-estudio': {
    bg: C,
    art: (
      <M a="shake" o="50 70">
        <path d="M22 84 V95 M78 84 V95" strokeWidth="7" fill={P} />
        <path d="M17 60 V32 C17 20 26 16 36 17 C44 18 56 18 64 17 C74 16 83 20 83 32 V60 Z" fill={R} />
        <path d="M50 18.4 V24" strokeWidth="2.6" fill={P} />
        <path d="M24 60 H76 V84 H24 Z" fill={R} />
        <path d="M24 62 C32 58 68 58 76 62 V73 C60 77 40 77 24 73 Z" fill={C} />
        <path d="M6 56 C6 46 26 46 26 56 V86 H10 C7 86 6 84 6 81 Z M94 56 C94 46 74 46 74 56 V86 H90 C93 86 94 84 94 81 Z" fill={T} />
        <Brows y={29} w={4} tilt={3} />
        <Eyes y={40} gap={21} ball s={0.86} />
        <Mouth y={67} s={0.86} k="serio" a="talk" />
        <path d="M31 77 L35 81 M35 77 L31 81" strokeWidth="2.2" fill={P} />
      </M>
    )
  }
};
