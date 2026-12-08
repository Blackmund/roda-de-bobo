/**
 * Perguntas e Verdades: dedução das 8 cartas de um adversário só com o que um jogador vê na mesa.
 *
 * Entram a própria mão (essas cartas não podem estar com ninguém), as cartas que a TV revelou e o histórico público
 * de perguntas e respostas (de qualquer jogador sobre aquele alvo). A mão escondida nunca é lida.
 *
 * Cada resposta vira uma restrição numérica. Uma busca local (têmpera simulada) monta mãos válidas — cartas
 * distintas, mesmo naipe em ordem crescente — que respeitam todas as respostas. Várias buscas independentes dão
 * um conjunto de hipóteses. Com uma hipótese só, a busca exata com poda (`findOtherPVHand`) procura outra mão
 * coerente com valores diferentes: se percorre tudo sem achar, a resposta está provada. As hipóteses também servem para
 * escolher a pergunta que mais divide as possibilidades.
 */
import {
  createFull52Deck,
  formatOfficialQuestionText,
  PV_SUIT_META,
  PV_VALUE_NAMES,
  SUIT_ORDER,
  type PVCard,
  type PVQuestionParams,
  type PVSuit
} from '../utils/perguntasEVerdadesEngine';

const SUIT_INDEX: Record<PVSuit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };

/** Resposta reduzida a números: um valor, uma máscara de posições ou uma lista de máscaras. */
export type PVFeature = number | number[];

export interface PVClue {
  q: number;
  params: PVQuestionParams;
  answer: PVFeature;
}

export interface PVLogEntryLike {
  id?: string;
  questionNumber: number;
  formattedQuestion: string;
  answerSummary: string;
  targetPlayerId: string;
}

const bit = (pos0: number) => 1 << pos0;
const positionsMask = (text: string) => [...text.matchAll(/(\d)ª/g)].reduce((mask, m) => mask | bit(Number(m[1]) - 1), 0);
const popcount = (n: number) => {
  let c = 0;
  for (let x = n >>> 0; x; x &= x - 1) c++;
  return c;
};

/** Os parâmetros da pergunta, lidos do texto que a TV mostra. */
export function parsePVQuestionParams(q: number, text: string): PVQuestionParams | null {
  if (q === 1) {
    const positions = [...text.matchAll(/(\d)ª/g)].map((m) => Number(m[1]));
    return positions.length === 3 ? { positions1Based: positions } : null;
  }
  if (q === 7) {
    const entry = Object.entries(PV_VALUE_NAMES).find(([, name]) => text.includes(`carta ${name} aparece`));
    return entry ? { targetValue: Number(entry[0]) } : null;
  }
  if (q === 8) {
    const suit = SUIT_ORDER.find((s) => text.includes(`${PV_SUIT_META[s].symbol} ${PV_SUIT_META[s].name}`));
    return suit ? { targetSuit: suit } : null;
  }
  return {};
}

/** A resposta registrada (o resumo do motor, antes do detalhe entre parênteses) como número ou máscaras. */
export function parsePVAnswer(q: number, summaryText: string): PVFeature | null {
  // o resumo do motor vem antes do detalhe, que começa em " (" e pode ter parênteses dentro
  const summary = summaryText.split(' (')[0].trim();
  if (q >= 1 && q <= 7) {
    const m = summary.match(/=\s*(\d+)\s*$/);
    return m ? Number(m[1]) : null;
  }
  if (q === 8) {
    if (/^NENHUMA CARTA DE/.test(summary)) return 0;
    if (!/^POSIÇÕES DE/.test(summary)) return null;
    return positionsMask(summary.split(':').slice(1).join(':'));
  }
  if (q === 9 || q === 10) {
    if (/^NENHUMA/.test(summary)) return [];
    if (!/^POSIÇÕES/.test(summary)) return null;
    return [...summary.matchAll(/\[([^\]]+)\]/g)].map((m) => positionsMask(m[1])).sort((a, b) => a - b);
  }
  if (q === 11) {
    const m = summary.match(/^MAIOR NA (.+?) POS \/\/ MENOR NA (.+?) POS$/);
    return m ? [positionsMask(m[1]), positionsMask(m[2])] : null;
  }
  return null;
}

