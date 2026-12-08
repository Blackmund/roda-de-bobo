import assert from 'node:assert/strict';
import test from 'node:test';
import type { GameRoom, Player, PVQuestionLogEntry } from '../types/game';
import { ALL_ADAPTERS } from '../ai/registry';
import { resetBotMemory } from '../ai/botMemory';
import { planPVTurn, resetPVKnowledge } from '../ai/pvBot';
import { allPVQuestions, cluesFromHistory, deducePVHand, featureKey, parsePVAnswer, parsePVQuestionParams, pvFeature, rankPVQuestions } from '../ai/pvDeduction';
import { computeOfficialQuestionAnswer, createFull52Deck, dealValidRandomHand, formatOfficialQuestionText } from '../utils/perguntasEVerdadesEngine';
import { createDefaultRoom } from '../utils/roomManager';

const SUIT = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 } as const;

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function withRandom<T>(seed: number, run: () => T): T {
  const original = Math.random;
  Math.random = seeded(seed);
  try {
    return run();
  } finally {
    Math.random = original;
  }
}

test('PV: a leitura da resposta registrada bate com o motor nas 11 perguntas', () => {
  withRandom(7, () => {
    for (let k = 0; k < 60; k++) {
      const hand = dealValidRandomHand();
      for (const question of allPVQuestions()) {
        const text = formatOfficialQuestionText(question.q, question.params);
        const params = parsePVQuestionParams(question.q, text);
        assert.ok(params, text);
        const recorded = parsePVAnswer(question.q, computeOfficialQuestionAnswer(question.q, hand, question.params).summaryText);
        assert.ok(recorded !== null, text);
        const mine = pvFeature(question.q, params, hand.map((c) => c.value), hand.map((c) => SUIT[c.suit]));
        assert.equal(featureKey(mine), featureKey(recorded), text);
      }
    }
  });
});

test('PV: com as respostas certas, a dedução prova a mão verdadeira e nunca declara outra', () => {
  withRandom(11, () => {
    for (let game = 0; game < 4; game++) {
      const hand = dealValidRandomHand();
      const history: PVQuestionLogEntry[] = [];
      let proved = false;
      for (let turn = 0; turn < 30 && !proved; turn++) {
        const input = { clues: cluesFromHistory(history, 't'), revealed: new Array(8).fill(null) };
        const d = deducePVHand(input, { samples: 10, proofNodes: 400_000, requireProof: true });
        if (d.certain) {
          assert.deepEqual(d.best, hand.map((c) => c.value));
          proved = true;
          break;
        }
        const question = rankPVQuestions(d.solutions.length > 1 ? d.solutions : [...d.solutions, dealValidRandomHand()], new Set(history.map((h) => h.formattedQuestion)))[0];
        history.push({
          id: `q${turn}`, roundNumber: turn, askerPlayerId: 'me', askerName: 'Eu', targetPlayerId: 't', targetName: 'Alvo',
          questionNumber: question.q, formattedQuestion: formatOfficialQuestionText(question.q, question.params),
          answerSummary: computeOfficialQuestionAnswer(question.q, hand, question.params).summaryText, timestamp: turn
        });
      }
      assert.ok(proved, `partida ${game} sem dedução em 30 perguntas`);
    }
  });
});

function pvRoom(players: Player[], inMatch: Player[]): GameRoom {
  const base = createDefaultRoom('pv-test', 'host');
  const ids = inMatch.map((p) => p.id);
  const deck = createFull52Deck();
  return {
    ...base,
    screen: 'playing',
    activeGame: 'perguntas-e-verdades',
    players,
    perguntasEVerdades: {
      phase: 'DECK_SETUP', deckMode: 'assisted', deckStyle: 'padrao', auctionRound: 1, matchRoundNumber: 1, totalMatchRounds: 1,
      activeTurnPlayerId: ids[0], targetOpponentId: ids[1], auctionWinnerId: null, auctionWinningBid: 0, auctionTieMessage: null,
      auctionRevealPending: false, auctionOutcomeType: null, tokens: Object.fromEntries(ids.map((id) => [id, 10])),
      tokenAlertLight: Object.fromEntries(ids.map((id) => [id, false])), currentBids: {}, bidSubmitted: {},
      playerHands: Object.fromEntries(ids.map((id, k) => [id, k < 2 ? deck.slice(k * 8, k * 8 + 8) : []])), handReady: {},
      revealedCards: Object.fromEntries(ids.map((id) => [id, new Array(8).fill(false)])), questionHistory: [], savedTruthSlotsByTarget: {},
      roundWinsByPlayer: Object.fromEntries(ids.map((id) => [id, 0])), tokenTimerConfig: 0, turnTimerConfig: 0, timerSeconds: 0, timerActive: false,
      winnerPlayerId: null
    } as unknown as NonNullable<GameRoom['perguntasEVerdades']>
  };
}

