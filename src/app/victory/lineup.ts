import { getAvatarIllustration } from '../../utils/avatarCatalog';
import type { VictoryEntry } from './victoryModel';

/** Regras da escalacao da vitoria (sem React, para testar). */

export type VictoryPose = 'parado' | 'palma' | 'vitoria' | 'ombro';

/** Quantas entradas cabem na fileira; o resto vira um resumo na ultima carta. */
export const LINEUP_MAX = 9;

/** Ordem na tela: o 1º no meio, depois alternando esquerda e direita. */
export function lineupOrder<T>(ranked: T[]): T[] {
  const out: T[] = [];
  ranked.forEach((e, i) => {
    if (i === 0) out.push(e);
    else if (i % 2 === 1) out.unshift(e);
    else out.push(e);
  });
  return out;
}

export function poseFor(entry: VictoryEntry, total: number, lastRank: number): VictoryPose {
  if (entry.isWinner) return 'vitoria';
  if (total >= 3 && entry.rank === lastRank) return 'ombro';
  return 'palma';
}

/** Corpo do boneco do kit, ou null quando o avatar nao tem corpo proprio. */
export function bodyUrl(avatar: string | undefined): string | null {
  const ill = getAvatarIllustration(avatar);
  return ill && ill.id.startsWith('boneco-') ? `/avatars/corpo/${ill.id}.svg` : null;
}
