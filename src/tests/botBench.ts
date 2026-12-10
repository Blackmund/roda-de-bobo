/**
 * Banco de medição dos bots: joga janelas curtas de cada jogo com os adaptadores e motores reais.
 *
 * - Jogos de disputa (Limite, Duvido, Tem ou Não Tem, Respostas, Pontinhos, Quem Sou Eu, Estádios, Adedanha,
 *   Com Terra, Perguntas e Verdades, Na Sua Faixa): o bot medido enfrenta uma IA Média de referência e só os
 *   pontos dele contam. Assim o nível aparece no resultado (dois bots iguais dividem os pontos e a média fica
 *   presa em 0,5).
 * - Jogos de dupla (Nota, Repetente, Proibido, Mímica, Mega Resenha, Como Eu Pinto): a dupla inteira é do nível
 *   medido. O Proibido joga uma rodada real de 60 s com as 5 cartas de um baralho curado. Mímica, Mega Resenha e Como Eu Pinto têm 6 palavras e um orçamento fixo de tentativas, para medir a
 *   rapidez e não só o acerto de uma palavra.
 * - "aleatorio": o bot medido joga ao acaso (no jogo de dupla, a dupla inteira) contra a mesma referência.
 *
 * O relógio e o sorteio são controlados por quem chama (`runBotBench`), com as mesmas sementes por amostra.
 */
import { ALL_ADAPTERS, BOT_READY_GAMES } from '../ai/registry';
import { simulateDesembola } from './desembolaSimulation';
import { resetBotMemory } from '../ai/botMemory';
import { resetPVKnowledge } from '../ai/pvBot';
import { createDefaultRoom } from '../utils/roomManager';
import { advancePVTurn, awardPVRoundWin, startPVTurn } from '../ai/pvTurn';
import { allPVQuestions } from '../ai/pvDeduction';
import { FAIXA_CARDS } from '../data/naSuaFaixaBank';
import { buildFaixaState, chooseFaixaSide, guessFaixa, requestFaixaReveal } from '../utils/naSuaFaixaEngine';
import { revealSavedFaixaLine, saveFaixaLine } from '../utils/naSuaFaixaSecret';
import { bpPlacements } from '../ai/adapters2';
import { DEFAULT_GAME_CUSTOM_CONFIG, type GameId, type GameRoom, type Player } from '../types/game';
import { CURATED_DUVIDO, CURATED_LIMITE, CURATED_NOTA, CURATED_PROIBIDO, CURATED_TEM_OU_NAO_TEM } from '../data/curatedRounds';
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
import { computeOfficialQuestionAnswer, dealValidRandomHand, formatOfficialQuestionText, resolveTokenAuction, verifyTruthDeclaration } from '../utils/perguntasEVerdadesEngine';

export type BenchPolicy = 'facil' | 'medio' | 'dificil' | 'aleatorio';
export const BENCH_POLICIES: BenchPolicy[] = ['facil', 'medio', 'dificil', 'aleatorio'];

/** Jogos de dupla: os dois bots são do nível medido e o resultado é da dupla. */
const COOP = new Set<string>(['nota', 'repetente', 'proibido', 'mimica', 'mega-resenha', 'como-eu-pinto']);

export interface Outcome {
  points: number;
  actions: number;
  valid: number;
  finished: boolean;
  delays: number[];
  /** medidas extras do jogo (média por amostra), como erro relativo no Limite */
  extra?: Record<string, number>;
}

export interface BenchRow {
  jogo: string;
  perfil: BenchPolicy;
  amostras: number;
  ações: number;
  aceitas: number;
  término: number;
  média: number;
  mín: number;
  mediana: number;
  máx: number;
  esperaMédia: number | null;
  esperaMáx: number | null;
  extra: Record<string, number>;
}

let virtualTime = 0;
const sample = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

