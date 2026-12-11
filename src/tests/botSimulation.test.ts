import assert from 'node:assert/strict';
import test from 'node:test';
import { simulateDesembola } from './desembolaSimulation';
import { ALL_ADAPTERS, BOT_READY_GAMES } from '../ai/registry';
import { FAIXA_CARDS } from '../data/naSuaFaixaBank';
import { buildFaixaState, chooseFaixaSide, guessFaixa, requestFaixaReveal } from '../utils/naSuaFaixaEngine';
import { revealSavedFaixaLine, saveFaixaLine } from '../utils/naSuaFaixaSecret';
import { bpPlacements } from '../ai/adapters2';
import { DEFAULT_GAME_CUSTOM_CONFIG, type GameId, type GameRoom, type Player } from '../types/game';
import { CURATED_DUVIDO, CURATED_LIMITE, CURATED_NOTA, CURATED_TEM_OU_NAO_TEM } from '../data/curatedRounds';
import { GEO_LOCAIS } from '../data/geoguessBank';
import { PONTINHOS } from '../data/pontinhosBank';
import { QUEM_SOU_EU_IDENTITIES } from '../data/quemSouEuIdentities';
import { ONDE_ESTOU_MOMENTS } from '../data/ondeEstouMoments';
import { REPETENTE_THEMES } from '../data/repetenteThemes';
import { RESPOSTAS_QUESTIONS } from '../data/respostasSemPerguntas';
import { applyTemGuess } from '../utils/temGuess';
import { evaluateLimiteRoundReveal } from '../utils/limiteRound';
import { buildGeoGuessState, judgeGeoGuess, nextGeoStage, submitGeoGuess } from '../utils/geoguessEngine';
import { buildEstadiosState, judgeEstadio } from '../utils/estadiosEngine';
import { buildBPState, areaSpots, bpCurrent, bpPlace, bpTakeReward, bpPass, bpPlaceArea, rewardOptions, bpScore } from '../utils/bpEngine';
import { allOrientations, boardFor, buildComTerraState, canPlaceAt, canTarget, discardPiece, mulberry32, pickPiece, placePiece, playerStage, ranking, resolveAction, skipAction } from '../utils/comTerraEngine';
import { buildAdedanhaState, nextCategory, roundPoints, startWriting, submitAnswers } from '../utils/adedanhaEngine';
import { buildQuemSouEuState, recordCorrectGuess, recordWrongGuess } from '../utils/quemSouEuEngine';
import { buildRepetenteState, computeRepetenteResult, submitRepetenteAnswer } from '../utils/repetenteEngine';
import { buildRespostasState, judgeGuess, pickPosition } from '../utils/respostasEngine';
import { applyMimicaOutcome, buildMimicaState, finishMimicaRound } from '../utils/mimicaEngine';
import { addClue, applyMegaOutcome, buildMegaResenhaState, finishMegaRound } from '../utils/megaResenhaEngine';
import { buildComoEuPintoState, endDrawing, markDrawn, pintoRoundPoints } from '../utils/comoEuPintoEngine';
import { applyProibidoCardOutcome } from '../utils/proibidoRound';
import { dealValidRandomHand, resolveTokenAuction } from '../utils/perguntasEVerdadesEngine';

const players = (level: string): Player[] => ['A', 'B'].map((team, i) => ({
  id: `ia-${level}-${i + 1}`, name: `Bot ${i + 1}`, team, score: 0, connected: true
} as Player));
const sample = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const collect = (values: Record<string, number>, keys: string[]) => keys.map((key) => values[key] || 0);

type Outcome = { points: number[]; actions: number; valid: number; finished: boolean; delays: number[] };

