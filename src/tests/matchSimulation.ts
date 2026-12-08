// Simulacao headless: partidas inteiras com IA em todas as vagas e o "diretor" tomando decisoes aleatorias.
import { generateRoundContent } from '../utils/aiGameGenerator.ts';
import { DEFAULT_GAME_CUSTOM_CONFIG, type GameId, type GameRoom, type TeamId } from '../types/game.ts';
import { createDefaultRoom } from '../utils/roomManager.ts';
import { buildStartedRoundUpdater } from '../app/buildStartedRoundUpdater.ts';
import { buildNextRoundUpdater } from '../app/buildNextRoundUpdater.ts';
import { computeRoundTeamPoints } from '../utils/roundPoints.ts';
import { filterTiebreakRound } from '../app/tiebreak.ts';
import { accumulateRoundPlayerScores } from '../utils/sessionPersistence.ts';
import { ALL_ADAPTERS } from '../ai/registry.ts';
import { FAIXA_TARGET, requestFaixaReveal } from '../utils/naSuaFaixaEngine.ts';
import { newBotPlayer, type BotLevel } from '../ai/bots.ts';
import { applyMimicaOutcome, finishMimicaRound } from '../utils/mimicaEngine.ts';
import { applyMegaOutcome, finishMegaRound } from '../utils/megaResenhaEngine.ts';
import { revealRepetente, allRepetenteSubmitted } from '../utils/repetenteEngine.ts';
import { giveUpRound } from '../utils/respostasEngine.ts';
import { finishQuemSouEuRound } from '../utils/quemSouEuEngine.ts';
import { giveUpEstadio, judgeEstadio } from '../utils/estadiosEngine.ts';
import { judgeGeoGuess, nextGeoStage, revealGeo, pendingGeoGuesses } from '../utils/geoguessEngine.ts';
import { callStop, startWriting, nextCategory, roundPoints } from '../utils/adedanhaEngine.ts';
import { endDrawing, finishSteal, markDrawn, skipWord } from '../utils/comoEuPintoEngine.ts';
import { evaluateLimiteRoundReveal } from '../utils/limiteRound.ts';
import { applyProibidoCardOutcome } from '../utils/proibidoRound.ts';
import { getActiveTeamIds, getNextTeamId } from '../utils/teamUtils.ts';
import { newNotaSecretId, notaSecretOf, revealNotaSecret, storeNotaSecret } from '../utils/notaSecret.ts';
import { computeNotaRoundPoints } from '../components/SpinningNumberWheel.tsx';
import {
  applyRoundEndTokenRecharge,
  checkMatchSeriesWin,
  dealValidRandomHand,
  resolveTokenAuction,
  verifyTruthDeclaration
} from '../utils/perguntasEVerdadesEngine.ts';
import { applyPVMatchWinner } from '../app/pvMatchWinner.ts';
import { bpScore } from '../utils/bpEngine.ts';
import { forceAdvance, isStuck } from '../utils/comTerraEngine.ts';
import type { ComTerraState } from '../types/game.ts';

const g = globalThis as any;
if (!g.window) g.window = { setTimeout, clearTimeout, location: { search: '', origin: 'http://x' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };

const rnd = (n: number) => Math.floor(Math.random() * n);

/** Math.random com semente (mulberry32) enquanto `fn` roda: a mesma semente repete a mesma partida. */
export async function withSeed<T>(seed: number, fn: () => Promise<T>): Promise<T> {
  const original = Math.random;
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return await fn();
  } finally {
    Math.random = original;
  }
}
const LEVELS: BotLevel[] = ['facil', 'medio', 'dificil', 'impossivel'];

function makeRoom(n: number, teamCount: 2 | 3 | 4): GameRoom {
  const r = createDefaultRoom('SIM', 'host');
  const players: any[] = [];
  for (let i = 0; i < n; i++) {
    const b = newBotPlayer(LEVELS[i % 4], players);
    players.push({ ...b, team: (['A', 'B', 'C', 'D'][i % teamCount]) as TeamId, isVip: i === 0, score: 0, powerCards: {}, connected: true, lastActive: 0 });
  }
  return { ...r, screen: 'lobby', players, teamCount, customConfig: { ...DEFAULT_GAME_CUSTOM_CONFIG, teamCount, contentSource: 'bank' } as any, maxRounds: 4, timerConfig: 0 };
}