async function match(game: GameId, index: number, policy: BenchPolicy, pvOpponent: 'medio' | 'aleatorio'): Promise<Outcome> {
  const coop = COOP.has(game);
  const random = policy === 'aleatorio';
  const level = random ? 'medio' : policy;
  const tested = { id: `ia-${level}-1`, name: 'Medido', team: 'A', score: 0, connected: true } as Player;
  const other = { id: coop ? `ia-${level}-2` : 'ia-medio-9', name: coop ? 'Parceiro' : 'Referência', team: 'B', score: 0, connected: true } as Player;
  const bots = [tested, other];
  if (index % 2) bots.reverse();
  const [a, b] = bots;
  const ids = bots.map(({ id }) => id);
  let room = { roomId: 'sim', hostId: 'host', theme: '', screen: 'playing', activeGame: game, roundNumber: index + 1, maxRounds: 1, players: bots, timerConfig: 0, config: DEFAULT_GAME_CUSTOM_CONFIG } as unknown as GameRoom;
  let actions = 0;
  let valid = 0;
  const delays: number[] = [];
  const done = new Set<string>();
  // falas iguais do mesmo bot medido na mesma janela (palpite repetido, dica repetida...); avisos fixos não contam
  const said = new Map<string, number>();
  let repeated = 0;
  const advance = (next: GameRoom) => {
    actions++;
    if (next !== room) valid++;
    const say = next.botSay;
    if (say && say !== room.botSay && (coop || say.playerId === tested.id) && !/^(Folha entregue|Palpite secreto|Escrevi|Vou desenhar|STOP|Pedi STOP|Lance secreto dado|Minhas 8 cartas)/.test(say.text)) {
      const k = `${say.playerId}|${say.text.toLowerCase()}`;
      said.set(k, (said.get(k) || 0) + 1);
      if (said.get(k)! > 1) {
        repeated++;
        if (process.env.BENCH_DEBUG) process.stderr.write(`repete ${game}/${policy}: ${say.text}\n`);
      }
    }
    room = next;
  };
  /** Joga a vez de `bot`. O aleatório só substitui o bot medido (ou a dupla medida). */
  let lastDelay = 0;
  const step = async (bot: Player, randomMove?: () => GameRoom) => {
    lastDelay = 0;
    const measured = coop || bot.id === tested.id;
    if ((random && measured || game === 'perguntas-e-verdades' && !measured && pvOpponent === 'aleatorio') && randomMove) {
      const next = randomMove();
      if (next !== room) advance(next);
      return next !== room;
    }
    const move = ALL_ADAPTERS[game](room, bot);
    if (!move || done.has(move.key)) return false;
    done.add(move.key);
    const input = await move.think?.();
    if (measured) delays.push(move.delay);
    lastDelay = move.delay;
    advance(move.apply(room, input));
    return true;
  };
  const mine = (values: Record<string, number>) => values[tested.id] || 0;
  let extra: Record<string, number> | undefined;
  const result = (points: number, finished = true): Outcome => ({ points, actions, valid, finished, delays, extra: { ...extra, falasRepetidas: repeated } });
  const from = <T,>(bank: readonly T[]) => bank[index % bank.length];

  switch (game) {
    case 'desembola': {
      const simulation = simulateDesembola('diario', 2, index + 1, [random ? 'medio' : policy, 'medio'], random);
      const player = simulation.room.players[0];
      actions = valid = simulation.submissions[player.id] ?? 0;
      delays.push(...(simulation.delays[player.id] ?? []));
      extra = { palavras: valid };
      return result(player.score, simulation.room.screen === 'game-over');
    }
    case 'na-sua-faixa': {
      // A referência marca a linha (o "líder" da rodada) e o bot medido coloca a barra, por 5 rodadas seguidas.
      // As linhas reveladas ficam no histórico público, como numa partida.
      const leader = other;
      const guesser = tested;
      const order = [leader.id, guesser.id];
      let points = 0;
      let rounds = 0;
      let previous: GameRoom['naSuaFaixa'];
      for (let r = 0; r < 5; r++) {
        room.naSuaFaixa = buildFaixaState(FAIXA_CARDS[(index * 5 + r) % FAIXA_CARDS.length], order, 1, previous);
        room.roundNumber = room.naSuaFaixa.usedCards.length;
        await step(leader);
        await step(leader);
        await step(guesser, () => ({ ...room, naSuaFaixa: guessFaixa(room.naSuaFaixa!, guesser.id, { start: Math.floor(Math.random() * 861), value: 3 }) }));
        room.naSuaFaixa = requestFaixaReveal(room.naSuaFaixa);
        await step(leader);
        if (room.naSuaFaixa.phase === 'REVEAL') rounds++;
        points += room.naSuaFaixa.pointsAwarded[guesser.id] || 0;
        extra = { barrasQuePontuam: (extra?.barrasQuePontuam || 0) + Number((room.naSuaFaixa.pointsAwarded[guesser.id] || 0) > 0) / 5 };
        previous = room.naSuaFaixa;
      }
      return result(points / 5, rounds === 5);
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
      const guess = room.limite.guesses[tested.id];
      if (guess !== undefined) extra = { estouro: Number(guess > exact), erroRelativo: Math.abs(guess - exact) / Math.max(1e-9, Math.abs(exact)) };
      return result(mine(evaluateLimiteRoundReveal(room.limite).pointsAwarded));
    }
    case 'tem-ou-nao-tem': {
      const roundData = from(CURATED_TEM_OU_NAO_TEM);
      room.temOuNaoTem = {
        phase: 'GUESSING', activeTeam: a.team, roundData, items: roundData.respostas.map((item) => ({ ...item, revealed: false })),
        turnStepIndex: 0, strikes: { A: 0, B: 0 }, roundScore: { A: 0, B: 0 }, maxStrikes: 2, eliminatedTeams: [], freeDomainTeam: null
      } as NonNullable<GameRoom['temOuNaoTem']>;
      for (let i = 0; i < 30 && room.temOuNaoTem.phase === 'GUESSING'; i++) {
        const bot = bots.find((player) => player.team === room.temOuNaoTem!.activeTeam);
        if (!bot) break;
        await step(bot, () => applyTemGuess(room, bot.team, sample([...roundData.respostas.map((entry) => entry.texto), 'Batata'])));
      }
      return result(room.temOuNaoTem.roundScore[tested.team as 'A' | 'B'] || 0, (room.temOuNaoTem.phase as string) === 'ROUND_END');
    }
    case 'duvido': {
      const roundData = from(CURATED_DUVIDO);
      room.duvido = {
        phase: 'AUCTION', roundData, currentBid: 0, currentBidTeam: null, activeTurnTeam: a.team,
        negotiators: { [a.team]: a.id, [b.team]: b.id }, blindfoldedPlayers: {}, validCount: 0
      } as NonNullable<GameRoom['duvido']>;
      for (let i = 0; i < 60; i++) {
        const d = room.duvido;
        if (d.phase === 'RESULT') break;
        const bot = bots.find((player) => player.team === (d.phase === 'AUCTION' ? d.activeTurnTeam : d.challengedTeam))!;
        const rival = bots.find((player) => player.id !== bot.id)!;
        const moved = await step(bot, () => {
          if (d.phase === 'AUCTION') {
            const next = d.currentBidTeam && Math.random() < 0.35
              ? { ...d, phase: 'EXECUTION' as const, challengedTeam: d.currentBidTeam }
              : { ...d, currentBid: d.currentBid + sample([1, 2, 3]), currentBidTeam: bot.team, activeTurnTeam: rival.team };
            return { ...room, duvido: next };
          }
          const hit = d.validCount < roundData.exemplos_validos.length && Math.random() < 0.5;
          const count = d.validCount + Number(hit);
          const winner = hit ? count >= d.currentBid ? bot.team : null : rival.team;
          return { ...room, duvido: { ...d, validCount: count, phase: winner ? 'RESULT' : d.phase, resultWinnerTeam: winner } };
        });
        if (!moved) break;
      }
      return result(Number(room.duvido.resultWinnerTeam === tested.team), (room.duvido.phase as string) === 'RESULT');
    }
    case 'nota': {
      const secretScore = 1 + index % 10;
      room.nota = { phase: 'STEP_2_CLUE_1', roundData: from(CURATED_NOTA), secretScore, speakerPlayerId: a.id, scaleMax: 10, votes: {} } as NonNullable<GameRoom['nota']>;
      await step(a);
      room.nota = { ...room.nota, phase: 'STEP_3_CLUE_2' };
      await step(a);
      await step(b, () => ({ ...room, nota: { ...room.nota!, votes: { [b.id]: 1 + Math.floor(Math.random() * 10) } } }));
      return result(Number(room.nota.votes[b.id] === secretScore), room.nota.votes[b.id] !== undefined);
    }
    case 'adedanha': {
      const letter = from(['A', 'B', 'C', 'M', 'P', 'T']);
      const categories = ['Animal', 'Fruta', 'Cor', 'Nome', 'Objeto'];
      let state = startWriting(buildAdedanhaState(bots, categories, letter, 30, 'none'), 1);
      room.adedanha = state;
      for (const bot of bots) await step(bot, () => ({
        ...room, adedanha: submitAnswers(room.adedanha!, bot.id, [sample(['Cachorro', 'Bode', 'Macaco', 'Tigre']), sample(['Banana', 'Pera', 'Manga', 'Amora']), sample(['Azul', 'Marrom', 'Preto', 'Cinza']), sample(['Ana', 'Bruno', 'Carla', 'Paulo']), sample(['Mesa', 'Cadeira', 'Prato', 'Tesoura'])])
      }));
      state = { ...room.adedanha, phase: 'VOTING' };
      for (let i = 0; i < state.categories.length; i++) {
        room.adedanha = state;
        for (const bot of bots) await step(bot);
        state = nextCategory(room.adedanha);
      }
      return result(mine(roundPoints(state)), state.phase === 'SUMMARY');
    }
    case 'repetente': {
      const theme = from(REPETENTE_THEMES);
      room.repetente = { ...buildRepetenteState({ theme: theme.tema, category: theme.categoria, groups: [{ id: 'coop', playerIds: ids }], timerSeconds: 30 }), phase: 'WRITING' };
      for (const bot of bots) await step(bot, () => ({ ...room, repetente: submitRepetenteAnswer(room.repetente!, bot.id, sample(['Pelé', 'Tênis', 'Café', 'Bola', 'Pizza', 'Cão'])) }));
      return result(computeRepetenteResult(room.repetente).groups[0].points, ids.every((id) => !!room.repetente!.answers[id]));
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
      return result(mine(room.respostasSemPerguntas.pointsAwarded), (room.respostasSemPerguntas.phase as string) === 'SUMMARY');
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
      return result(mine(room.geoguess.pointsAwarded));
    }
    case 'pontinhos': {
      const clue = from(PONTINHOS);
      room.pontinhos = { ...buildEstadiosState({ ...clue, cidade: '', pais: '' }, bots), phase: 'PLAYING' };
      for (let i = 0; i < clue.pistas.length * 2 && room.pontinhos.phase === 'PLAYING'; i++) {
        const state = room.pontinhos;
        await step(bots.find(({ id }) => id === state.turnPlayerId)!, () => ({
          ...room, pontinhos: judgeEstadio(state, sample(PONTINHOS.filter(({ tema }) => tema === clue.tema)).nome === clue.nome, ids)
        }));
      }
      return result(mine(room.pontinhos.pointsAwarded), (room.pontinhos.phase as string) !== 'PLAYING');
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
      const entry = room.quemSouEu.entries.find(({ playerId }) => playerId === tested.id);
      if (entry) extra = { descobriu: Number(entry.status === 'found'), perguntas: entry.questions, chutesErrados: entry.wrongGuesses };
      return result(mine(room.quemSouEu.pointsAwarded), (room.quemSouEu.phase as string) === 'SUMMARY');
    }
    case 'mimica':
    case 'mega-resenha':
    case 'como-eu-pinto': {
      // 6 palavras e 7 "tiques" de 5,5 s (a dupla tenta uma vez por tique): mede quantas saem no tempo.
      const pool = ['Cachorro', 'Casa', 'Bola', 'Avião', 'Gato', 'Pizza'];
      const words = [0, 1, 2, 3, 4, 5].map((k) => pool[(index + k) % pool.length]);
      const timerSeconds = 50;
      const lucky = (p: number) => Math.random() < p;
      if (game === 'mimica') {
        room.mimica = { ...buildMimicaState({ words, mimeTeam: a.team, mimePlayerId: a.id, guesserPlayerId: b.id, timerSeconds, roundNumber: 1 }), phase: 'PLAYING' };
        for (let t = 0; t < 7 && room.mimica.phase === 'PLAYING'; t++) {
          await step(a);
          await step(b, () => ({ ...room, mimica: lucky(1 / 6) ? applyMimicaOutcome(room.mimica!, 'correct') : room.mimica }));
          virtualTime += 5500;
        }
        return result(finishMimicaRound(room.mimica).roundScore);
      }
      if (game === 'mega-resenha') {
        room.megaResenha = { ...buildMegaResenhaState({ words, team: a.team, giverPlayerId: a.id, guesserPlayerId: b.id, timerSeconds }), phase: 'PLAYING' };
        for (let t = 0; t < 7 && room.megaResenha.phase === 'PLAYING'; t++) {
          await step(a, () => ({ ...room, megaResenha: addClue(room.megaResenha!, sample(['Comida', 'Animal', 'Objeto', 'Brasil'])) }));
          await step(b, () => ({ ...room, megaResenha: lucky(1 / 6) ? applyMegaOutcome(room.megaResenha!, 'correct') : room.megaResenha }));
          virtualTime += 5500;
        }
        return result(finishMegaRound(room.megaResenha).roundScore);
      }
      room.comoEuPinto = { ...buildComoEuPintoState({ words, drawTeam: a.team, drawerPlayerId: a.id, guesserPlayerId: b.id, timerSeconds }), phase: 'PLAYING' };
      for (let t = 0; t < 7 && room.comoEuPinto.phase === 'PLAYING'; t++) {
        await step(a);
        await step(b, () => ({ ...room, comoEuPinto: lucky(1 / 6) && room.comoEuPinto!.strokes.length ? markDrawn(room.comoEuPinto!) : room.comoEuPinto }));
        virtualTime += 5500;
      }
      return result(pintoRoundPoints(endDrawing(room.comoEuPinto)).draw);
    }
    case 'proibido': {
      // Rodada real: as 5 cartas de um baralho curado e 60 s de relógio, gastos pelo tempo de cada fala e palpite
      // (o aleatório gasta ~5,5 s por vez e acerta 1 em 6).
      const cards = CURATED_PROIBIDO[index % CURATED_PROIBIDO.length];
      room.proibido = {
        phase: 'PLAYING', cards, currentCardIndex: 0, pendingQueue: cards.map((_, k) => k),
        cardOutcomes: cards.map(() => 'pending'), speakerTeam: a.team, speakerPlayerId: a.id, guesserPlayerId: b.id, roundScore: 0, timerSeconds: 60
      } as NonNullable<GameRoom['proibido']>;
      for (let clock = 0; clock < 60_000 && room.proibido.phase === 'PLAYING';) {
        const spoke = await step(a);
        const speakMs = lastDelay;
        const guessed = await step(b, () => ({ ...room, proibido: applyProibidoCardOutcome(room.proibido!, Math.random() < 1 / 6 ? 'correct' : 'skipped').nextState }));
        if (!spoke && !guessed) break;
        const used = random ? 5500 : speakMs + lastDelay;
        clock += used;
        virtualTime += used;
      }
      return result(room.proibido.roundScore);
    }
    case 'com-terra': {
      const mode = from(['arquiteto', 'diabo', 'fronteiras'] as const);
      room.comTerra = buildComTerraState(mode, bots, 3, index + 1);
      if (mode === 'arquiteto') room.comTerra.bp = buildBPState(ids, index + 1);
      for (let i = 0; i < 400 && room.comTerra.phase !== 'SUMMARY'; i++) {
        const bp = room.comTerra.bp;
        const randomBp = (): GameRoom => {
          const pending = bp!.pending[0];
          const id = pending?.playerId || bpCurrent(bp!)!;
          const spot = sample(areaSpots(bp!.parks[id]));
          const moves = pending ? [] : bpPlacements(bp!, id);
          const move = sample(moves);
          const next = pending?.kind === 'crew'
            ? bpPlaceArea(bp!, id, bp!.areaPiles[0].length ? 0 : 1, spot.ax, spot.ay)
            : pending ? bpTakeReward(bp!, id, sample(rewardOptions(bp!, pending.kind)))
            : move ? bpPlace(bp!, id, move.uid, move.m, move.x, move.y) : bpPass(bp!, id);
          return next === bp ? room : { ...room, comTerra: { ...room.comTerra!, bp: next, phase: next.finished ? 'SUMMARY' : room.comTerra!.phase } };
        };
        const randomCt = (id: string): GameRoom => {
          const ct = room.comTerra!;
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
            const targets = board.cells.flatMap((_, k) => {
              const x = k % board.w;
              const y = Math.floor(k / board.w);
              return canTarget(ct, id, x, y) ? [{ x, y }] : [];
            });
            const target = sample(targets);
            next = target ? resolveAction(ct, id, target.x, target.y) : skipAction(ct, id);
          }
          return next === ct ? room : { ...room, comTerra: next };
        };
        if (bp) {
          const id = bp.pending[0]?.playerId || bpCurrent(bp);
          const bot = bots.find((player) => player.id === id);
          if (!bot || !(await step(bot, randomBp))) break;
        } else {
          const bot = bots.find(({ id }) => !['wait', 'done'].includes(playerStage(room.comTerra!, id)));
          if (!bot || !(await step(bot, () => randomCt(bot.id)))) break;
        }
      }
      const bp = room.comTerra.bp;
      const points = bp ? bpScore(bp, tested.id) : ranking(room.comTerra).find((entry) => entry.playerId === tested.id)?.points ?? 0;
      return result(points, (room.comTerra.phase as string) === 'SUMMARY');
    }
    case 'perguntas-e-verdades': {
      // Partida inteira (série de 1 rodada): mãos, leilão secreto, vez do vencedor, pergunta ou verdade e fim da vez,
      // até alguém cravar as 8 cartas do outro. A "TV" só faz o que é dela: abrir o leilão e resolvê-lo.
      const base = createDefaultRoom('sim', 'host');
      room = { ...room, teams: base.teams, sessionStats: base.sessionStats, customConfig: { ...(room.customConfig || {}), pvMaxPlayers: 2 } as GameRoom['customConfig'] };
      const over = () => (room.screen as string) === 'game-over';
      const blank = () => Object.fromEntries(ids.map((id) => [id, new Array(8).fill(false)]));
      room.perguntasEVerdades = {
        phase: 'DECK_SETUP', deckMode: 'assisted', deckStyle: 'padrao', auctionRound: 1, matchRoundNumber: 1, totalMatchRounds: 1,
        activeTurnPlayerId: a.id, targetOpponentId: b.id, auctionWinnerId: null, auctionWinningBid: 0, auctionTieMessage: null,
        auctionRevealPending: false, auctionOutcomeType: null, tokens: Object.fromEntries(ids.map((id) => [id, 10])),
        tokenAlertLight: Object.fromEntries(ids.map((id) => [id, false])), currentBids: {}, bidSubmitted: {},
        playerHands: Object.fromEntries(ids.map((id) => [id, []])), handReady: {}, revealedCards: blank(), questionHistory: [],
        savedTruthSlotsByTarget: {}, roundWinsByPlayer: Object.fromEntries(ids.map((id) => [id, 0])), tokenTimerConfig: 0,
        turnTimerConfig: 0, timerSeconds: 0, timerActive: false, winnerPlayerId: null
      } as unknown as NonNullable<GameRoom['perguntasEVerdades']>;
      const pvOf = () => room.perguntasEVerdades!;
      let ownTurns = 0;
      let firstDeclaration: number | undefined;
      let wrongTruths = 0;
      let lastCountedTurn = -1;
      // o aleatório: lance qualquer, pergunta qualquer e, de vez em quando, uma "verdade" chutada
      const randomActed = new Set<number>();
      const randomMove = (bot: Player) => (): GameRoom => {
        const pv = pvOf();
        if (pv.phase === 'DECK_SETUP' && !pv.handReady?.[bot.id]) {
          const hand = dealValidRandomHand();
          return { ...room, perguntasEVerdades: { ...pv, playerHands: { ...pv.playerHands, [bot.id]: hand }, handReady: { ...pv.handReady, [bot.id]: true } } };
        }
        if (pv.phase === 'TOKEN_AUCTION' && !pv.auctionRevealPending && !pv.bidSubmitted?.[bot.id]) {
          const bid = Math.floor(Math.random() * ((pv.tokens[bot.id] ?? 0) + 1));
          return { ...room, perguntasEVerdades: { ...pv, currentBids: { ...pv.currentBids, [bot.id]: bid }, bidSubmitted: { ...pv.bidSubmitted, [bot.id]: true } } };
        }
        if (pv.phase === 'TOKEN_AUCTION' && pv.auctionRevealPending && pv.activeTurnPlayerId === bot.id) return startPVTurn(room);
        if (pv.phase !== 'PLAYER_ACTION' || pv.activeTurnPlayerId !== bot.id) return room;
        if (randomActed.has(pv.auctionRound)) return advancePVTurn(room);
        randomActed.add(pv.auctionRound);
        const targetId = ids.find((id) => id !== bot.id)!;
        const hand = pv.playerHands[targetId];
        if (Math.random() < 0.04) {
          const values = Array.from({ length: 8 }, () => 1 + Math.floor(Math.random() * 13));
          if (bot.id === tested.id) firstDeclaration ??= ownTurns;
          if (verifyTruthDeclaration(values, hand).allCorrect) return awardPVRoundWin(room, bot.id, 'acaso');
          if (bot.id === tested.id) wrongTruths++;
          return advancePVTurn(room);
        }
        const question = sample(allPVQuestions());
        const entry = {
          id: `r-${pv.auctionRound}`, roundNumber: pv.auctionRound, askerPlayerId: bot.id, askerName: bot.name, targetPlayerId: targetId, targetName: 'x',
          questionNumber: question.q, formattedQuestion: formatOfficialQuestionText(question.q, question.params),
          answerSummary: computeOfficialQuestionAnswer(question.q, hand, question.params).summaryText, timestamp: 0
        };
        return { ...room, perguntasEVerdades: { ...pv, questionHistory: [entry, ...pv.questionHistory] } };
      };
      for (let t = 0; t < 3000 && !over() && pvOf().auctionRound <= 150; t++) {
        virtualTime += 1000;
        const pv = pvOf();
        if (pv.phase === 'PLAYER_ACTION' && pv.activeTurnPlayerId === tested.id && lastCountedTurn !== pv.auctionRound) {
          lastCountedTurn = pv.auctionRound;
          ownTurns++;
        }
        // a TV: fecha as mãos e resolve o leilão quando todos deram lance
        if (pv.phase === 'DECK_SETUP' && ids.every((id) => pv.handReady?.[id])) {
          room = { ...room, perguntasEVerdades: { ...pv, phase: 'TOKEN_AUCTION' } };
          continue;
        }
        if (pv.phase === 'TOKEN_AUCTION' && !pv.auctionRevealPending && ids.every((id) => pv.bidSubmitted?.[id])) {
          const last = ids.indexOf(pv.activeTurnPlayerId || '');
          const tableOrder = ids.map((_, k) => ids[(Math.max(0, last) + 1 + k) % ids.length]);
          const res = resolveTokenAuction(pv.tokens, pv.currentBids, pv.tokenAlertLight, tableOrder);
          const winner = res.winnerPlayerId || tableOrder[0];
          room = { ...room, perguntasEVerdades: { ...pv, tokens: res.updatedTokens, tokenAlertLight: res.updatedAlertLights, auctionRevealPending: true, auctionOutcomeType: res.status === 'WINNER' ? 'WIN' : 'NO_BIDS', activeTurnPlayerId: winner, auctionWinnerId: winner, targetOpponentId: ids.find((id) => id !== winner) || null } };
          continue;
        }
        const before = room;
        for (const bot of bots) {
          const heard = room.botSay;
          await step(bot, randomMove(bot));
          const line = room.botSay;
          if (!random && line && line !== heard && line.playerId === tested.id && line.text.startsWith('Declaro a verdade')) {
            firstDeclaration ??= ownTurns;
            if (!over()) wrongTruths++;
          }
          if (over()) break;
        }
        if (room === before) break;
      }
      const won = over() && pvOf().winnerPlayerId === tested.id;
      extra = {
        declaracoesErradas: wrongTruths,
        rodadasDeLeilao: pvOf().auctionRound,
        ...(firstDeclaration === undefined ? {} : { turnosAteDeclarar: firstDeclaration }),
        ...(won ? { turnosAteVerdade: ownTurns } : {})
      };
      return result(won ? 1 : 0, over());
    }
  }
  return result(0, false);
}

