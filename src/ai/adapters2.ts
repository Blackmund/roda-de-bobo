/**
 * IA - Fase 2: GeoGuess, Jogo dos Pontinhos, Mega Resenha, Com Terra (Arquiteto) e Perguntas e Verdades.
 * Mesma ideia da Fase 1: a jogada e a mesma atualizacao de sala que o jogador faria; o nivel muda a qualidade.
 */
import type { BotMove } from './adapters';
import { say } from './adapters';
import type { BPState, ComTerraState, GameRoom, Player } from '../types/game';
import { botParamsOf, botSkillOf, between, chance, pickByReading, pickOne, pickRanked } from './bots';
import { botThink } from './botThink';
import { megaCluesLocal, megaGuessesLocal, siblingWord, stadiumSibling } from './knowledge';
import { rememberTry, triedBy, untried } from './botMemory';
import { estadiosCluesShown, judgeEstadio } from '../utils/estadiosEngine';
import { PONTINHOS } from '../data/pontinhosBank';
import { GEO_LOCAIS } from '../data/geoguessBank';
import { geoSolved, judgeGeoGuess, submitGeoGuess } from '../utils/geoguessEngine';
import { addClue, applyMegaOutcome, validateClue } from '../utils/megaResenhaEngine';
import {
  BP_GRID_H,
  BP_GRID_W,
  areaSpots,
  bpCanPlace,
  bpCurrent,
  bpHasPlacement,
  bpPass,
  bpPlace,
  bpPlaceArea,
  bpScore,
  bpTakeReward,
  bpCanPlaceAny,
  rewardOptions,
  rewardValue,
  tileShape
} from '../utils/bpEngine';
import { allOrientations, shapeCells } from '../utils/comTerraEngine';
import { computeOfficialQuestionAnswer, dealValidRandomHand, formatOfficialQuestionText } from '../utils/perguntasEVerdadesEngine';

type Adapter = (room: GameRoom, bot: Player) => BotMove | null;
const thinkMs = (bot: Player, extra = 0) => Math.round(between(botParamsOf(bot).think) + extra);
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Escolhe um item de uma lista ordenada (melhor primeiro) conforme o nivel. */
function pickByLevel<T>(sorted: T[], bot: Player): T | undefined {
  if (!sorted.length) return undefined;
  const acc = botParamsOf(bot).acc;
  if (acc >= 0.9) return sorted[0];
  if (acc >= 0.7) return sorted[Math.random() < 0.7 ? 0 : Math.min(1, sorted.length - 1)];
  return sorted[Math.floor(Math.random() * Math.max(1, Math.ceil(sorted.length * 0.15)))];
}

// ---------------- JOGO DOS PONTINHOS: chutar a resposta pelas dicas ----------------
const pontinhos: Adapter = (room, bot) => {
  const e = room.pontinhos;
  if (!e || e.phase !== 'PLAYING' || e.turnPlayerId !== bot.id) return null;
  const pr = botParamsOf(bot);
  const shown = estadiosCluesShown(e);
  // cada dica a mais deixa mais facil; o Impossivel sabe quase sempre ja na primeira
  const p = Math.min(0.98, pr.acc * (0.22 + 0.78 * (shown / Math.max(1, e.pistas.length))) + (pr.acc > 0.9 ? 0.25 : 0));
  const correct = chance(p);
  return {
    key: `pon|${e.nome}|${e.attempts.length}|${bot.id}`,
    delay: thinkMs(bot, 600),
    apply: (prev) => {
      const s = prev.pontinhos;
      if (!s || s.phase !== 'PLAYING' || s.turnPlayerId !== bot.id || s.attempts.length !== e.attempts.length) return prev;
      const visible = new Set(s.pistas.slice(0, shown).join(' ').split(/\W+/).map(norm).filter((w) => w.length > 3));
      const sameTheme = PONTINHOS.filter((x) => x.tema === (s.tema || 'Estádios') && norm(x.nome) !== norm(s.nome))
        .map((x) => ({ name: x.nome, overlap: x.pistas.join(' ').split(/\W+/).filter((w) => visible.has(norm(w))).length }))
        .sort((a, b) => b.overlap - a.overlap);
      const wrong = s.tema && s.tema !== 'Estádios'
        ? pickRanked(sameTheme, bot)?.name || 'Ainda estou juntando as pistas.'
        : stadiumSibling(s.nome, s.pais);
      const ids = prev.players.map((pl) => pl.id);
      return say({ ...prev, pontinhos: judgeEstadio(s, correct, ids) }, bot, correct ? s.nome : wrong);
    }
  };
};