async function match(game: GameId, index: number, level: string, random: boolean): Promise<Outcome> {
  const bots = players(level);
  if (index % 2) bots.reverse();
  const [a, b] = bots;
  const ids = bots.map(({ id }) => id);
  let room = { roomId: 'sim', hostId: 'host', theme: '', screen: 'playing', activeGame: game, roundNumber: index + 1, maxRounds: 1, players: bots, timerConfig: 0, config: DEFAULT_GAME_CUSTOM_CONFIG } as unknown as GameRoom;
  let actions = 0;
  let valid = 0;
  const delays: number[] = [];
  const done = new Set<string>();
  const advance = (next: GameRoom) => {
    actions++;
    if (next !== room) valid++;
    room = next;
  };
  const step = async (bot: Player, randomMove?: () => GameRoom) => {
    if (random && randomMove) {
      advance(randomMove());
      return true;
    }
    const move = ALL_ADAPTERS[game](room, bot);
    if (!move || done.has(move.key)) return false;
    done.add(move.key);
    const input = await move.think?.();
    delays.push(move.delay);
    const next = move.apply(room, input);
    advance(next);
    return true;
  };
  const result = (points: number[], finished = true): Outcome => ({ points, actions, valid, finished, delays });
  const from = <T,>(bank: readonly T[]) => bank[index % bank.length];

  switch (game) {
    case 'desembola': {
      const simulation = simulateDesembola('diario', 2, index + 1, [level], random);
      actions = Object.values(simulation.delays).flat().length;
      valid = Object.values(simulation.submissions).reduce((sum, value) => sum + value, 0);
      delays.push(...Object.values(simulation.delays).flat());
      return result(simulation.room.players.map((player) => player.score), simulation.room.screen === 'game-over');
    }
    case 'na-sua-faixa': {
      room.roundNumber = 1;
      room.naSuaFaixa = buildFaixaState(from(FAIXA_CARDS), ids, 1);
      await step(a, () => ({ ...room, naSuaFaixa: chooseFaixaSide(room.naSuaFaixa!, a.id, 0) }));
      await step(a, () => ({ ...room, naSuaFaixa: saveFaixaLine(room.naSuaFaixa!, a.id, Math.floor(Math.random() * 1001)) }));
      await step(b, () => ({ ...room, naSuaFaixa: guessFaixa(room.naSuaFaixa!, b.id, { start: Math.floor(Math.random() * 861), value: 3 }) }));
      room.naSuaFaixa = requestFaixaReveal(room.naSuaFaixa);
      await step(a, () => ({ ...room, naSuaFaixa: revealSavedFaixaLine(room.naSuaFaixa!, a.id) }));
      return result(collect(room.naSuaFaixa.pointsAwarded, ids), room.naSuaFaixa.phase === 'REVEAL');
    }
    case 'limite': {
      const roundData = from(CURATED_LIMITE);
      const exact = roundData.valor_exato;
      room.limite = {
        phase: 'SECRET_GUESS', roundData, guesses: {}, submittedPlayers: [], powerCardsPlayed: {},
        callTimerRemaining: 0, timerActive: false, timerSeconds: 0, revealedOrder: false, winners: [],
        bustedPlayers: [], closestDifference: 0, pointsAwarded: {}
      };
      for (const bot of bots) await step(bot, () => ({
        ...room, limite: { ...room.limite!, guesses: { ...room.limite!.guesses, [bot.id]: Math.round(exact * (Math.random() * 2)) } }
      }));
      return result(collect(evaluateLimiteRoundReveal(room.limite).pointsAwarded, ids));
    }
    case 'tem-ou-nao-tem': {
      const roundData = from(CURATED_TEM_OU_NAO_TEM);
      room.temOuNaoTem = {
        phase: 'GUESSING', activeTeam: a.team, roundData, items: roundData.respostas.map((item) => ({ ...item, revealed: false })),
        turnStepIndex: 0, strikes: { A: 0, B: 0 }, roundScore: { A: 0, B: 0 }, maxStrikes: 2, eliminatedTeams: [], freeDomainTeam: null
      } as NonNullable<GameRoom['temOuNaoTem']>;
      for (let i = 0; i < 30 && room.temOuNaoTem.phase === 'GUESSING'; i++) {
        const bot = bots.find((player) => player.team === room.temOuNaoTem!.activeTeam)!;
        if (!bot) break;
        await step(bot, () => applyTemGuess(room, bot.team, sample([...roundData.respostas.map((entry) => entry.texto), 'Batata'])));
      }
      return result(collect(room.temOuNaoTem.roundScore, bots.map((bot) => bot.team)), (room.temOuNaoTem.phase as string) === 'ROUND_END');
    }
    case 'duvido': {
      const roundData = from(CURATED_DUVIDO);
      room.duvido = {
        phase: 'AUCTION', roundData, currentBid: 0, currentBidTeam: null, activeTurnTeam: a.team,
        negotiators: { [a.team]: a.id, [b.team]: b.id }, blindfoldedPlayers: {}, validCount: 0
      } as NonNullable<GameRoom['duvido']>;
      for (let i = 0; i < 50; i++) {
        const d = room.duvido;
        if (d.phase === 'RESULT') break;
        const bot = bots.find((player) => player.team === (d.phase === 'AUCTION' ? d.activeTurnTeam : d.challengedTeam))!;
        const other = bots.find((player) => player.id !== bot.id)!;
        await step(bot, () => {
          if (d.phase === 'AUCTION') {
            const next = d.currentBidTeam && Math.random() < 0.35
              ? { ...d, phase: 'EXECUTION' as const, challengedTeam: d.currentBidTeam }
              : { ...d, currentBid: d.currentBid + sample([1, 2, 3]), currentBidTeam: bot.team, activeTurnTeam: other.team };
            return { ...room, duvido: next };
          }
          const hit = d.validCount < roundData.exemplos_validos.length && Math.random() < 0.5;
          const count = d.validCount + Number(hit);
          const winner = hit ? count >= d.currentBid ? bot.team : null : other.team;
          return { ...room, duvido: { ...d, validCount: count, phase: winner ? 'RESULT' : d.phase, resultWinnerTeam: winner } };
        });
      }
      return result(bots.map((bot) => Number(bot.team === room.duvido!.resultWinnerTeam)), (room.duvido.phase as string) === 'RESULT');
    }
    case 'nota': {
      const secretScore = 1 + index % 10;
      room.nota = { phase: 'STEP_2_CLUE_1', roundData: from(CURATED_NOTA), secretScore, speakerPlayerId: a.id, scaleMax: 10, votes: {} } as NonNullable<GameRoom['nota']>;
      await step(a);
      room.nota = { ...room.nota, phase: 'STEP_3_CLUE_2' };
      await step(a);
      await step(b, () => ({ ...room, nota: { ...room.nota!, votes: { [b.id]: 1 + Math.floor(Math.random() * 10) } } }));
      return result([Number(room.nota.votes[b.id] === secretScore)], room.nota.votes[b.id] !== undefined);
    }
    case 'adedanha': {
      const letter = from(['A', 'B', 'C', 'M', 'P', 'T']);
      let state = startWriting(buildAdedanhaState(bots, ['Animal', 'Fruta', 'Cor'], letter, 30, 'none'), 1);
      room.adedanha = state;
      for (const bot of bots) await step(bot, () => ({
        ...room, adedanha: submitAnswers(room.adedanha!, bot.id, [sample(['Cachorro', 'Bode', 'Macaco', 'Tigre']), sample(['Banana', 'Pera', 'Manga', 'Amora']), sample(['Azul', 'Marrom', 'Preto', 'Cinza'])])
      }));
      state = { ...room.adedanha, phase: 'VOTING' };
      for (let i = 0; i < state.categories.length; i++) {
        room.adedanha = state;
        for (const bot of bots) await step(bot);
        state = nextCategory(room.adedanha);
      }
      return result(collect(roundPoints(state), ids), state.phase === 'SUMMARY');
    }
    case 'repetente': {
      const theme = from(REPETENTE_THEMES);
      room.repetente = { ...buildRepetenteState({ theme: theme.tema, category: theme.categoria, groups: [{ id: 'coop', playerIds: ids }], timerSeconds: 30 }), phase: 'WRITING' };
      for (const bot of bots) await step(bot, () => ({ ...room, repetente: submitRepetenteAnswer(room.repetente!, bot.id, sample(['Pelé', 'Tênis', 'Café', 'Bola', 'Pizza', 'Cão'])) }));
      return result([computeRepetenteResult(room.repetente).groups[0].points], ids.every((id) => !!room.repetente!.answers[id]));
    }
    case 'respostas-sem-perguntas': {
      const item = from(RESPOSTAS_QUESTIONS);
      const options = RESPOSTAS_QUESTIONS.filter((entry) => entry.categoria === item.categoria);
      room.respostasSemPerguntas = { ...buildRespostasState(item, bots), phase: 'PLAYING' };
      for (let i = 0; i < 40 && room.respostasSemPerguntas.phase === 'PLAYING'; i++) {
        const state = room.respostasSemPerguntas;
        await step(bots.find(({ id }) => id === state.turnPlayerId)!, () => ({
          ...room, respostasSemPerguntas: state.step === 'pick'
            ? pickPosition(state, sample(state.words.flatMap((_, j) => state.revealed[j] ? [] : [j])))
            : judgeGuess(state, sample(options).resposta === item.resposta, ids)
        }));
      }
      return result(collect(room.respostasSemPerguntas.pointsAwarded, ids), (room.respostasSemPerguntas.phase as string) === 'SUMMARY');
    }
    case 'estadios': {
      const place = from(GEO_LOCAIS);
      room.geoguess = { ...buildGeoGuessState(place), phase: 'PLAYING' };
      while (room.geoguess.phase === 'PLAYING') {
        for (const bot of bots.filter(({ id }) => room.geoguess!.solvedAt[id] === undefined)) {
          await step(bot, () => {
            const text = sample(GEO_LOCAIS.filter((candidate) => candidate.pergunta === place.pergunta)).nome;
            return { ...room, geoguess: judgeGeoGuess(submitGeoGuess(room.geoguess!, bot.id, text), bot.id, text === place.nome, ids) };
          });
        }
        room.geoguess = nextGeoStage(room.geoguess);
      }
      return result(collect(room.geoguess.pointsAwarded, ids));
    }
    case 'pontinhos': {
      const clue = from(PONTINHOS);
      room.pontinhos = { ...buildEstadiosState({ ...clue, cidade: '', pais: '' }, bots), phase: 'PLAYING' };
      for (let i = 0; i < clue.pistas.length && room.pontinhos.phase === 'PLAYING'; i++) {
        const state = room.pontinhos;
        await step(bots.find(({ id }) => id === state.turnPlayerId)!, () => ({
          ...room, pontinhos: judgeEstadio(state, sample(PONTINHOS.filter(({ tema }) => tema === clue.tema)).nome === clue.nome, ids)
        }));
      }
      return result(collect(room.pontinhos.pointsAwarded, ids), (room.pontinhos.phase as string) !== 'PLAYING');
    }
    case 'quem-sou-eu':
    case 'onde-estou': {
      const pool = game === 'onde-estou' ? ONDE_ESTOU_MOMENTS : QUEM_SOU_EU_IDENTITIES;
      const chosen = [from(pool), pool[(index + 7) % pool.length]];
      room.quemSouEu = { ...buildQuemSouEuState(bots, chosen, 0, 8), phase: 'PLAYING' };
      for (let i = 0; i < 40 && room.quemSouEu.phase === 'PLAYING'; i++) {
        const state = room.quemSouEu;
        const bot = bots.find(({ id }) => id === state.turnPlayerId)!;
        await step(bot, () => {
          const entry = state.entries.find(({ playerId }) => playerId === bot.id)!;
          const hit = sample(pool.filter(({ categoria }) => categoria === entry.category)).nome === entry.identity;
          return { ...room, quemSouEu: hit ? recordCorrectGuess(state) : recordWrongGuess(state) };
        });
      }
      return result(collect(room.quemSouEu.pointsAwarded, ids), (room.quemSouEu.phase as string) === 'SUMMARY');
    }
    case 'mimica':
    case 'mega-resenha':
    case 'como-eu-pinto':
    case 'proibido': {
      const word = game === 'proibido' ? from(['Abacaxi', 'Tubarão', 'Titanic']) : from(['Cachorro', 'Casa', 'Bola', 'Avião', 'Gato', 'Pizza']);
      const words = [word];
      const timerSeconds = 35;
      if (game === 'mimica') {
        room.mimica = { ...buildMimicaState({ words, mimeTeam: a.team, mimePlayerId: a.id, guesserPlayerId: b.id, timerSeconds, roundNumber: 1 }), phase: 'PLAYING' };
        await step(a);
        for (let i = 0; i < 5 && room.mimica.phase === 'PLAYING'; i++) {
          await step(b, () => ({ ...room, mimica: applyMimicaOutcome(room.mimica!, Math.random() < 1 / 6 ? 'correct' : 'skipped') }));
          virtualTime += 5500;
        }
        return result([finishMimicaRound(room.mimica).roundScore]);
      }
      if (game === 'mega-resenha') {
        room.megaResenha = { ...buildMegaResenhaState({ words, team: a.team, giverPlayerId: a.id, guesserPlayerId: b.id, timerSeconds }), phase: 'PLAYING' };
        for (let i = 0; i < 6 && room.megaResenha.phase === 'PLAYING'; i++) {
          await step(a, () => ({ ...room, megaResenha: addClue(room.megaResenha!, sample(['Comida', 'Animal', 'Objeto', 'Brasil'])) }));
          await step(b, () => ({ ...room, megaResenha: Math.random() < 1 / 6 ? applyMegaOutcome(room.megaResenha!, 'correct') : room.megaResenha }));
        }
        return result([finishMegaRound(room.megaResenha).roundScore]);
      }
      if (game === 'como-eu-pinto') {
        room.comoEuPinto = { ...buildComoEuPintoState({ words, drawTeam: a.team, drawerPlayerId: a.id, guesserPlayerId: b.id, timerSeconds }), phase: 'PLAYING' };
        for (let i = 0; i < 16 && room.comoEuPinto.phase === 'PLAYING'; i++) {
          if (await step(a)) {
            await step(b, () => ({ ...room, comoEuPinto: Math.random() < 1 / 6 && room.comoEuPinto!.strokes.length ? markDrawn(room.comoEuPinto!) : room.comoEuPinto }));
          }
        }
        return result([pintoRoundPoints(endDrawing(room.comoEuPinto)).draw]);
      }
      room.proibido = {
        phase: 'PLAYING', cards: [{ palavra_alvo: word, palavras_proibidas: ['Amarelo', 'Cinema'] }], currentCardIndex: 0,
        cardOutcomes: ['pending'], speakerTeam: a.team, speakerPlayerId: a.id, guesserPlayerId: b.id, roundScore: 0, timerSeconds
      } as NonNullable<GameRoom['proibido']>;
      await step(a);
      await step(b, () => Math.random() < 1 / 6 ? { ...room, proibido: applyProibidoCardOutcome(room.proibido!, 'correct').nextState } : { ...room });
      return result([room.proibido.roundScore]);
    }
    case 'com-terra': {
      const mode = from(['arquiteto', 'diabo', 'fronteiras'] as const);
      room.comTerra = buildComTerraState(mode, bots, 3, index + 1);
      if (mode === 'arquiteto') room.comTerra.bp = buildBPState(ids, index + 1);
      for (let i = 0; i < 250 && room.comTerra.phase !== 'SUMMARY'; i++) {
        const bp = room.comTerra.bp;
        if (random && bp) {
          const pending = bp.pending[0];
          const id = pending?.playerId || bpCurrent(bp)!;
          const spot = sample(areaSpots(bp.parks[id]));
          const moves = pending ? [] : bpPlacements(bp, id);
          const move = sample(moves);
          const next = pending?.kind === 'crew'
            ? bpPlaceArea(bp, id, bp.areaPiles[0].length ? 0 : 1, spot.ax, spot.ay)
            : pending ? bpTakeReward(bp, id, sample(rewardOptions(bp, pending.kind)))
            : move ? bpPlace(bp, id, move.uid, move.m, move.x, move.y) : bpPass(bp, id);
          advance(next === bp ? room : { ...room, comTerra: { ...room.comTerra, bp: next, phase: next.finished ? 'SUMMARY' : room.comTerra.phase } });
        } else if (random) {
          const ct = room.comTerra;
          const bot = bots.find(({ id }) => !['wait', 'done'].includes(playerStage(ct, id)));
          if (!bot) break;
          const id = bot.id;
          const stage = playerStage(ct, id);
          const board = boardFor(ct, id);
          let next = ct;
          if (stage === 'pick') next = pickPiece(ct, id, sample(ct.shop).uid);
          if (stage === 'place') {
            const moves = [];
            for (const m of allOrientations(ct.hand[id]!.shape)) {
              for (let y = -m.length + 1; y < board.h; y++) {
                for (let x = -m[0].length + 1; x < board.w; x++) {
                  if (canPlaceAt(ct, id, m, x, y).ok) moves.push({ m, x, y });
                }
              }
            }
            const move = sample(moves);
            next = move ? placePiece(ct, id, move.m, move.x, move.y) : discardPiece(ct, id);
          }
          if (stage === 'action') {
            const targets = board.cells.flatMap((_, i) => {
              const x = i % board.w;
              const y = Math.floor(i / board.w);
              return canTarget(ct, id, x, y) ? [{ x, y }] : [];
            });
            const target = sample(targets);
            next = target ? resolveAction(ct, id, target.x, target.y) : skipAction(ct, id);
          }
          advance(next === ct ? room : { ...room, comTerra: next });
        } else {
          const first = await step(a);
          const second = await step(b);
          if (!first && !second) break;
        }
      }
      const bp = room.comTerra.bp;
      return result(bp ? ids.map((id) => bpScore(bp, id)) : ranking(room.comTerra).map(({ points }) => points), (room.comTerra.phase as string) === 'SUMMARY');
    }
    case 'perguntas-e-verdades': {
      room.perguntasEVerdades = {
        phase: 'TOKEN_AUCTION', auctionRound: 1, deckMode: 'assisted', playerHands: { [a.id]: dealValidRandomHand(), [b.id]: dealValidRandomHand() },
        tokens: { [a.id]: 18, [b.id]: 18 }, bidSubmitted: {}, currentBids: {}, questionHistory: []
      } as unknown as NonNullable<GameRoom['perguntasEVerdades']>;
      for (const bot of bots) await step(bot, () => ({ ...room, perguntasEVerdades: { ...room.perguntasEVerdades!, currentBids: { ...room.perguntasEVerdades!.currentBids, [bot.id]: Math.floor(Math.random() * 19) } } }));
      const pv = room.perguntasEVerdades;
      const auction = resolveTokenAuction(pv.tokens, pv.currentBids);
      if (auction.winnerPlayerId) {
        room.perguntasEVerdades = { ...pv, phase: 'PLAYER_ACTION', activeTurnPlayerId: auction.winnerPlayerId };
        await step(bots.find(({ id }) => id === auction.winnerPlayerId)!);
      }
      // Esta janela termina após o leilão e a pergunta. As fichas são recursos, não pontos de vitória.
      return result(collect(auction.updatedTokens, ids));
    }
  }
}

