import type { BotMove } from './adapters';
import { between, botLevelOf, botParamsOf, gauss } from './bots';
import type { GameRoom, Player } from '../types/game';
import { chooseFaixaSide, FAIXA_LENGTH, faixaFace, faixaTurn, faixaWidth, guessFaixa, updateFaixa } from '../utils/naSuaFaixaEngine';
import type { FaixaGuess, FaixaState } from '../utils/naSuaFaixaEngine';
import { revealSavedFaixaLine, saveFaixaLine } from '../utils/naSuaFaixaSecret';
import { bestFaixaBar, faixaBotLine, faixaCardReading, faixaLeaderTendency } from './faixaLeitura';

const clamp = (n: number, max = FAIXA_LENGTH) => Math.max(0, Math.min(max, Math.round(n)));

/** Centro das barras já colocadas (o que os outros acham), ou undefined. */
function placedCenter(s: FaixaState): number | undefined {
  const placed = Object.values(s.guesses);
  if (!placed.length) return undefined;
  return placed.reduce((sum, g) => sum + g.start + faixaWidth(g.value) / 2, 0) / placed.length;
}

/**
 * Onde colocar a barra, só com o que está na mesa: a carta lida em voz alta, as linhas já reveladas do líder e as
 * barras colocadas antes.
 * - Fácil: lembra só às vezes da última linha do líder no mesmo tema, mira com bastante erro e quase sempre
 *   prefere a barra longa (mais segura e que vale menos).
 * - Médio: usa o histórico do mesmo tema e a carta, mira com algum erro e escolhe entre a barra longa e a média.
 * - Difícil: soma a leitura da carta, o jeito geral do líder (todos os temas) e as barras dos outros, e escolhe o
 *   tamanho pelo retorno esperado.
 */
export function faixaGuessFor(s: FaixaState, bot: Player): FaixaGuess {
  const level = botLevelOf(bot);
  const face = faixaFace(s);
  const reading = faixaCardReading(face);
  const others = placedCenter(s);
  if (level === 'facil') {
    const memory = s.observations.filter((o) => o.playerId === s.subjectId && o.tema === face?.tema).at(-1);
    const anchor = memory && Math.random() < 0.5 ? memory.answer : others ?? FAIXA_LENGTH / 2;
    const value = Math.random() < 0.6 ? 1 : 2;
    return { value, start: clamp(anchor + gauss() * 190 - faixaWidth(value) / 2, FAIXA_LENGTH - faixaWidth(value)) };
  }
  if (level === 'medio') {
    const mine = faixaLeaderTendency(s, face?.tema, true);
    const center = (reading.center + FAIXA_LENGTH / 2) / 2 + mine.offset + gauss() * 70;
    const sd = Math.sqrt(90 ** 2 + 170 ** 2 / (1 + mine.evidence));
    return bestFaixaBar(center, sd, [1, 2]);
  }
  const lead = faixaLeaderTendency(s, face?.tema);
  let center = reading.center + lead.offset;
  if (others !== undefined) center = center * 0.85 + others * 0.15;
  const sd = Math.sqrt(75 ** 2 + 145 ** 2 / (1 + lead.evidence));
  return bestFaixaBar(center, level === 'impossivel' ? sd * 0.8 : sd, [1, 2, 3]);
}

export function naSuaFaixaBot(room: GameRoom, bot: Player): BotMove | null {
  const state = room.naSuaFaixa;
  if (!state || state.usedCards.length !== room.roundNumber || faixaTurn(state) !== bot.id) return null;
  const phase = state.phase;
  // o Fácil hesita mais antes de colocar a barra
  const hesitation = phase === 'GUESS' && botLevelOf(bot) === 'facil' ? 900 : 0;
  return {
    key: `faixa|${state.id}|${phase}|${bot.id}`,
    delay: phase === 'UNCOVER' ? 200 : Math.round(between(botParamsOf(bot).think) + hesitation),
    apply: (prev) => updateFaixa(prev, state.id, (round) => {
      if (round.phase !== phase || faixaTurn(round) !== bot.id) return round;
      if (phase === 'CARD') return chooseFaixaSide(round, bot.id, Math.floor(Math.random() * 2));
      if (phase === 'GUESS') return guessFaixa(round, bot.id, faixaGuessFor(round, bot));
      if (phase === 'UNCOVER') return revealSavedFaixaLine(round, bot.id);
      // Responde com sinceridade, pela personalidade dela (igual em qualquer nível).
      return saveFaixaLine(round, bot.id, faixaBotLine(round, bot.id, faixaFace(round)));
    })
  };
}