// ---------------- GEOGUESS: chutar o lugar pela imagem (a IA sabe a resposta, entao o palpite ja sai julgado) ----------------
const geoguess: Adapter = (room, bot) => {
  const g = room.geoguess;
  if (!g || g.phase !== 'PLAYING' || geoSolved(g, bot.id)) return null;
  const mine = g.guesses[bot.id];
  if (mine && mine.stage === g.stage) return null;
  const pr = botParamsOf(bot);
  // a 1a imagem e quase impossivel; a ultima (a cidade) quase todo mundo acerta. Quem conhece mais reconhece antes.
  const sk = botSkillOf(bot);
  const ease = (g.stage + 1) / Math.max(1, g.etapas.length);
  const correct = chance(Math.min(0.97, pr.acc * (sk.geoFloor + (1 - sk.geoFloor) * ease ** sk.geoCurve)));
  return {
    key: `geo|${g.localId}|${g.stage}|${bot.id}`,
    delay: thinkMs(bot, 2500),
    apply: (prev) => {
      const s = prev.geoguess;
      if (!s || s.phase !== 'PLAYING' || s.localId !== g.localId || s.stage !== g.stage || geoSolved(s, bot.id) || s.guesses[bot.id]?.stage === s.stage) return prev;
      const local = GEO_LOCAIS.find((l) => l.id === s.localId);
      const tried = new Set(s.history.filter((guess) => guess.playerId === bot.id).map((guess) => norm(guess.text)));
      const accepted = new Set([s.nome, ...(local?.aceitas || [])].map(norm));
      const others = GEO_LOCAIS.filter((l) => l.pergunta === s.pergunta && !accepted.has(norm(l.nome)) && !tried.has(norm(l.nome)))
        .map((l) => ({
          name: l.nome,
          distance: Math.hypot(l.lat - s.lat, l.lon - s.lon) + (l.categorias.some((category) => local?.categorias.includes(category)) ? 0 : 20)
        })).sort((a, b) => a.distance - b.distance);
      const wrong = pickRanked(others, bot)?.name;
      const text = correct || !wrong ? s.nome : wrong;
      const ids = prev.players.map((pl) => pl.id);
      const sent = submitGeoGuess(s, bot.id, text);
      return say({ ...prev, geoguess: judgeGeoGuess(sent, bot.id, accepted.has(norm(text)), ids) }, bot, text);
    }
  };
};

// ---------------- MEGA RESENHA: dar dica de UMA palavra ou adivinhar ----------------
const mega: Adapter = (room, bot) => {
  const m = room.megaResenha;
  if (!m || m.phase !== 'PLAYING') return null;
  const word = m.words[m.currentIndex];
  if (!word) return null;
  const pr = botParamsOf(bot);
  const clues = m.clues[m.currentIndex] || [];
  const validClues = clues.filter((c) => c.valid || c.overruled).map((c) => c.text);
  if (m.giverPlayerId === bot.id) {
    // uma dica nova a cada tanto; espera o parceiro chutar entre uma e outra
    if (clues.length >= 6) return null;
    return {
      key: `mega|${word}|${m.currentIndex}|clue${clues.length}|${bot.id}`,
      delay: thinkMs(bot, clues.length ? 2500 : 0),
      think: () => botThink('mega-clues', { word }),
      apply: (prev, data) => {
        const s = prev.megaResenha;
        if (!s || s.phase !== 'PLAYING' || s.currentIndex !== m.currentIndex || (s.clues[s.currentIndex] || []).length !== clues.length) return prev;
        const used = new Set((s.clues[s.currentIndex] || []).map((c) => norm(c.text)));
        const options = [...(Array.isArray(data) ? (data as string[]) : []), ...megaCluesLocal(word)]
          .map((c) => c.split(/\s+/)[0])
          .filter((c) => c && !used.has(norm(c)) && validateClue(word, c).ok);
        // os niveis baixos pegam dicas mais fracas (do fim da lista)
        const clue = chance(botSkillOf(bot).express) ? options[0] : options[options.length - 1] || options[0];
        const fallback = siblingWord(word).split(/\s+/)[0];
        const finalClue = clue || (!used.has(norm(fallback)) && validateClue(word, fallback).ok ? fallback : '');
        if (!finalClue) return prev;
        if (!clue) return say({ ...prev, megaResenha: addClue(s, finalClue) }, bot, finalClue);
        return say({ ...prev, megaResenha: addClue(s, clue) }, bot, clue);
      }
    };
  }
  if (m.guesserPlayerId === bot.id && validClues.length > 0) {
    return {
      key: `mega|${word}|${m.currentIndex}|guess${validClues.length}|${bot.id}`,
      delay: thinkMs(bot, -300),
      think: () => botThink('mega-guess', { clues: validClues }),
      apply: (prev, data) => {
        const s = prev.megaResenha;
        if (!s || s.phase !== 'PLAYING' || s.currentIndex !== m.currentIndex) return prev;
        const memory = `mega|${prev.roomId}|${prev.roundNumber}|${s.currentIndex}|${word}|${bot.id}`;
        const options = [...(Array.isArray(data) ? data as string[] : []), ...megaGuessesLocal(validClues)];
        const guess = pickByReading(untried(memory, [...new Set(options)]), bot) || siblingWord(word, [...triedBy(memory)]);
        rememberTry(memory, guess);
        if (norm(guess) === norm(word)) return say({ ...prev, megaResenha: applyMegaOutcome(s, 'correct') }, bot, word);
        return say(prev, bot, guess);
      }
    };
  }
  return null;
};