let virtualTime = 0;

test('bots offline: simulações reproduzíveis com todos os jogos registrados', async () => {
  const n = Number(process.env.BOT_MATCHES || 12);
  assert.ok(Number.isInteger(n) && n > 0 && n <= 1000);
  const originalRandom = Math.random;
  const originalNow = Date.now;
  const originalFetch = globalThis.fetch;
  const rows = [];
  globalThis.fetch = async () => new Response(null, { status: 503 });
  Date.now = () => virtualTime;
  try {
    for (const game of BOT_READY_GAMES as GameId[]) {
      for (const policy of ['facil', 'medio', 'dificil', 'aleatorio'] as const) {
        const outcomes = [];
        for (let i = 0; i < n; i++) {
          Math.random = mulberry32(101 + i * 7919);
          virtualTime = 100_000 + i * 100_000;
          outcomes.push(await match(game, i, policy === 'aleatorio' ? 'medio' : policy, policy === 'aleatorio'));
        }
        const actions = outcomes.reduce((total, outcome) => total + outcome.actions, 0);
        const valid = outcomes.reduce((total, outcome) => total + outcome.valid, 0);
        const points = outcomes.flatMap((outcome) => outcome.points).sort((a, b) => a - b);
        const delays = outcomes.flatMap((outcome) => outcome.delays);
        assert.ok(actions >= n, `${game}/${policy} não enviou jogadas suficientes`);
        assert.ok(points.length >= n && points.every(Number.isFinite), `${game}/${policy} tem pontuação inválida`);
        rows.push({
          jogo: game, perfil: policy, amostras: n, ações: actions, aceitas: valid,
          término: outcomes.filter((outcome) => outcome.finished).length,
          mín: points[0], mediana: points[Math.floor(points.length / 2)], máx: points.at(-1),
          média: +(points.reduce((sum, p) => sum + p, 0) / points.length).toFixed(2),
          espera: delays.length ? [Math.min(...delays), Math.max(...delays)] : []
        });
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    Math.random = originalRandom;
    Date.now = originalNow;
  }
  if (process.env.BOT_REPORT) console.log(JSON.stringify(rows));
});
