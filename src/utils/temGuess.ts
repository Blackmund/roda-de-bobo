import type { GameRoom, TeamId, TemOuNaoTemGameState } from '../types/game';
import { getActiveTeamIds, getNextTeamId } from './teamUtils';
import { checkAnswerFuzzyMatch, normalizeFuzzyString } from './fuzzyMatch';

/** Qual item (ainda escondido) do painel o palpite acerta; -1 = nenhum. */
export function findTemMatch(room: GameRoom, guessText: string): number {
  return room.temOuNaoTem ? findTemItemMatch(room.temOuNaoTem.items, guessText) : -1;
}

export function findTemItemMatch(items: TemOuNaoTemGameState['items'], guessText: string): number {
  const guess = normalizeFuzzyString(guessText);
  if (!guess) return -1;
  // Uma resposta exata, mesmo já revelada, tem precedência sobre um palpite aproximado.
  const exact = items.findIndex((item) => normalizeFuzzyString(item.texto) === guess);
  if (exact !== -1) return items[exact].revealed ? -1 : exact;

  const aliases = items.flatMap((item, index) =>
    item.sinonimos_aceitos?.some((alias) => normalizeFuzzyString(alias) === guess) ? [index] : []
  );
  if (aliases.length) return aliases.length === 1 && !items[aliases[0]].revealed ? aliases[0] : -1;

  const matches = items.flatMap((item, index) =>
    checkAnswerFuzzyMatch(guess, item.texto, item.sinonimos_aceitos) ? [index] : []
  );
  return matches.length === 1 && !items[matches[0]].revealed ? matches[0] : -1;
}

/**
 * Aplica um palpite da equipe no Tem ou Nao Tem (acerto revela o item e passa a vez; erro marca falta e pode eliminar).
 * Mesma regra da TV, do celular e do jogador IA.
 *
 * `matchedIndex` costuma vir da tela (calculado antes do clique). Se, quando o palpite e aplicado, a rodada ja acabou
 * ou aquele item ja foi revelado (clique duplo, outro celular acertou o mesmo item no meio), o palpite nao conta de
 * novo: antes somava os votos duas vezes e passava a vez de outra equipe.
 */
export function applyTemGuessToState(
  prev: TemOuNaoTemGameState,
  team: TeamId,
  guessText: string,
  activeTeams: TeamId[],
  matchedIndex = findTemItemMatch(prev.items, guessText)
): TemOuNaoTemGameState {
  if (prev.phase === 'ROUND_END') return prev;
  if (matchedIndex !== -1) {
    const item = prev.items[matchedIndex];
    if (!item || item.revealed) return prev;
    const updatedItems = [...prev.items];
    updatedItems[matchedIndex] = { ...item, revealed: true, revealedByTeam: team };
    const newRoundScore = {
      ...prev.roundScore,
      [team]: (prev.roundScore[team] || 0) + item.votos
    };
    const allRevealed = updatedItems.every((it) => it.revealed);
    const nextActiveTeam = prev.freeDomainTeam
      ? prev.freeDomainTeam
      : getNextTeamId(team, activeTeams, prev.eliminatedTeams);

    return {
      ...prev,
      items: updatedItems,
      roundScore: newRoundScore,
      activeTeam: nextActiveTeam,
      turnStepIndex: (prev.turnStepIndex || 0) + 1,
      phase: allRevealed ? 'ROUND_END' : 'GUESSING',
      lastGuessFeedback: { text: guessText, hit: true, itemIndex: matchedIndex, team }
    };
  }

  const currentStrikes = (prev.strikes[team] || 0) + 1;
  const updatedStrikes = { ...prev.strikes, [team]: currentStrikes };
  const updatedEliminated = [...prev.eliminatedTeams];
  let freeDomain = prev.freeDomainTeam;
  let nextTeam = prev.activeTeam;
  const maxStrikes = prev.maxStrikes || 2;

  if (currentStrikes >= maxStrikes && !updatedEliminated.includes(team)) {
    updatedEliminated.push(team);
  }

  const survivingTeams = activeTeams.filter((t) => !updatedEliminated.includes(t));
  if (survivingTeams.length === 1) {
    freeDomain = survivingTeams[0];
    nextTeam = survivingTeams[0];
  } else if (survivingTeams.length > 1) {
    nextTeam = getNextTeamId(team, activeTeams, updatedEliminated);
  }

  return {
    ...prev,
    strikes: updatedStrikes,
    eliminatedTeams: updatedEliminated,
    freeDomainTeam: freeDomain,
    activeTeam: nextTeam,
    turnStepIndex: (prev.turnStepIndex || 0) + 1,
    phase: survivingTeams.length === 0 ? 'ROUND_END' : 'GUESSING',
    lastGuessFeedback: { text: guessText, hit: false, team }
  };
}

/** Mesmo palpite, aplicado na sala inteira (celular e IA). */
export function applyTemGuess(prev: GameRoom, team: TeamId, guessText: string, matchedIndex = findTemMatch(prev, guessText)): GameRoom {
  if (!prev.temOuNaoTem) return prev;
  const next = applyTemGuessToState(prev.temOuNaoTem, team, guessText, getActiveTeamIds(prev), matchedIndex);
  return next === prev.temOuNaoTem ? prev : { ...prev, temOuNaoTem: next };
}
