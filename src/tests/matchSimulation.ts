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

const g = globalThis as any;
if (!g.window) g.window = { setTimeout, clearTimeout, location: { search: '', origin: 'http://x' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };

const rnd = (n: number) => Math.floor(Math.random() * n);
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

async function startRound(room: GameRoom, gameId: GameId): Promise<GameRoom> {
  const cfg = { ...DEFAULT_GAME_CUSTOM_CONFIG, ...(room.customConfig || {}), contentSource: 'bank' } as any;
  const generated = await generateRoundContent(gameId, room.theme, cfg, room.usedRoundSignatures || [], 'medio');
  return buildStartedRoundUpdater({ customTimer: 0, customMaxRounds: room.maxRounds, customConfigOverride: undefined, gameId, data: generated.data, currentUserId: 'host', effectiveTheme: 'Geral', generated, customTheme: '' })(room);
}

export interface SimResult { game: GameId; n: number; teams: number; rounds: number; problems: string[]; roles: string[] }

export async function simulate(gameId: GameId, n: number, teamCount: 2 | 3 | 4 = 2, maxRounds = 4): Promise<SimResult> {
  let room = { ...makeRoom(n, teamCount), maxRounds };
  const problems: string[] = [];
  const roles: string[] = [];
  const ptsSum: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  let rounds = 0;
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
    }
    if (!done) { problems.push(`rodada ${room.roundNumber} nao terminou`); break; }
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
  return { game: gameId, n, teams: teamCount, rounds, problems: [...new Set(problems)], roles: roles.concat([`playerSum=${playerSum}`]) };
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