/** O mesmo cálculo de `computeOfficialQuestionAnswer`, em números (é o que a busca avalia milhares de vezes). */
export function pvFeature(q: number, params: PVQuestionParams, values: number[], suits: number[]): PVFeature {
  switch (q) {
    case 1: {
      const pos = (params.positions1Based || params.positions || [1, 2, 3]).slice(0, 3);
      return pos.reduce((acc, p) => acc + (values[p - 1] || 0), 0);
    }
    case 2:
      return values.reduce((a, v) => a + v, 0);
    case 3:
      return values.reduce((a, v) => a + (v >= 11 ? v : 0), 0);
    case 4:
      return values.reduce((a, v) => a + (v <= 10 ? v : 0), 0);
    case 5:
      return values.filter((v) => v >= 11).length;
    case 6:
      return values.filter((v) => v <= 10).length;
    case 7:
      return values.filter((v) => v === (params.targetValue || 1)).length;
    case 8: {
      const s = SUIT_INDEX[params.targetSuit || 'hearts'];
      return suits.reduce((mask, suit, i) => (suit === s ? mask | bit(i) : mask), 0);
    }
    case 9: {
      const byValue = new Map<number, number>();
      values.forEach((v, i) => byValue.set(v, (byValue.get(v) || 0) | bit(i)));
      return [...byValue.values()].filter((m) => popcount(m) >= 2).sort((a, b) => a - b);
    }
    case 10: {
      const runs: number[] = [];
      let i = 0;
      while (i < values.length - 1) {
        if (Math.abs(values[i] - values[i + 1]) === 1) {
          const diff = values[i + 1] - values[i];
          let mask = bit(i) | bit(i + 1);
          let j = i + 1;
          while (j < values.length - 1 && values[j + 1] - values[j] === diff) {
            mask |= bit(j + 1);
            j++;
          }
          runs.push(mask);
          i = j + 1;
        } else i++;
      }
      return runs.sort((a, b) => a - b);
    }
    case 11: {
      const max = Math.max(...values);
      const min = Math.min(...values);
      return [
        values.reduce((m, v, i) => (v === max ? m | bit(i) : m), 0),
        values.reduce((m, v, i) => (v === min ? m | bit(i) : m), 0)
      ];
    }
  }
  return 0;
}

/** Distância entre duas respostas (0 = a hipótese responde igual). */
function distance(q: number, a: PVFeature, b: PVFeature): number {
  if (typeof a === 'number' && typeof b === 'number') {
    if (q === 8) return popcount(a ^ b);
    if (q <= 4) return Math.abs(a - b) / 2;
    return Math.abs(a - b) * 1.5;
  }
  const la = a as number[];
  const lb = b as number[];
  if (q === 11) return popcount(la[0] ^ lb[0]) + popcount(la[1] ^ lb[1]);
  const ua = la.reduce((m, x) => m | x, 0);
  const ub = lb.reduce((m, x) => m | x, 0);
  const same = la.length === lb.length && la.every((x, i) => x === lb[i]);
  return popcount(ua ^ ub) + (same ? 0 : 1);
}

export const featureKey = (f: PVFeature) => (typeof f === 'number' ? String(f) : f.join(','));

/** As pistas sobre um alvo, a partir do histórico público. Respostas ditas de boca (fora do formato) ficam de fora. */
export function cluesFromHistory(history: PVLogEntryLike[], targetId: string, keep: (entry: PVLogEntryLike) => boolean = () => true): PVClue[] {
  const clues: PVClue[] = [];
  for (const entry of history) {
    if (entry.targetPlayerId !== targetId || !keep(entry)) continue;
    const params = parsePVQuestionParams(entry.questionNumber, entry.formattedQuestion);
    const answer = parsePVAnswer(entry.questionNumber, entry.answerSummary);
    if (params && answer !== null) clues.push({ q: entry.questionNumber, params, answer });
  }
  return clues;
}