/** um passo do diretor (TV); devolve true quando a rodada acabou */
function hostStep(room: GameRoom): { room: GameRoom; done: boolean } {
  switch (room.activeGame) {
    case 'limite': {
      // a TV revela quando todos chutaram (ou o tempo acabou) e confirma os pontos
      const l = room.limite!;
      if (l.phase === 'SCORING') return { room, done: true };
      if (l.phase === 'QUESTION') return { room: { ...room, limite: { ...l, phase: 'SECRET_GUESS' } }, done: false };
      const everyone = room.players.every((p) => l.submittedPlayers.includes(p.id));
      if (everyone || Math.random() < 0.03) return { room: { ...room, limite: evaluateLimiteRoundReveal({ ...l, phase: 'REVEAL' }) }, done: false };
      return { room, done: false };
    }
    case 'duvido': {
      const d = room.duvido!;
      if (d.phase === 'RESULT') return { room, done: true };
      if (d.phase === 'BLINDFOLD' || d.phase === 'SECRET_CATEGORY') return { room: { ...room, duvido: { ...d, phase: 'AUCTION' } }, done: false };
      const teams = getActiveTeamIds(room);
      if (d.phase === 'AUCTION' && d.currentBidTeam && Math.random() < 0.03) {
        // a equipe da vez grita "DUVIDO!"
        return { room: { ...room, duvido: { ...d, phase: 'EXECUTION', challengedTeam: d.currentBidTeam, challengedPlayerId: d.blindfoldedPlayers?.[d.currentBidTeam] || null } }, done: false };
      }
      if (d.phase === 'EXECUTION' && Math.random() < 0.02) {
        // o tempo acabou antes de completar a lista: ponto para quem duvidou
        const winner = getNextTeamId(d.challengedTeam || teams[0], teams);
        return { room: { ...room, duvido: { ...d, phase: 'RESULT', timerActive: false, resultWinnerTeam: winner, resultReason: 'tempo esgotado' } }, done: false };
      }
      return { room, done: false };
    }
    case 'proibido': {
      const p = room.proibido!;
      if (p.phase === 'READY') return { room: { ...room, proibido: { ...p, phase: 'PLAYING' } }, done: false };
      if (p.phase === 'SUMMARY') return { room, done: true };
      const r = Math.random();
      if (r < 0.03) return { room: { ...room, proibido: { ...p, phase: 'SUMMARY', timerActive: false } }, done: false };
      if (r < 0.1) return { room: { ...room, proibido: applyProibidoCardOutcome(p, 'foul').nextState }, done: false };
      return { room, done: false };
    }
    case 'nota': {
      const n = room.nota!;
      if (n.phase === 'STEP_4_REVEAL') return { room, done: true };
      if (n.phase === 'STEP_1_DRAW') {
        const secretId = newNotaSecretId();
        const min = n.scaleMin ?? 1;
        storeNotaSecret(secretId, min + rnd((n.scaleMax || 10) - min + 1));
        return { room: { ...room, nota: { ...n, secretScore: undefined, secretId, phase: 'STEP_2_CLUE_1', drawSubState: 'BLINDFOLD_WARNING' } }, done: false };
      }
      if (n.phase === 'STEP_2_CLUE_1') {
        const spoke = room.botSay?.playerId === n.speakerPlayerId;
        return spoke || Math.random() < 0.05 ? { room: { ...room, nota: { ...n, phase: 'STEP_3_CLUE_2' } }, done: false } : { room, done: false };
      }
      const ids = room.players.map((p) => p.id);
      const voted = ids.filter((id) => id !== n.speakerPlayerId).every((id) => n.votes?.[id] !== undefined);
      if (!voted && Math.random() > 0.03) return { room, done: false };
      // a TV revela e o diretor marca quem acertou a nota
      const secret = notaSecretOf(n);
      const selected = ids.filter((id) => id !== n.speakerPlayerId && n.votes?.[id] === secret);
      const calc = computeNotaRoundPoints(ids, n.speakerPlayerId, selected);
      return {
        room: { ...room, nota: { ...revealNotaSecret(n), phase: 'STEP_4_REVEAL', revealSubState: 'SCORING', selectedCorrectPlayerIds: calc.correctVoters, correctVoters: calc.correctVoters, pointsAwarded: calc.pointsAwarded } },
        done: false
      };
    }
    case 'tem-ou-nao-tem': {
      const t = room.temOuNaoTem!;
      if (t.phase === 'ROUND_END') return { room, done: true };
      if (t.phase === 'FACEOFF') return { room: { ...room, temOuNaoTem: { ...t, phase: 'GUESSING' } }, done: false };
      if (Math.random() < 0.01) return { room: { ...room, temOuNaoTem: { ...t, phase: 'ROUND_END' } }, done: false };
      return { room, done: false };
    }
    case 'perguntas-e-verdades':
      return pvHostStep(room);
    case 'com-terra': {
      const ct = room.comTerra as ComTerraState;
      if (ct.phase === 'SUMMARY') return { room, done: true };
      if (ct.bp?.finished) {
        const pointsAwarded: Record<string, number> = {};
        ct.bp.order.forEach((id) => (pointsAwarded[id] = bpScore(ct.bp!, id)));
        return { room: { ...room, comTerra: { ...ct, phase: 'SUMMARY', pointsAwarded } }, done: false };
      }
      if (!ct.bp && isStuck(ct)) return { room: { ...room, comTerra: forceAdvance(ct) }, done: false };
      return { room, done: false };
    }
    case 'na-sua-faixa': {
      const round = room.naSuaFaixa!;
      if (round.phase === 'REVEAL') return { room, done: true };
      return round.phase === 'COVERED'
        ? { room: { ...room, naSuaFaixa: requestFaixaReveal(round) }, done: false }
        : { room, done: false };
    }
    case 'mimica': {
      const m = room.mimica!;
      if (m.phase === 'READY') return { room: { ...room, mimica: { ...m, phase: 'PLAYING' } }, done: false };
      if (m.phase === 'SUMMARY') return { room, done: true };
      const r = Math.random();
      return { room: { ...room, mimica: r < 0.1 ? finishMimicaRound(m) : applyMimicaOutcome(m, r < 0.6 ? 'correct' : 'skipped') }, done: false };
    }
    case 'mega-resenha': {
      const m = room.megaResenha!;
      if (m.phase === 'READY') return { room: { ...room, megaResenha: { ...m, phase: 'PLAYING' } }, done: false };
      if (m.phase === 'SUMMARY') return { room, done: true };
      const r = Math.random();
      return { room: { ...room, megaResenha: r < 0.1 ? finishMegaRound(m) : applyMegaOutcome(m, r < 0.6 ? 'correct' : 'skipped') }, done: false };
    }
    case 'repetente': {
      const s = room.repetente!;
      if (s.phase === 'READY') return { room: { ...room, repetente: { ...s, phase: 'WRITING' } }, done: false };
      if (s.phase === 'REVEAL') return { room, done: true };
      if (allRepetenteSubmitted(s) || Math.random() < 0.05) return { room: { ...room, repetente: revealRepetente(s) }, done: false };
      return { room, done: false };
    }
    case 'respostas-sem-perguntas': {
      const s = room.respostasSemPerguntas!;
      if (s.phase === 'READY') return { room: { ...room, respostasSemPerguntas: { ...s, phase: 'PLAYING' } }, done: false };
      if (s.phase === 'SUMMARY') return { room, done: true };
      if (Math.random() < 0.02) return { room: { ...room, respostasSemPerguntas: giveUpRound(s) }, done: false };
      return { room, done: false };
    }
    case 'quem-sou-eu':
    case 'onde-estou': {
      const s = room.quemSouEu!;
      if (s.phase === 'READY') return { room: { ...room, quemSouEu: { ...s, phase: 'PLAYING' } }, done: false };
      if (s.phase === 'SUMMARY') return { room, done: true };
      if (Math.random() < 0.01) return { room: { ...room, quemSouEu: finishQuemSouEuRound(s) }, done: false };
      return { room, done: false };
    }
    case 'pontinhos': {
      const s = room.pontinhos!;
      if (s.phase === 'READY') return { room: { ...room, pontinhos: { ...s, phase: 'PLAYING' } }, done: false };
      if (s.phase === 'SUMMARY') return { room, done: true };
      const ids = room.players.map((p) => p.id);
      const r = Math.random();
      return { room: { ...room, pontinhos: r < 0.05 ? giveUpEstadio(s) : judgeEstadio(s, r < 0.35, ids) }, done: false };
    }
    case 'estadios': {
      const s = room.geoguess!;
      if (s.phase === 'READY') return { room: { ...room, geoguess: { ...s, phase: 'PLAYING' } }, done: false };
      if (s.phase === 'REVEAL') return { room, done: true };
      const ids = room.players.map((p) => p.id);
      const pend = pendingGeoGuesses(s);
      if (pend.length) {
        const pid = (pend[0] as any).playerId ?? pend[0];
        return { room: { ...room, geoguess: judgeGeoGuess(s, pid, Math.random() < 0.4, ids) }, done: false };
      }
      const nxt = nextGeoStage(s);
      return { room: { ...room, geoguess: nxt === s || Math.random() < 0.05 ? revealGeo(s) : nxt }, done: false };
    }
    case 'adedanha': {
      const s = room.adedanha!;
      if (s.phase === 'READY') return { room: { ...room, adedanha: startWriting(s) }, done: false };
      if (s.phase === 'SUMMARY') return { room, done: true };
      if (s.phase === 'WRITING' && Object.keys(s.submitted).length >= s.playerIds.length) return { room: { ...room, adedanha: callStop(s, null) }, done: false };
      if (s.phase === 'WRITING' && Math.random() < 0.05) return { room: { ...room, adedanha: callStop(s, null) }, done: false };
      if (s.phase === 'STOPPING') return { room: { ...room, adedanha: { ...s, phase: 'VOTING', voteIndex: 0 } }, done: false };
      if (s.phase === 'VOTING') {
        const nx = nextCategory(s);
        return { room: { ...room, adedanha: nx === s ? { ...s, phase: 'SUMMARY', pointsAwarded: roundPoints(s) } : nx }, done: false };
      }
      return { room, done: false };
    }
    case 'como-eu-pinto': {
      const s = room.comoEuPinto!;
      if (s.phase === 'READY') return { room: { ...room, comoEuPinto: { ...s, phase: 'PLAYING', tvRevealGate: false, padPassGate: false } as any }, done: false };
      if (s.phase === 'SUMMARY') return { room, done: true };
      if (s.phase === 'STEAL') return { room: { ...room, comoEuPinto: finishSteal(s) }, done: false };
      const r = Math.random();
      return { room: { ...room, comoEuPinto: r < 0.1 ? endDrawing(s) : r < 0.6 ? markDrawn(s) : skipWord(s) }, done: false };
    }
  }
  throw new Error('jogo sem diretor: ' + room.activeGame);
}