/**
 * Roda `n` amostras por jogo e perfil com sementes fixas (`101 + i * 7919`), relógio virtual e rede desligada.
 */
export async function runBotBench(n: number, games: string[] = BOT_READY_GAMES, pvOpponent: 'medio' | 'aleatorio' = 'medio'): Promise<BenchRow[]> {
  const originalRandom = Math.random;
  const originalNow = Date.now;
  const originalFetch = globalThis.fetch;
  const originalWarn = console.warn;
  const rows: BenchRow[] = [];
  globalThis.fetch = async () => new Response(null, { status: 503 });
  Date.now = () => virtualTime;
  console.warn = () => undefined;
  try {
    for (const game of games as GameId[]) {
      for (const policy of BENCH_POLICIES) {
        if (game === 'perguntas-e-verdades' && pvOpponent === 'aleatorio' && policy === 'aleatorio') continue;
        const outcomes: Outcome[] = [];
        for (let i = 0; i < n; i++) {
          Math.random = mulberry32(101 + i * 7919);
          virtualTime = 100_000 + i * 100_000;
          resetBotMemory();
          resetPVKnowledge();
          outcomes.push(await match(game, i, policy, pvOpponent));
        }
        const points = outcomes.map((outcome) => outcome.points).sort((x, y) => x - y);
        const delays = outcomes.flatMap((outcome) => outcome.delays);
        const extra: Record<string, number> = {};
        for (const key of new Set(outcomes.flatMap((outcome) => Object.keys(outcome.extra || {})))) {
          const values = outcomes.flatMap((outcome) => outcome.extra?.[key] === undefined ? [] : [outcome.extra[key]]);
          extra[key] = +(sum(values) / values.length).toFixed(3);
        }
        rows.push({
          jogo: game, perfil: policy, amostras: n,
          ações: sum(outcomes.map((outcome) => outcome.actions)),
          aceitas: sum(outcomes.map((outcome) => outcome.valid)),
          término: outcomes.filter((outcome) => outcome.finished).length,
          média: +(sum(points) / points.length).toFixed(3),
          mín: points[0], mediana: points[Math.floor(points.length / 2)], máx: points[points.length - 1],
          esperaMédia: delays.length ? Math.round(sum(delays) / delays.length) : null,
          esperaMáx: delays.length ? Math.max(...delays) : null,
          extra
        });
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    Math.random = originalRandom;
    Date.now = originalNow;
    console.warn = originalWarn;
  }
  return rows;
}