export interface PVDeductionInput {
  clues: PVClue[];
  /** cartas do alvo já reveladas na mesa, por posição */
  revealed: Array<PVCard | null>;
  /** sequências que este jogador já declarou e o juiz disse que estão erradas */
  refuted?: number[][];
}

const isRefuted = (values: number[], input: PVDeductionInput) => !!input.refuted?.some((r) => r.every((v, i) => v === values[i]));

interface Hypothesis {
  cards: PVCard[];
  cost: number;
}

/** Mesmo naipe em ordem crescente: mantém as posições de cada naipe e ordena os valores dentro dele. */
function sortSameSuit(cards: PVCard[]): PVCard[] {
  const out = [...cards];
  for (const suit of SUIT_ORDER) {
    const idx: number[] = [];
    out.forEach((c, i) => c.suit === suit && idx.push(i));
    if (idx.length < 2) continue;
    const sorted = idx.map((i) => out[i]).sort((a, b) => a.value - b.value);
    idx.forEach((i, k) => (out[i] = sorted[k]));
  }
  return out;
}

function costOf(cards: PVCard[], input: PVDeductionInput, forbid?: { pos: number; value: number }): number {
  const values = cards.map((c) => c.value);
  const suits = cards.map((c) => SUIT_INDEX[c.suit]);
  let cost = 0;
  for (const clue of input.clues) cost += distance(clue.q, pvFeature(clue.q, clue.params, values, suits), clue.answer);
  input.revealed.forEach((card, i) => {
    if (card && (cards[i].value !== card.value || cards[i].suit !== card.suit)) cost += 4;
  });
  if (forbid && values[forbid.pos] === forbid.value) cost += 3;
  if (isRefuted(values, input)) cost += 2;
  return cost;
}

/** Uma hipótese por têmpera simulada; para cedo quando acha uma mão sem nenhuma contradição. */
function search(input: PVDeductionInput, rng: () => number, iterations: number, forbid?: { pos: number; value: number }, start?: PVCard[]): Hypothesis {
  const pool = createFull52Deck();
  const pick = <T,>(list: T[]) => list[Math.floor(rng() * list.length)];
  // começa pelas reveladas no lugar e o resto sorteado
  const used = new Set<string>(input.revealed.filter((c): c is PVCard => !!c).map((c) => c.id));
  let cards: PVCard[] = input.revealed.map((known) => {
    if (known) return known;
    let card = pick(pool);
    while (used.has(card.id)) card = pick(pool);
    used.add(card.id);
    return card;
  });
  if (start) cards = [...start];
  cards = sortSameSuit(cards);
  let cost = costOf(cards, input, forbid);
  let best: Hypothesis = { cards, cost };
  for (let it = 0; it < iterations && best.cost > 0; it++) {
    const temperature = Math.max(0.05, 2.5 * (1 - it / iterations));
    const next = [...cards];
    const inHand = new Set(next.map((c) => c.id));
    const r = rng();
    const i = Math.floor(rng() * 8);
    if (r < 0.5) {
      // troca uma carta por outra do monte possível
      let card = pick(pool);
      for (let tries = 0; inHand.has(card.id) && tries < 20; tries++) card = pick(pool);
      if (inHand.has(card.id)) continue;
      next[i] = card;
    } else if (r < 0.75) {
      // ajusta o valor em ±1 ou ±2 no mesmo naipe
      const delta = pick([-2, -1, 1, 2]);
      const value = next[i].value + delta;
      const card = pool.find((c) => c.suit === next[i].suit && c.value === value);
      if (!card || inHand.has(card.id)) continue;
      next[i] = card;
    } else {
      // troca duas posições de lugar
      const j = Math.floor(rng() * 8);
      if (i === j) continue;
      [next[i], next[j]] = [next[j], next[i]];
    }
    const sorted = sortSameSuit(next);
    const nextCost = costOf(sorted, input, forbid);
    if (nextCost <= cost || rng() < Math.exp((cost - nextCost) / temperature)) {
      cards = sorted;
      cost = nextCost;
      if (cost < best.cost) best = { cards, cost };
    }
  }
  return best;
}

