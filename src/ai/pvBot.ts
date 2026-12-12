/**
 * IA do Perguntas e Verdades.
 *
 * Na própria vez, a IA declara a verdade quando tem certeza das 8 cartas de um adversário; senão faz a pergunta
 * que mais ajuda e conclui o turno. Ela deduz só com o que um jogador vê: as cartas reveladas na mesa
 * e o histórico público de perguntas e respostas (`pvDeduction.ts`). A mão escondida do adversário só é lida pelo
 * "juiz" (o motor), para responder à pergunta e conferir a declaração, como a TV faz. Quem só assiste não age.
 *
 * Níveis (`BOT_SKILL`): o Fácil esquece respostas, monta poucas hipóteses, pergunta ao acaso e arrisca declarar
 * cedo; o Médio deduz direito, mas confia nas próprias hipóteses sem provar; o Difícil escolhe a pergunta que mais
 * corta possibilidades e declara assim que prova que não há outra mão possível.
 */
import type { BotMove } from './adapters';
import { say } from './adapters';
import type { GameRoom, Player, PVQuestionLogEntry } from '../types/game';
import { between, botLevelOf, botParamsOf, botSkillOf, chance, pickOne } from './bots';
import { rememberTry, triedBy } from './botMemory';
import {
  computeOfficialQuestionAnswer,
  dealValidRandomHand,
  formatOfficialQuestionText,
  PV_VALUE_LABELS,
  verifyTruthDeclaration,
  normalizePVSumPositions,
  type PVCard,
  type PVQuestionParams
} from '../utils/perguntasEVerdadesEngine';
import { cluesFromHistory, deducePVHand, rankPVQuestions, roughPVHypotheses, type PVDeduction, type PVDeductionInput } from './pvDeduction';
import { advancePVTurn, awardPVRoundWin, pvMatchPlayers, startPVTurn } from './pvTurn';

type PVState = NonNullable<GameRoom['perguntasEVerdades']>;
const thinkMs = (bot: Player, extra = 0) => Math.round(between(botParamsOf(bot).think) + extra);