/** Diretor do Perguntas e Verdades: maos prontas, leilao, vez do vencedor, tentativa de verdade e fim da serie. */
function pvHostStep(room: GameRoom): { room: GameRoom; done: boolean } {
  const s = room.perguntasEVerdades!;
  // só quem está na mesa (até 6): quem assiste não dá lance nem joga
  const inMatch = room.players.filter((p) => Object.prototype.hasOwnProperty.call(s.tokens || {}, p.id)).map((p) => p.id);
  const ids = inMatch.length ? inMatch : room.players.map((p) => p.id);
  const set = (patch: Partial<typeof s>) => ({ room: { ...room, perguntasEVerdades: { ...s, ...patch } }, done: false });
  if (s.phase === 'VICTORY' || s.phase === 'FINISHED') {
    // nova rodada da serie: maos novas e fichas de volta a 10
    return set({
      phase: 'DECK_SETUP', matchRoundNumber: (s.matchRoundNumber || 1) + 1, winnerPlayerId: null, auctionRound: 1,
      playerHands: Object.fromEntries(ids.map((id) => [id, []])), handReady: {}, tokens: Object.fromEntries(ids.map((id) => [id, 10])),
      revealedCards: Object.fromEntries(ids.map((id) => [id, new Array(8).fill(false)])), currentBids: {}, bidSubmitted: {}, questionHistory: [], savedTruthSlotsByTarget: {}
    });
  }
  if (s.phase === 'DECK_SETUP') {
    if (ids.every((id) => s.handReady?.[id])) return set({ phase: 'TOKEN_AUCTION' });
    if (Math.random() < 0.05) {
      // a TV distribui as maos que faltam
      const hands = { ...s.playerHands };
      const ready = { ...s.handReady };
      ids.forEach((id) => {
        if (!ready[id]) {
          hands[id] = dealValidRandomHand(Object.values(hands).flat().map((c) => c.id));
          ready[id] = true;
        }
      });
      return set({ playerHands: hands, handReady: ready });
    }
    return { room, done: false };
  }
  if (s.phase === 'TOKEN_AUCTION') {
    if (s.auctionRevealPending) return set({ phase: 'PLAYER_ACTION', auctionRevealPending: false, auctionOutcomeType: null });
    if (!ids.every((id) => s.bidSubmitted?.[id])) return { room, done: false };
    const lastIdx = ids.indexOf(s.activeTurnPlayerId || '');
    const tableOrder = ids.map((_, i) => ids[(Math.max(0, lastIdx) + 1 + i) % ids.length]);
    const res = resolveTokenAuction(s.tokens, s.currentBids, s.tokenAlertLight, tableOrder);
    const winner = res.winnerPlayerId || tableOrder[0];
    return set({
      tokens: res.updatedTokens, tokenAlertLight: res.updatedAlertLights, auctionRevealPending: true,
      auctionOutcomeType: res.status === 'WINNER' ? 'WIN' : 'NO_BIDS', activeTurnPlayerId: winner, auctionWinnerId: winner,
      targetOpponentId: ids.find((id) => id !== winner) || null
    });
  }
  if (s.phase === 'PLAYER_ACTION') {
    const asker = s.activeTurnPlayerId || ids[0];
    const asked = (s.questionHistory || []).some((q) => q.askerPlayerId === asker && q.roundNumber === s.auctionRound);
    const wantsTruth = Boolean(s.targetOpponentId && s.savedTruthSlotsByTarget?.[s.targetOpponentId]);
    if (!asked && !wantsTruth && Math.random() > 0.05) return { room, done: false };
    // a cada pergunta, chance crescente de o jogador da vez tentar a verdade (e acertar)
    const target = s.targetOpponentId || ids.find((id) => id !== asker)!;
    const hand = s.playerHands?.[target] || [];
    const attempt = wantsTruth || Math.random() < Math.min(0.5, 0.04 * s.auctionRound);
    const guess = hand.map((c) => (Math.random() < 0.85 ? c.value : 1));
    if (attempt && hand.length === 8 && verifyTruthDeclaration(guess, hand).allCorrect) {
      const wins = { ...(s.roundWinsByPlayer || {}), [asker]: (s.roundWinsByPlayer?.[asker] || 0) + 1 };
      const series = checkMatchSeriesWin(wins, s.totalMatchRounds || 1, s.matchRoundNumber || 1);
      if (series.matchFinished) {
        const winnerId = series.matchWinnerPlayerId || asker;
        return { room: applyPVMatchWinner(room, winnerId, 'descobriu as 8 cartas'), done: true };
      }
      return set({ phase: 'VICTORY', winnerPlayerId: asker, roundWinsByPlayer: wins });
    }
    const recharged = applyRoundEndTokenRecharge(s.tokens, s.tokenAlertLight, 2, ids);
    const next = ids[(ids.indexOf(asker) + 1) % ids.length];
    return set({
      phase: 'TOKEN_AUCTION', auctionRound: s.auctionRound + 1, tokens: recharged.updatedTokens, tokenAlertLight: recharged.updatedAlertLights,
      currentBids: {}, bidSubmitted: {}, auctionRevealPending: false, activeTurnPlayerId: next, targetOpponentId: ids.find((id) => id !== next) || null,
      savedTruthSlotsByTarget: {}
    });
  }
  return { room, done: false };
}