/**
 * Busca exata com poda: acha uma mão coerente cujos valores diferem de `avoid` (ou qualquer uma, sem `avoid`).
 * `exhausted` = percorreu tudo sem achar, ou seja, `avoid` é a única resposta possível. Para no limite de nós.
 */
export function findOtherPVHand(
  input: PVDeductionInput,
  avoid: number[] | null,
  budget = 400_000,
  rng: () => number = Math.random
): { hand: PVCard[] | null; exhausted: boolean } {
  const deck = createFull52Deck();
  // naipes possíveis por posição (perguntas #8) e cartas fixas (reveladas)
  const suitOk = new Array(8).fill(0b1111);
  for (const clue of input.clues) {
    if (clue.q !== 8) continue;
    const s = SUIT_INDEX[clue.params.targetSuit || 'hearts'];
    const mask = clue.answer as number;
    for (let i = 0; i < 8; i++) suitOk[i] &= mask & bit(i) ? bit(s) : 0b1111 & ~bit(s);
  }
  const domains = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const fixed = input.revealed[i];
    if (fixed) return [fixed];
    return deck.filter((c) => suitOk[i] & bit(SUIT_INDEX[c.suit]));
  });
  // somas e contagens: soma de f(valor) nas posições da máscara = alvo
  type Linear = { mask: number; f: (v: number) => number; lo: number; hi: number; target: number };
  const linear: Linear[] = [];
  for (const clue of input.clues) {
    const target = clue.answer as number;
    if (clue.q === 1) linear.push({ mask: (clue.params.positions1Based || []).reduce((m, p) => m | bit(p - 1), 0), f: (v) => v, lo: 1, hi: 13, target });
    if (clue.q === 2) linear.push({ mask: 255, f: (v) => v, lo: 1, hi: 13, target });
    if (clue.q === 3) linear.push({ mask: 255, f: (v) => (v >= 11 ? v : 0), lo: 0, hi: 13, target });
    if (clue.q === 4) linear.push({ mask: 255, f: (v) => (v <= 10 ? v : 0), lo: 0, hi: 10, target });
    if (clue.q === 5) linear.push({ mask: 255, f: (v) => (v >= 11 ? 1 : 0), lo: 0, hi: 1, target });
    if (clue.q === 6) linear.push({ mask: 255, f: (v) => (v <= 10 ? 1 : 0), lo: 0, hi: 1, target });
    if (clue.q === 7) {
      const t = clue.params.targetValue || 1;
      linear.push({ mask: 255, f: (v) => (v === t ? 1 : 0), lo: 0, hi: 1, target });
    }
  }
  // iguais (#9): duas posições têm o mesmo valor sse estão no mesmo grupo; vizinhas da mesma sequência (#10) diferem em 1
  const sameGroup: number[][] = [];
  const runPairs: Array<[number, number]> = [];
  const extremes: Array<[number, number]> = [];
  for (const clue of input.clues) {
    if (clue.q === 9) {
      const groups = clue.answer as number[];
      for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
        const together = groups.some((g) => g & bit(i) && g & bit(j));
        sameGroup.push([i, j, together ? 1 : 0]);
      }
    }
    if (clue.q === 10) for (const run of clue.answer as number[]) for (let i = 0; i < 7; i++) if (run & bit(i) && run & bit(i + 1)) runPairs.push([i, i + 1]);
    if (clue.q === 11) extremes.push(clue.answer as [number, number]);
  }
  const order = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => domains[a].length - domains[b].length);
  const cards: Array<PVCard | null> = new Array(8).fill(null);
  const used = new Set<string>();
  let nodes = 0;
  let found: PVCard[] | null = null;

  const consistent = (pos: number, card: PVCard): boolean => {
    for (let j = 0; j < 8; j++) {
      const other = cards[j];
      if (!other || j === pos) continue;
      if (other.suit === card.suit && (j < pos ? other.value >= card.value : other.value <= card.value)) return false;
    }
    for (const [i, j, together] of sameGroup) {
      const a = i === pos ? card : cards[i];
      const b = j === pos ? card : cards[j];
      if (a && b && (i === pos || j === pos) && (a.value === b.value) !== (together === 1)) return false;
    }
    for (const [i, j] of runPairs) {
      const a = i === pos ? card : cards[i];
      const b = j === pos ? card : cards[j];
      if (a && b && (i === pos || j === pos) && Math.abs(a.value - b.value) !== 1) return false;
    }
    for (const [maxMask, minMask] of extremes) {
      for (let j = 0; j < 8; j++) {
        const other = cards[j];
        if (!other || j === pos) continue;
        // posições do máximo têm o mesmo valor e ficam acima das outras (o mesmo para o mínimo)
        const pIn = maxMask & bit(pos);
        const jIn = maxMask & bit(j);
        if (pIn && jIn && other.value !== card.value) return false;
        if (pIn && !jIn && other.value >= card.value) return false;
        if (!pIn && jIn && card.value >= other.value) return false;
        const pMin = minMask & bit(pos);
        const jMin = minMask & bit(j);
        if (pMin && jMin && other.value !== card.value) return false;
        if (pMin && !jMin && other.value <= card.value) return false;
        if (!pMin && jMin && card.value <= other.value) return false;
      }
    }
    for (const lin of linear) {
      let sum = 0;
      let lo = 0;
      let hi = 0;
      for (let j = 0; j < 8; j++) {
        if (!(lin.mask & bit(j))) continue;
        const c = j === pos ? card : cards[j];
        if (c) sum += lin.f(c.value);
        else {
          lo += lin.lo;
          hi += lin.hi;
        }
      }
      if (sum + lo > lin.target || sum + hi < lin.target) return false;
    }
    return true;
  };

  const finalCheck = (hand: PVCard[]): boolean => {
    const values = hand.map((c) => c.value);
    const suits = hand.map((c) => SUIT_INDEX[c.suit]);
    if (avoid && values.every((v, i) => v === avoid[i])) return false;
    if (isRefuted(values, input)) return false;
    return input.clues.every((clue) => featureKey(pvFeature(clue.q, clue.params, values, suits)) === featureKey(clue.answer));
  };

  const visit = (depth: number): boolean => {
    if (++nodes > budget) return false;
    if (depth === 8) {
      const hand = cards as PVCard[];
      if (finalCheck(hand)) {
        found = [...hand];
        return true;
      }
      return false;
    }
    const pos = order[depth];
    const domain = [...domains[pos]];
    for (let k = domain.length - 1; k > 0; k--) {
      const r = Math.floor(rng() * (k + 1));
      [domain[k], domain[r]] = [domain[r], domain[k]];
    }
    for (const card of domain) {
      if (used.has(card.id) || !consistent(pos, card)) continue;
      cards[pos] = card;
      used.add(card.id);
      if (visit(depth + 1)) return true;
      used.delete(card.id);
      cards[pos] = null;
      if (nodes > budget) return false;
    }
    return false;
  };
  visit(0);
  return { hand: found, exhausted: !found && nodes <= budget };
}