/** Esquecimento estável: a mesma resposta é sempre lembrada (ou esquecida) pelo mesmo bot. */
function forgets(entryId: string, botId: string, rate: number): boolean {
  if (rate <= 0) return false;
  let h = 2166136261;
  for (const ch of entryId + '|' + botId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000 < rate;
}

const refutedKey = (pv: PVState, bot: Player, targetId: string) => {
  const history = (pv.questionHistory || []) as PVQuestionLogEntry[];
  return `pv|refutado|${pv.matchRoundNumber || 1}|${history[history.length - 1]?.id || '-'}|${bot.id}|${targetId}`;
};
const refutedCount = (pv: PVState, bot: Player, targetId: string) => triedBy(refutedKey(pv, bot, targetId)).size;

const deductions = new Map<string, { d: PVDeduction; input: PVDeductionInput }>();

/** O que a IA sabe sobre a mão de `targetId` (com cache por estado público, para não refazer a conta). */
export function pvKnowledge(pv: PVState, bot: Player, targetId: string): { d: PVDeduction; input: PVDeductionInput } {
  const sk = botSkillOf(bot);
  const history = (pv.questionHistory || []) as PVQuestionLogEntry[];
  const targetHand = pv.playerHands?.[targetId] || [];
  const revealedFlags = pv.revealedCards?.[targetId] || [];
  const revealed = new Array(8).fill(null).map((_, i) => (revealedFlags[i] && targetHand[i] ? targetHand[i] : null)) as Array<PVCard | null>;
  // Cada participante usa seu próprio baralho. Cartas de outras mãos não restringem o alvo.
  const clues = cluesFromHistory(history, targetId, (entry) => !forgets(entry.id || '', bot.id, sk.pvForget));
  const ownHandId = (pv.playerHands?.[bot.id] || []).map((card) => card.id).join(',');
  const key = JSON.stringify([bot.id, targetId, pv.matchRoundNumber || 1, ownHandId, history[0]?.id, clues, revealed.map((card) => card?.id), refutedCount(pv, bot, targetId)]);
  const cached = deductions.get(key);
  if (cached) return cached;
  // as sequências que ele mesmo declarou e o juiz recusou também são informação
  const refuted = [...triedBy(refutedKey(pv, bot, targetId))].map((t) => t.split(',').map(Number));
  const input = { clues, revealed, refuted };
  const level = botLevelOf(bot);
  const result = { d: deducePVHand(input, { samples: sk.pvSamples, proofNodes: sk.pvProofNodes, requireProof: level === 'dificil' || level === 'impossivel' }), input };
  deductions.set(key, result);
  if (deductions.size > 200) deductions.delete(deductions.keys().next().value as string);
  return result;
}

export function resetPVKnowledge(): void {
  deductions.clear();
}

type PVPlan =
  | { kind: 'declare'; targetId: string; values: number[]; cards: PVCard[] }
  | { kind: 'ask'; targetId: string; q: number; params: PVQuestionParams }
  | { kind: 'pass' };

/** A jogada da vez: declarar a verdade de alguém ou a melhor pergunta. */
export function planPVTurn(room: GameRoom, bot: Player): PVPlan {
  const pv = room.perguntasEVerdades!;
  const sk = botSkillOf(bot);
  const opponents = pvMatchPlayers(room).filter((p) => p.id !== bot.id);
  if (!opponents.length) return { kind: 'pass' };
  const known = opponents.map((p) => {
    const k = (pv.playerHands?.[p.id] || []).length === 8 ? pvKnowledge(pv, bot, p.id) : null;
    return { p, d: k?.d || null, input: k?.input || null };
  });
  const sure = known.find(({ d }) => d?.certain && d.best);
  if (sure?.d?.best) return { kind: 'declare', targetId: sure.p.id, values: sure.d.best, cards: sure.d.solutions[0] };
  // o Fácil arrisca cedo: com uma ou duas hipóteses na cabeça, às vezes já declara a mais provável
  const risky = known.find(({ d }) => d?.best && (d.solutions.length <= 2 || d.agreement >= 0.5));
  if (risky?.d?.best && chance(sk.pvRush)) return { kind: 'declare', targetId: risky.p.id, values: risky.d.best, cards: risky.d.solutions[0] };
  // pergunta para quem está mais perto de ser descoberto (no começo, o alvo que a TV já marcou)
  const ranked = [...known].sort((a, b) => (b.d?.agreement || 0) - (a.d?.agreement || 0) || Number(b.p.id === pv.targetOpponentId) - Number(a.p.id === pv.targetOpponentId));
  const { p: target, d, input } = sk.pvAskBest > 0 ? ranked[0] : pickOne(known)!;
  const asked = new Set(
    ((pv.questionHistory || []) as PVQuestionLogEntry[]).filter((q) => q.targetPlayerId === target.id).map((q) => q.formattedQuestion)
  );
  let question: { q: number; params: PVQuestionParams } | undefined;
  if (!d || !input) {
    // sem cartas registradas (baralho físico): uma pergunta qualquer que ainda não fez
    question = pickOne(rankPVQuestions([], asked).filter((x) => x.q !== 1 || chance(0.06))) || rankPVQuestions([], asked)[0];
  } else {
    // hipóteses coerentes; com uma só, entram também as quase coerentes para ter o que comparar
    const hypotheses = d.solutions.length > 1 ? d.solutions : [...d.solutions, ...roughPVHypotheses(input, 10)];
    const ranked = rankPVQuestions(hypotheses, asked);
    // o Difícil vai sempre na que mais corta; o Médio às vezes fica com uma das boas; o Fácil, com uma razoável
    question = chance(sk.pvAskBest) ? ranked[0] : pickOne(ranked.slice(1, sk.pvAskBest >= 0.5 ? 8 : 30)) || ranked[0];
  }
  return question ? { kind: 'ask', targetId: target.id, q: question.q, params: question.params } : { kind: 'pass' };
}

const actedKey = (room: GameRoom, pv: PVState, bot: Player) => {
  const ownHand = (pv.playerHands?.[bot.id] || []).map((card) => card.id).join(',');
  const firstQuestion = pv.questionHistory?.at(-1)?.id || '';
  return `pv|${room.roomId}|${pv.matchRoundNumber || 1}|${pv.auctionRound}|${bot.id}|${ownHand}|${firstQuestion}`;
};

/** Já usou a ação desta vez (pergunta registrada ou verdade declarada)? */
function actedThisTurn(room: GameRoom, pv: PVState, bot: Player): boolean {
  if (triedBy(actedKey(room, pv, bot)).size > 0) return true;
  return ((pv.questionHistory || []) as PVQuestionLogEntry[]).some((q) => q.askerPlayerId === bot.id && q.roundNumber === pv.auctionRound);
}

const sameTurn = (pv: PVState | undefined, ref: PVState, bot: Player) =>
  !!pv && pv.phase === 'PLAYER_ACTION' && pv.activeTurnPlayerId === bot.id && pv.auctionRound === ref.auctionRound && (pv.matchRoundNumber || 1) === (ref.matchRoundNumber || 1);

export const pvAdapter = (room: GameRoom, bot: Player): BotMove | null => {
  const s = room.perguntasEVerdades;
  if (!s || !pvMatchPlayers(room).some((player) => player.id === bot.id)) return null;
  const pr = botParamsOf(bot);
  const round = s.matchRoundNumber || 1;

  if (s.phase === 'DECK_SETUP' && !s.handReady?.[bot.id]) {
    return {
      key: `pv|${round}|hand|${bot.id}`,
      delay: thinkMs(bot, -1000),
      apply: (prev) => {
        const p = prev.perguntasEVerdades;
        if (!p || p.phase !== 'DECK_SETUP' || p.handReady?.[bot.id] || !pvMatchPlayers(prev).some((player) => player.id === bot.id)) return prev;
        const hand = dealValidRandomHand();
        return say({ ...prev, perguntasEVerdades: { ...p, playerHands: { ...p.playerHands, [bot.id]: hand }, handReady: { ...p.handReady, [bot.id]: true } } }, bot, 'Minhas 8 cartas estão prontas.');
      }
    };
  }

  if (s.phase === 'TOKEN_AUCTION' && !s.auctionRevealPending && !s.bidSubmitted?.[bot.id]) {
    return {
      key: `pv|${round}|${s.auctionRound}|bid|${bot.id}`,
      delay: thinkMs(bot),
      think: async () => {
        // quem já tem certeza de alguém quer a vez a qualquer preço
        const opponents = pvMatchPlayers(room).filter((p) => p.id !== bot.id && (s.playerHands?.[p.id] || []).length === 8);
        return opponents.some((p) => pvKnowledge(s, bot, p.id).d.certain);
      },
      apply: (prev, ready) => {
        const p = prev.perguntasEVerdades;
        if (!p || p.phase !== 'TOKEN_AUCTION' || p.auctionRevealPending || p.auctionRound !== s.auctionRound || (p.matchRoundNumber || 1) !== round || p.bidSubmitted?.[bot.id]) return prev;
        const tokens = p.tokens?.[bot.id] ?? 0;
        const asked = (p.questionHistory || []).filter((q) => q.askerPlayerId === bot.id).length;
        const strongest = Math.max(0, ...pvMatchPlayers(prev).filter(({ id }) => id !== bot.id).map(({ id }) => p.tokens?.[id] ?? 0));
        let bid: number;
        if (ready) bid = Math.min(tokens, strongest + 1);
        else {
          // lance secreto: guarda fichas no começo e aperta conforme sabe mais
          const urge = Math.min(0.85, 0.24 + asked * 0.05 + (strongest > tokens ? 0.14 : 0));
          const planned = Math.min(strongest + 1, Math.max(1, Math.round(tokens * urge * pr.risk)));
          bid = Math.min(tokens, chance(pr.acc) ? planned : Math.max(0, planned + (chance(0.5) ? 1 : -1)));
        }
        return say(
          { ...prev, perguntasEVerdades: { ...p, currentBids: { ...p.currentBids, [bot.id]: bid }, bidSubmitted: { ...p.bidSubmitted, [bot.id]: true } } },
          bot,
          'Lance secreto dado.'
        );
      }
    };
  }

  // venceu o leilão: depois de a TV mostrar o resultado, a IA começa a própria vez
  if (s.phase === 'TOKEN_AUCTION' && s.auctionRevealPending && s.activeTurnPlayerId === bot.id) {
    return {
      key: `pv|${round}|${s.auctionRound}|start|${bot.id}`,
      delay: 4000,
      apply: (prev) => {
        const p = prev.perguntasEVerdades;
        if (!p || p.phase !== 'TOKEN_AUCTION' || !p.auctionRevealPending || p.activeTurnPlayerId !== bot.id || p.auctionRound !== s.auctionRound) return prev;
        return startPVTurn(prev);
      }
    };
  }

  if (s.phase !== 'PLAYER_ACTION' || s.activeTurnPlayerId !== bot.id) return null;

  // já agiu nesta vez: conclui o turno (tempo de a mesa ler a resposta)
  if (actedThisTurn(room, s, bot)) {
    return {
      key: `pv|${round}|${s.auctionRound}|end|${bot.id}`,
      delay: thinkMs(bot, 2500),
      apply: (prev) => (sameTurn(prev.perguntasEVerdades, s, bot) ? advancePVTurn(prev) : prev)
    };
  }

  return {
    key: `pv|${round}|${s.auctionRound}|act|${bot.id}`,
    delay: thinkMs(bot, 1200),
    think: async () => planPVTurn(room, bot),
    apply: (prev, data) => {
      const p = prev.perguntasEVerdades;
      if (!sameTurn(p, s, bot) || !p) return prev;
      const plan = (data as PVPlan | undefined) || { kind: 'pass' };
      const players = pvMatchPlayers(prev);
      const target = players.find((x) => plan.kind !== 'pass' && x.id === plan.targetId);
      if (plan.kind === 'pass' || !target) {
        return advancePVTurn(prev);
      }
      const hand = p.playerHands?.[target.id] || [];
      if (plan.kind === 'declare') {
        rememberTry(actedKey(prev, p, bot), 'truth');
        const slots = { ...(p.savedTruthSlotsByTarget || {}), [target.id]: plan.cards };
        const line = `Declaro a verdade de ${target.name}: ${plan.values.map((v) => PV_VALUE_LABELS[v] || v).join(' ')}.`;
        const withSlots: GameRoom = { ...prev, perguntasEVerdades: { ...p, targetOpponentId: target.id, savedTruthSlotsByTarget: slots } };
        if (hand.length === 8 && verifyTruthDeclaration(plan.values, hand).allCorrect) {
          return say(awardPVRoundWin(withSlots, bot.id, `${bot.name} declarou a Verdade e cravou todas as 8 cartas de ${target.name}!`), bot, line);
        }
        // errou (o juiz não diz quantas): ela não repete essa sequência, e a vez termina no próximo passo
        rememberTry(refutedKey(p, bot, target.id), plan.values.join(','));
        return say(
          {
            ...withSlots,
            perguntasEVerdades: {
              ...withSlots.perguntasEVerdades!,
              lastTruthAttemptMessage: `❌ PALPITE INCORRETO DE ${bot.name.toUpperCase()}! A sequência não está correta — o jogo continua!`
            }
          },
          bot,
          line
        );
      }
      const question = formatOfficialQuestionText(plan.q, plan.params);
      const answer = hand.length === 8 ? computeOfficialQuestionAnswer(plan.q, hand, plan.params).summaryText : 'Respondido na mesa';
      const entry: PVQuestionLogEntry = {
        id: `pv-q-${Date.now()}-${bot.id}-${(p.questionHistory || []).length}`,
        roundNumber: p.auctionRound,
        askerPlayerId: bot.id,
        askerName: bot.name,
        targetPlayerId: target.id,
        targetName: target.name,
        questionNumber: plan.q,
        formattedQuestion: question,
        answerSummary: answer,
        timestamp: Date.now()
      };
      return say(
        {
          ...prev,
          perguntasEVerdades: {
            ...p,
            selectedQuestionNumber: plan.q,
            targetOpponentId: target.id,
            ...(plan.q === 1 ? { selectedPositionsQ1: normalizePVSumPositions(plan.params.positions1Based ?? plan.params.positions) } : {}),
            ...(plan.params.targetValue ? { selectedValueQ7: plan.params.targetValue as never } : {}),
            ...(plan.params.targetSuit ? { selectedSuitQ8: plan.params.targetSuit } : {}),
            questionHistory: [entry, ...(p.questionHistory || [])]
          }
        },
        bot,
        `${question} → ${answer}`
      );
    }
  };
};