async function startRound(room: GameRoom, gameId: GameId): Promise<GameRoom> {
  const cfg = { ...DEFAULT_GAME_CUSTOM_CONFIG, ...(room.customConfig || {}), contentSource: 'bank' } as any;
  const generated = await generateRoundContent(gameId, room.theme, cfg, room.usedRoundSignatures || [], 'medio');
  return buildStartedRoundUpdater({ customTimer: 0, customMaxRounds: room.maxRounds, customConfigOverride: undefined, gameId, data: generated.data, currentUserId: 'host', effectiveTheme: 'Geral', generated, customTheme: '' })(room);
}

export interface SimResult { game: GameId; n: number; teams: number; rounds: number; steps: number; problems: string[]; roles: string[] }

export async function simulate(gameId: GameId, n: number, teamCount: 2 | 3 | 4 = 2, maxRounds = 4): Promise<SimResult> {
  let room = { ...makeRoom(n, teamCount), maxRounds };
  const problems: string[] = [];
  const roles: string[] = [];
  const ptsSum: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  let rounds = 0;
  let steps = 0;
  room = await startRound(room, gameId);
  for (let guard = 0; guard < (gameId === 'na-sua-faixa' ? 300 : 40) && room.screen !== 'game-over'; guard++) {
    rounds++;
    roles.push(roleOf(room));
    let done = false;
    for (let step = 0; step < 4000 && !done; step++) {
      // IAs jogam
      for (const bot of room.players) {
        const ad = ALL_ADAPTERS[room.activeGame!];
        let mv = null;
        try { mv = ad?.(room, bot); } catch (e) { problems.push(`adapter lancou: ${(e as Error).message}`); }
        if (mv && Math.random() < 0.5) {
          try { room = mv.apply(room, undefined); } catch (e) { problems.push(`apply lancou: ${(e as Error).message}`); }
        }
      }
      const h = hostStep(room);
      room = h.room;
      done = h.done;
      steps++;
    }
    if (!done) { problems.push(`rodada ${room.roundNumber} nao terminou`); break; }
    if (room.screen === 'game-over') {
      // Perguntas e Verdades fecha a partida direto (applyPVMatchWinner), sem passar pela proxima rodada
      const winTeam = room.players.find((p) => p.id === room.perguntasEVerdades?.winnerPlayerId)?.team;
      const last = room.sessionStats.history.at(-1);
      const pvWinner = last?.winnerPlayerIds?.[0];
      const team = winTeam || room.players.find((p) => p.id === pvWinner)?.team;
      if (team) ptsSum[team] += 100;
      break;
    }
    const pts = filterTiebreakRound(room, computeRoundTeamPoints(room), accumulateRoundPlayerScores(room)).roundPts;
    for (const t of Object.keys(pts)) {
      if (!Number.isFinite(pts[t as TeamId])) problems.push(`pontos nao finitos ${t}`);
      ptsSum[t] += pts[t as TeamId];
    }
    const before = room.roundNumber;
    room = buildNextRoundUpdater({ setSuddenDeathBanner: () => {}, duvidoEndsEarly: false } as any)(room);
    if (room.screen === 'game-over') break;
    if (room.roundNumber !== before + 1) problems.push(`rodada nao avancou (${before} -> ${room.roundNumber})`);
    room = await startRound(room, gameId);
  }
  if (room.screen !== 'game-over') problems.push('partida nao terminou');
  if (gameId === 'na-sua-faixa' && !room.players.some((p) => (p.score || 0) >= FAIXA_TARGET)) {
    problems.push('partida acabou sem atingir a meta de pontos');
  }
  for (const t of ['A', 'B', 'C', 'D'] as TeamId[]) {
    const sc = room.teams[t]?.score || 0;
    if (Math.abs(sc - ptsSum[t]) > 1e-9) problems.push(`placar ${t}=${sc} != soma das rodadas ${ptsSum[t]}`);
  }
  const playerSum = room.players.reduce((a, p) => a + (p.score || 0), 0);
  for (const p of room.players) if (!Number.isFinite(p.score)) problems.push(`score nao finito ${p.id}`);
  const h = room.sessionStats.history.at(-1);
  if (!h) problems.push('sem historico');
  return { game: gameId, n, teams: teamCount, rounds, steps, problems: [...new Set(problems)], roles: roles.concat([`playerSum=${playerSum}`]) };
}

function roleOf(r: GameRoom): string {
  switch (r.activeGame) {
    case 'na-sua-faixa': return r.naSuaFaixa!.subjectId;
    case 'mimica': return `${r.mimica!.mimeTeam}:${r.mimica!.mimePlayerId}>${r.mimica!.guesserPlayerId}`;
    case 'mega-resenha': return `${r.megaResenha!.team}:${r.megaResenha!.giverPlayerId}>${r.megaResenha!.guesserPlayerId}`;
    case 'como-eu-pinto': return `${r.comoEuPinto!.drawTeam}:${r.comoEuPinto!.drawerPlayerId}>${r.comoEuPinto!.guesserPlayerId}`;
    case 'respostas-sem-perguntas': return `1o:${r.respostasSemPerguntas!.turnPlayerId}`;
    case 'pontinhos': return `1o:${r.pontinhos!.turnPlayerId}`;
    case 'quem-sou-eu': case 'onde-estou': return `1o:${r.quemSouEu!.turnPlayerId}`;
    case 'repetente': return r.repetente!.groups.map((g) => g.playerIds.join('+')).join(' | ');
    default: return '';
  }
}

