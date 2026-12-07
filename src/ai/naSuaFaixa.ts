import type { BotMove } from './adapters';
import { between, botLevelOf, botParamsOf, pickOne } from './bots';
import type { GameRoom, Player } from '../types/game';
import { answerFaixa, FAIXA_POINTS, faixaScore, guessFaixa, POSITIONS, updateFaixa, validFaixaGuess } from '../utils/naSuaFaixaEngine';
import type { FaixaState } from '../utils/naSuaFaixaEngine';

const guesses = FAIXA_POINTS.flatMap((value) =>
  POSITIONS.map((start) => ({ start, value })).filter(validFaixaGuess));

function chooseGuess(state: FaixaState, bot: Player) {
  const level = botLevelOf(bot);
  if (level === 'facil') return pickOne(guesses.filter((guess) => guess.value !== 4)) ?? guesses[0];
  const observed = state.observations.filter((o) => o.playerId === state.subjectId);
  const relevant = observed.filter((o) => o.tema === state.card.tema);
  const evidence = relevant.length ? relevant : observed;
  const estimate = evidence.length ? evidence.reduce((sum, o) => sum + o.answer, 0) / evidence.length : 4;
  const weights = POSITIONS.map((n) => 0.08 + Math.exp(-((n - estimate) ** 2) / (relevant.length ? 1.6 : 3.6)));
  const options = level === 'medio' ? guesses.filter((guess) => guess.value === 2) : guesses;
  const expected = (guess: (typeof guesses)[number]) =>
    POSITIONS.reduce((sum, n, i) => sum + weights[i] * faixaScore(n, guess), 0);
  return [...options].sort((a, b) => expected(b) - expected(a))[0];
}

export function naSuaFaixaBot(room: GameRoom, bot: Player): BotMove | null {
  const state = room.naSuaFaixa;
  if (!state || state.usedCards.length !== room.roundNumber || !state.playerIds.includes(bot.id)) return null;
  const action = state.phase;
  const subject = state.subjectId === bot.id;
  if (action === 'ANSWER' ? !subject : action !== 'GUESS' || subject || Object.hasOwn(state.guesses, bot.id)) return null;
  return {
    key: `faixa|${state.id}|${action}|${bot.id}`,
    delay: Math.round(between(botParamsOf(bot).think)),
    apply: (prev) => updateFaixa(prev, state.id, (round) => {
      if (action === 'GUESS') return guessFaixa(round, bot.id, chooseGuess(round, bot));
      const previous = round.observations.find((o) => o.playerId === bot.id && o.tema === round.card.tema);
      const answer = previous
        ? Math.max(1, Math.min(7, previous.answer + (pickOne([-1, 0, 0, 1]) ?? 0)))
        : pickOne([1, 2, 3, 3, 4, 4, 5, 5, 6, 7]) ?? 4;
      return answerFaixa(round, bot.id, answer);
    })
  };
}
