import type { Player } from '../types/game';
import { desembolaBoardFor, type DesembolaAction, type DesembolaState } from '../types/desembola';
import { botLevelOf } from './bots';
import { solveDesembola, type DesembolaDictionary } from '../utils/desembolaDictionary';

const profiles = {
  facil: { delay: [9500, 14500], long: 4, rareChance: 0.05 },
  medio: { delay: [5500, 9000], long: 6, rareChance: 0.28 },
  dificil: { delay: [2700, 5400], long: 9, rareChance: 0.65 },
  impossivel: { delay: [2700, 5400], long: 9, rareChance: 0.65 },
};

export function desembolaBotDelay(bot: Player, random = Math.random): number {
  const [min, max] = profiles[botLevelOf(bot)].delay;
  return min + (max - min) * random();
}

export function desembolaBotAction(
  state: DesembolaState, bot: Player, dictionary: DesembolaDictionary, used: Record<string, number[]>,
  random = Math.random,
): DesembolaAction | undefined {
  const profile = profiles[botLevelOf(bot)];
  const board = desembolaBoardFor(state, bot.id);
  const candidates = [...solveDesembola(board, state.size, state.config, dictionary)]
    .filter(([word]) => !Object.hasOwn(used, word) && word.length <= profile.long);
  const common = candidates.filter(([word]) => dictionary.common(word));
  const available = common.length && random() >= profile.rareChance ? common : candidates;
  const choice = available[Math.floor(random() * available.length)];
  return choice && { type: 'word', path: choice[1] };
}
