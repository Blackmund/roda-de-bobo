import type { BotMove } from './adapters';
import { between, botLevelOf, botParamsOf } from './bots';
import type { GameRoom, Player } from '../types/game';
import { chooseFaixaSide, FAIXA_LENGTH, FAIXA_POINTS, faixaFace, faixaScore, faixaTurn, faixaWidth, guessFaixa, updateFaixa } from '../utils/naSuaFaixaEngine';
import type { FaixaGuess, FaixaState } from '../utils/naSuaFaixaEngine';
import { revealSavedFaixaLine, saveFaixaLine } from '../utils/naSuaFaixaSecret';

const sample = Array.from({ length: 101 }, (_, n) => n * 10);
const clamp = (n: number, max = FAIXA_LENGTH) => Math.max(0, Math.min(max, Math.round(n)));

function guessFromPublicRound(s: FaixaState, bot: Player): FaixaGuess {
  const level = botLevelOf(bot);
  const observed = s.observations.filter((o) => o.playerId === s.subjectId);
  const relevant = observed.filter((o) => o.tema === faixaFace(s)?.tema);
  const evidence = relevant.length ? relevant : observed;
  const prior = evidence.length ? evidence.reduce((sum, o) => sum + o.answer, 0) / evidence.length : 500;
  const placed = Object.values(s.guesses);
  if (level === 'facil') {
    const value = Math.random() < 0.7 ? 1 : 2;
    const last = placed.at(-1);
    const center = last ? last.start + faixaWidth(last.value) / 2 : prior;
    return { value, start: clamp(center + (Math.random() - 0.5) * 850 - faixaWidth(value) / 2, FAIXA_LENGTH - faixaWidth(value)) };
  }
  const weights = sample.map((point) => {
    const spread = relevant.length ? 150 : 320;
    const priorWeight = 0.3 + Math.exp(-(((point - prior) / spread) ** 2));
    const signal = placed.reduce((sum, g) => sum + (faixaScore(point, g) ? g.value / 3 : 0), 0);
    return priorWeight * (1 + signal * (level === 'medio' ? 0.5 : 0.9));
  });
  const values = level === 'medio' ? [1, 2] as const : FAIXA_POINTS;
  const candidates = values.flatMap((value) => sample
    .filter((start) => start + faixaWidth(value) <= FAIXA_LENGTH)
    .map((start) => ({ start, value })));
  const expected = (guess: (typeof candidates)[number]) =>
    sample.reduce((sum, point, i) => sum + weights[i] * faixaScore(point, guess), 0);
  return candidates.reduce((best, current) => expected(current) > expected(best) ? current : best);
}

export function naSuaFaixaBot(room: GameRoom, bot: Player): BotMove | null {
  const state = room.naSuaFaixa;
  if (!state || state.usedCards.length !== room.roundNumber || faixaTurn(state) !== bot.id) return null;
  const phase = state.phase;
  return {
    key: `faixa|${state.id}|${phase}|${bot.id}`,
    delay: phase === 'UNCOVER' ? 200 : Math.round(between(botParamsOf(bot).think)),
    apply: (prev) => updateFaixa(prev, state.id, (round) => {
      if (round.phase !== phase || faixaTurn(round) !== bot.id) return round;
      if (phase === 'CARD') return chooseFaixaSide(round, bot.id, Math.floor(Math.random() * 2));
      if (phase === 'GUESS') return guessFaixa(round, bot.id, guessFromPublicRound(round, bot));
      if (phase === 'UNCOVER') return revealSavedFaixaLine(round, bot.id);
      const previous = round.observations.find((o) => o.playerId === bot.id && o.tema === faixaFace(round)?.tema);
      return saveFaixaLine(round, bot.id, clamp(previous ? previous.answer + (Math.random() - 0.5) * 220 : Math.random() * 1000));
    })
  };
}