// ---------------- COM TERRA (Arquiteto / Barenpark): escolher peca, encaixe e recompensas ----------------
function withBPRoom(prev: GameRoom, fn: (bp: BPState) => BPState): GameRoom {
  const ct = prev.comTerra as ComTerraState | undefined;
  if (!ct?.bp) return prev;
  const bp = fn(ct.bp);
  if (bp === ct.bp) return prev;
  if (!bp.finished) return { ...prev, comTerra: { ...ct, bp } };
  const pointsAwarded: Record<string, number> = {};
  bp.order.forEach((id) => (pointsAwarded[id] = bpScore(bp, id)));
  return { ...prev, comTerra: { ...ct, bp, phase: 'SUMMARY', pointsAwarded } };
}

interface Placement {
  uid: string;
  m: number[][];
  x: number;
  y: number;
  value: number;
  label: string;
}

/** Todas as jogadas validas com uma nota (pontos ganhos, recompensas, tamanho da peca e encaixe justo). */
/** Pesos da avaliacao de jogadas do Com Terra (ajustados por autojogo: IA contra IA). */
export const BP_WEIGHTS = { score: 1.2, reward: 2.6, size: 0.9, snug: 0.25, pts: 0.5 };
export type BPWeights = typeof BP_WEIGHTS;

export function bpPlacements(bp: BPState, pid: string, w: BPWeights = BP_WEIGHTS): Placement[] {
  const park = bp.parks[pid];
  if (!park) return [];
  const before = bpScore(bp, pid);
  const out: Placement[] = [];
  const seenType = new Set<string>();
  for (const tile of park.supply) {
    if (seenType.has(tile.type + '|' + tile.pts)) continue;
    seenType.add(tile.type + '|' + tile.pts);
    for (const m of allOrientations(tileShape(tile.type))) {
      for (let y = 0; y < BP_GRID_H * 4; y++) {
        for (let x = 0; x < BP_GRID_W * 4; x++) {
          if (!bpCanPlace(park, m, x, y).ok) continue;
          const next = bpPlace(bp, pid, tile.uid, m, x, y);
          if (next === bp) continue;
          const cells = shapeCells(m).map((c) => ({ x: x + c.dx, y: y + c.dy }));
          // vizinhos ja ocupados: encaixe justo deixa menos buracos
          let snug = 0;
          cells.forEach((c) =>
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1]
            ].forEach(([dx, dy]) => {
              if (park.cells[`${c.x + dx},${c.y + dy}`]) snug++;
            })
          );
          const rewards = next.pending.filter((p) => p.playerId === pid).length;
          const value = (bpScore(next, pid) - before) * w.score + rewards * w.reward + cells.length * w.size + snug * w.snug + tile.pts * w.pts;
          out.push({ uid: tile.uid, m, x, y, value, label: tile.type });
        }
      }
    }
  }
  return out.sort((a, b) => b.value - a.value);
}

