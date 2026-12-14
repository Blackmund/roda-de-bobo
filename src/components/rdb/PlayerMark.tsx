import React from 'react';
import { getAvatarIllustration } from '../../utils/avatarCatalog';
import { AvatarPortrait } from './AvatarPortrait';

/**
 * Marca do jogador na identidade do programa. O tamanho acompanha a fonte de quem envolve.
 */

type Markable = { name?: string; playerName?: string; avatar?: string } | null | undefined;

const TONES = ['teal', 'crimson', 'amber', 'cream'] as const;

/** Iniciais: primeira letra das duas primeiras palavras, ou as duas primeiras letras de um nome so. */
export function playerInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return '';
  const first = Array.from(words[0].replace(/[^\p{L}\p{N}]/gu, ''));
  if (words.length === 1) return first.slice(0, 2).join('').toUpperCase();
  const second = Array.from(words[1].replace(/[^\p{L}\p{N}]/gu, ''));
  return ((first[0] || '') + (second[0] || '')).toUpperCase();
}

/** Cor estavel a partir do nome (mesmo nome, mesma cor). */
export function playerTone(name: string): (typeof TONES)[number] {
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + (ch.codePointAt(0) || 0)) >>> 0;
  return TONES[h % TONES.length];
}

export const PlayerMark: React.FC<{ p: Markable; className?: string; priority?: number }> = ({ p, className, priority }) => {
  const name = (p?.name || p?.playerName || '').trim();
  const initials = name ? playerInitials(name) : '';
  const tone = name ? playerTone(name) : 'cream';
  const illustration = getAvatarIllustration(p?.avatar);
  const avatar = illustration ? p?.avatar : undefined;
  return (
    <span
      className={`rdb-mark rdb-mark--${tone}${className ? ' ' + className : ''}`}
      data-avatar-id={avatar}
      aria-hidden="true"
    >
      {avatar
        ? <AvatarPortrait key={avatar} avatar={avatar} fallback={initials || '?'} priority={priority} />
        : <span>{initials || '?'}</span>}
    </span>
  );
};