const bot = (id: string, name: string): Player => ({ id, name, team: 'A', score: 0, connected: true }) as Player;

test('PV: a IA que só assiste não monta mão, não dá lance e não fala', () => {
  const a = bot('ia-medio-1', 'IA Média');
  const b = bot('ia-facil-2', 'IA Fácil');
  const watcher = bot('ia-dificil-3', 'IA Difícil');
  const room = pvRoom([a, b, watcher], [a, b]);
  assert.equal(ALL_ADAPTERS['perguntas-e-verdades'](room, watcher), null);
  assert.ok(ALL_ADAPTERS['perguntas-e-verdades'](room, a), 'quem joga monta a mão');
  const pv = room.perguntasEVerdades!;
  const auction = { ...room, perguntasEVerdades: { ...pv, phase: 'TOKEN_AUCTION' as const, tokens: { ...pv.tokens, [watcher.id]: 10 } } };
  assert.equal(ALL_ADAPTERS['perguntas-e-verdades'](auction, watcher), null);
});

test('PV: trocar as cartas escondidas sem mudar as pistas mantém a decisão', () => {
  const a = bot('ia-dificil-1', 'IA Difícil');
  const b = bot('ia-medio-2', 'IA Média');
  const room = pvRoom([a, b], [a, b]);
  const pv = room.perguntasEVerdades!;
  const otherHand = createFull52Deck().slice(16, 24);
  const changed = { ...room, perguntasEVerdades: { ...pv, playerHands: { ...pv.playerHands, [b.id]: otherHand } } };
  resetPVKnowledge();
  const original = withRandom(31, () => planPVTurn(room, a));
  resetPVKnowledge();
  assert.deepEqual(withRandom(31, () => planPVTurn(changed, a)), original);
});

test('PV: sem ação possível, a IA conclui a vez', () => {
  const a = bot('ia-dificil-1', 'IA Difícil');
  const room = pvRoom([a], [a]);
  const playing = { ...room, perguntasEVerdades: { ...room.perguntasEVerdades!, phase: 'PLAYER_ACTION' as const } };
  const move = ALL_ADAPTERS['perguntas-e-verdades'](playing, a)!;
  const next = move.apply(playing, planPVTurn(playing, a));
  assert.equal(next.perguntasEVerdades!.phase, 'TOKEN_AUCTION');
  assert.equal(next.perguntasEVerdades!.auctionRound, 2);
});

test('PV: na própria vez a IA pergunta e depois conclui o turno, sem ficar parada', async () => {
  resetBotMemory();
  resetPVKnowledge();
  const a = bot('ia-medio-1', 'IA Média');
  const b = bot('ia-facil-2', 'IA Fácil');
  let room = pvRoom([a, b], [a, b]);
  room = { ...room, perguntasEVerdades: { ...room.perguntasEVerdades!, phase: 'PLAYER_ACTION', handReady: { [a.id]: true, [b.id]: true }, activeTurnPlayerId: a.id } };
  const ask = ALL_ADAPTERS['perguntas-e-verdades'](room, a)!;
  room = ask.apply(room, await ask.think?.());
  assert.equal(room.perguntasEVerdades!.questionHistory.length, 1);
  assert.equal(room.perguntasEVerdades!.questionHistory[0].askerPlayerId, a.id);
  const end = ALL_ADAPTERS['perguntas-e-verdades'](room, a)!;
  assert.match(end.key, /\|end\|/);
  room = end.apply(room, await end.think?.());
  assert.equal(room.perguntasEVerdades!.phase, 'TOKEN_AUCTION');
  assert.equal(room.perguntasEVerdades!.auctionRound, 2);
  assert.equal(room.perguntasEVerdades!.tokens[a.id], 12, 'recarga de +2 fichas ao concluir');
});

test('PV: quando já sabe as 8 cartas, a IA declara a verdade e a partida termina', async () => {
  resetBotMemory();
  resetPVKnowledge();
  const a = bot('ia-dificil-1', 'IA Difícil');
  const b = bot('ia-facil-2', 'IA Fácil');
  let room = pvRoom([a, b], [a, b]);
  const pv = room.perguntasEVerdades!;
  // todas as cartas do alvo já foram reveladas na mesa
  room = { ...room, perguntasEVerdades: { ...pv, phase: 'PLAYER_ACTION', activeTurnPlayerId: a.id, revealedCards: { ...pv.revealedCards, [b.id]: new Array(8).fill(true) } } };
  const move = ALL_ADAPTERS['perguntas-e-verdades'](room, a)!;
  room = move.apply(room, await move.think?.());
  assert.equal(room.screen, 'game-over');
  assert.equal(room.perguntasEVerdades!.winnerPlayerId, a.id);
  assert.match(room.botSay!.text, /^Declaro a verdade/);
});