const comTerra: Adapter = (room, bot) => {
  const ct = room.comTerra as ComTerraState | undefined;
  const bp = ct?.bp;
  if (!ct || ct.mode !== 'arquiteto' || !bp || bp.finished) return null;
  const pending = bp.pending[0];
  const myTurn = bpCurrent(bp) === bot.id;
  if (!myTurn && pending?.playerId !== bot.id) return null;
  const stamp = `${bp.turnIdx}|${bp.pending.length}|${Object.keys(bp.parks[bot.id]?.cells || {}).length}`;
  // 1) recompensa pendente
  if (pending && pending.playerId === bot.id) {
    if (pending.kind === 'crew') {
      return {
        key: `ct|${stamp}|crew|${bot.id}`,
        delay: thinkMs(bot, -800),
        apply: (prev) =>
          withBPRoom(prev, (b) => {
            const spots = areaSpots(b.parks[bot.id]);
            const spot = pickOne(spots);
            if (!spot) return b;
            const pile: 0 | 1 = b.areaPiles[0].length >= b.areaPiles[1].length ? 0 : 1;
            return bpPlaceArea(b, bot.id, pile, spot.ax, spot.ay);
          })
      };
    }
    return {
      key: `ct|${stamp}|reward|${bot.id}`,
      delay: thinkMs(bot, -900),
      apply: (prev) =>
        withBPRoom(prev, (b) => {
          const opts = rewardOptions(b, b.pending[0]?.kind || pending.kind);
          // melhor = vale mais agora; desempata pela peca maior
          const park = b.parks[bot.id];
          const score = (tile: typeof opts[number]) => {
            const size = shapeCells(tileShape(tile)).length;
            const fits = bpHasPlacement(park, tile);
            const redundancy = park.supply.filter((held) => held.type === tile).length;
            return rewardValue(b, tile) + (fits ? 3 : 0) + size * 0.35 - redundancy * 0.6;
          };
          const sorted = opts.map((tile) => ({ tile, value: score(tile) })).sort((a, c) => c.value - a.value).map(({ tile }) => tile);
          const choice = pickByLevel(sorted, bot);
          return choice ? bpTakeReward(b, bot.id, choice) : b;
        })
    };
  }
  if (!myTurn || bp.pending.length > 0) return null;
  // 2) colocar uma peca (ou passar)
  return {
    key: `ct|${stamp}|place|${bot.id}`,
    delay: thinkMs(bot, 400),
    apply: (prev) => {
      let label = '';
      const next = withBPRoom(prev, (b) => {
        if (bpCurrent(b) !== bot.id || b.pending.length > 0) return b;
        if (!bpCanPlaceAny(b.parks[bot.id])) {
          label = 'Nenhuma peça cabe agora: passo e pego uma Área Verde.';
          return bpPass(b, bot.id);
        }
        const choice = pickByLevel(bpPlacements(b, bot.id), bot);
        if (!choice) return b;
        label = 'Coloquei uma peça.';
        return bpPlace(b, bot.id, choice.uid, choice.m, choice.x, choice.y);
      });
      return next === prev ? prev : say(next, bot, label);
    }
  };
};