export interface PVDeduction {
  /** mãos coerentes com tudo o que foi dito (valores distintos entre si) */
  solutions: PVCard[][];
  /** os 8 valores mais votados entre as hipóteses */
  best: number[] | null;
  /** fração de posições em que todas as hipóteses coerentes concordam */
  agreement: number;
  /** nenhuma busca achou outro valor possível em nenhuma posição */
  certain: boolean;
}

export interface PVDeduceOptions {
  samples: number;
  iterations?: number;
  /**
   * Com uma hipótese só, a busca exata procura outra mão com até tantos nós. Sem achar, a IA se diz certa: com
   * folga, é prova; com pouca folga, é confiança; com 0, ela confia só nas amostras.
   */
  proofNodes: number;
  requireProof?: boolean;
  rng?: () => number;
}

export function deducePVHand(input: PVDeductionInput, options: PVDeduceOptions): PVDeduction {
  const rng = options.rng || Math.random;
  const iterations = options.iterations ?? 2500;
  const byValues = new Map<string, PVCard[]>();
  const add = (cards: PVCard[]) => byValues.set(cards.map((c) => c.value).join(','), cards);
  let hits = 0;
  for (let k = 0; k < options.samples; k++) {
    const h = search(input, rng, iterations);
    if (h.cost === 0) {
      add(h.cards);
      hits++;
    }
  }
  // sem prova completa, só confia quando várias buscas independentes caíram na mesma mão
  const solid = hits >= Math.max(2, Math.ceil(options.samples / 2));
  let certain = false;
  if (options.proofNodes > 0) {
    if (!byValues.size) {
      const any = findOtherPVHand(input, null, options.proofNodes, rng);
      if (any.hand) add(any.hand);
    }
    if (byValues.size === 1) {
      const only = [...byValues.values()][0];
      const other = findOtherPVHand(input, only.map((c) => c.value), options.proofNodes, rng);
      if (other.hand) add(other.hand);
      certain = other.exhausted || (!options.requireProof && !other.hand && solid);
    }
  } else certain = byValues.size === 1 && solid;
  const solutions = [...byValues.values()];
  if (!solutions.length) return { solutions, best: null, agreement: 0, certain: false };
  const best = [0, 1, 2, 3, 4, 5, 6, 7].map((pos) => {
    const counts = new Map<number, number>();
    solutions.forEach((s) => counts.set(s[pos].value, (counts.get(s[pos].value) || 0) + 1));
    return [...counts.entries()].sort((x, y) => y[1] - x[1])[0][0];
  });
  const agreeing = best.filter((v, pos) => solutions.every((s) => s[pos].value === v)).length;
  return { solutions, best, agreement: agreeing / 8, certain };
}