// ---------------- PERGUNTAS E VERDADES: mao, lances e perguntas ----------------
const pv: Adapter = (room, bot) => {
  const s = room.perguntasEVerdades;
  if (!s) return null;
  const pr = botParamsOf(bot);
  if (s.phase === 'DECK_SETUP' && !s.handReady?.[bot.id]) {
    return {
      key: `pv|${s.matchRoundNumber || 1}|hand|${bot.id}`,
      delay: thinkMs(bot, -1000),
      apply: (prev) => {
        const p = prev.perguntasEVerdades;
        if (!p || p.handReady?.[bot.id]) return prev;
        const used = Object.values(p.playerHands || {}).flat().map((c) => c.id);
        const hand = dealValidRandomHand(used);
        return say({ ...prev, perguntasEVerdades: { ...p, playerHands: { ...p.playerHands, [bot.id]: hand }, handReady: { ...p.handReady, [bot.id]: true } } }, bot, 'Minhas 8 cartas estão prontas.');
      }
    };
  }
  if (s.phase === 'TOKEN_AUCTION' && !s.auctionRevealPending && !s.bidSubmitted?.[bot.id]) {
    const tokens = s.tokens?.[bot.id] ?? 0;
    return {
      key: `pv|${s.matchRoundNumber || 1}|${s.auctionRound}|bid|${bot.id}`,
      delay: thinkMs(bot),
      apply: (prev) => {
        const p = prev.perguntasEVerdades;
        if (!p || p.phase !== 'TOKEN_AUCTION' || p.bidSubmitted?.[bot.id]) return prev;
        // lance secreto: guarda fichas no comeco, aperta quando sabe mais (os niveis altos dosam melhor)
        const asked = (p.questionHistory || []).filter((q) => q.askerPlayerId === bot.id).length;
        const strongest = Math.max(0, ...Object.entries(p.tokens || {}).filter(([id]) => id !== bot.id).map(([, value]) => value));
        const urge = Math.min(0.85, 0.24 + asked * 0.05 + (strongest > tokens ? 0.14 : 0));
        const planned = Math.min(strongest + 1, Math.max(1, Math.round(tokens * urge * pr.risk)));
        const bid = Math.min(tokens, chance(pr.acc) ? planned : Math.max(0, planned + (chance(0.5) ? 1 : -1)));
        return say(
          { ...prev, perguntasEVerdades: { ...p, currentBids: { ...p.currentBids, [bot.id]: bid }, bidSubmitted: { ...p.bidSubmitted, [bot.id]: true } } },
          bot,
          'Lance secreto dado.'
        );
      }
    };
  }
  if (s.phase === 'PLAYER_ACTION' && s.activeTurnPlayerId === bot.id) {
    const alreadyAsked = (s.questionHistory || []).some((q) => q.askerPlayerId === bot.id && q.roundNumber === s.auctionRound);
    if (alreadyAsked) return null;
    const opponents = room.players.filter((p) => p.id !== bot.id && (s.playerHands?.[p.id] || []).length === 8);
    const target = opponents.find((p) => p.id === s.targetOpponentId) || pickOne(opponents);
    if (!target) return null;
    return {
      key: `pv|${s.matchRoundNumber || 1}|${s.auctionRound}|ask|${bot.id}`,
      delay: thinkMs(bot, 1200),
      apply: (prev) => {
        const p = prev.perguntasEVerdades;
        if (!p || p.phase !== 'PLAYER_ACTION' || p.activeTurnPlayerId !== bot.id) return prev;
        const hand = p.playerHands?.[target.id] || [];
        const visible = p.revealedCards?.[target.id] || [];
        const saved = p.savedTruthSlotsByTarget?.[target.id] || [];
        const known = hand.map((card, index) => visible[index] ? card : saved[index] || null);
        if (known.length === 8 && known.every((card) => card !== null)) {
          const slots = { ...(p.savedTruthSlotsByTarget || {}), [target.id]: known };
          return say({ ...prev, perguntasEVerdades: { ...p, targetOpponentId: target.id, savedTruthSlotsByTarget: slots } }, bot, `Eu sei as 8 cartas de ${target.name}! Diretor, confirme a verdade.`);
        }
        // pergunta: os niveis altos variam as perguntas para cruzar informacao
        const done = new Set((p.questionHistory || []).filter((q) => q.askerPlayerId === bot.id && q.targetPlayerId === target.id).map((q) => q.questionNumber));
        const priorities = [9, 10, 11, 8, 2, 5, 1, 7, 3, 4, 6];
        const fresh = priorities.filter((n) => !done.has(n));
        const qn = pickRanked(fresh, bot) || 8;
        const suits = ['spades', 'hearts', 'clubs', 'diamonds'] as const;
        const params = {
          positions1Based: [...known.keys()].sort((a, b) => Number(!!known[a]) - Number(!!known[b])).slice(0, 3).map((i) => i + 1) as [number, number, number],
          targetValue: pickOne([7, 8, 6, 9, 5]) || 7,
          targetSuit: suits[(p.questionHistory || []).filter((q) => q.targetPlayerId === target.id && q.questionNumber === 8).length % suits.length]
        };
        const question = formatOfficialQuestionText(qn, params);
        const answer = hand.length === 8 ? computeOfficialQuestionAnswer(qn, hand, params).summaryText : 'Respondido na mesa';
        const entry = {
          id: `pv-q-${Date.now()}`,
          roundNumber: p.auctionRound,
          askerPlayerId: bot.id,
          askerName: bot.name,
          targetPlayerId: target.id,
          targetName: target.name,
          questionNumber: qn,
          formattedQuestion: question,
          answerSummary: answer,
          timestamp: Date.now()
        };
        return say(
          {
            ...prev,
            perguntasEVerdades: {
              ...p,
              selectedQuestionNumber: qn,
              targetOpponentId: target.id,
              selectedPositionsQ1: params.positions1Based,
              selectedValueQ7: params.targetValue as never,
              selectedSuitQ8: params.targetSuit,
              questionHistory: [entry as never, ...(p.questionHistory || [])]
            }
          },
          bot,
          `${question} → ${answer}`
        );
      }
    };
  }
  return null;
};

export const ADAPTERS_PHASE2: Record<string, Adapter> = {
  estadios: geoguess,
  pontinhos,
  'mega-resenha': mega,
  'com-terra': comTerra,
  'perguntas-e-verdades': pv
};