/** Todas as perguntas possíveis, com os parâmetros que a mesa aceita. */
export function allPVQuestions(): Array<{ q: number; params: PVQuestionParams }> {
  const out: Array<{ q: number; params: PVQuestionParams }> = [];
  for (const q of [2, 3, 4, 5, 6, 9, 10, 11]) out.push({ q, params: {} });
  for (let a = 1; a <= 8; a++) for (let b = a + 1; b <= 8; b++) for (let c = b + 1; c <= 8; c++) out.push({ q: 1, params: { positions1Based: [a, b, c] } });
  for (let v = 1; v <= 13; v++) out.push({ q: 7, params: { targetValue: v } });
  for (const s of SUIT_ORDER) out.push({ q: 8, params: { targetSuit: s } });
  return out;
}

/** Quanto a pergunta divide as hipóteses (entropia das respostas). */
export function questionSplit(question: { q: number; params: PVQuestionParams }, hypotheses: PVCard[][]): number {
  const counts = new Map<string, number>();
  for (const h of hypotheses) {
    const key = featureKey(pvFeature(question.q, question.params, h.map((c) => c.value), h.map((c) => SUIT_INDEX[c.suit])));
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  let entropy = 0;
  for (const n of counts.values()) {
    const p = n / hypotheses.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

/** Perguntas ordenadas da que mais corta possibilidades para a que menos corta (empate: ordem fixa). */
export function rankPVQuestions(hypotheses: PVCard[][], asked: Set<string>): Array<{ q: number; params: PVQuestionParams; split: number }> {
  return allPVQuestions()
    .filter((question) => !asked.has(formatOfficialQuestionText(question.q, question.params)))
    .map((question) => ({ ...question, split: hypotheses.length > 1 ? questionSplit(question, hypotheses) : 0 }))
    .sort((a, b) => b.split - a.split);
}

/** Hipóteses extras sem a exigência de coerência total (para ter o que comparar no começo da rodada). */
export function roughPVHypotheses(input: PVDeductionInput, count: number, rng: () => number = Math.random): PVCard[][] {
  return Array.from({ length: count }, () => search(input, rng, 400).cards);
}
