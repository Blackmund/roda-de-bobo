import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNextRoundUpdater } from '../app/buildNextRoundUpdater.ts';
import { buildVictoryModel } from '../app/victory/victoryModel.ts';
import { computePlayerSessionTrophies, shouldAutoResume, AUTO_RESUME_MAX_AGE_MS } from '../utils/sessionRoomStorage.ts';
import { MAX_TIEBREAK_ROUNDS, canTiebreak, filterTiebreakRound, findLeaders } from '../app/tiebreak.ts';
import { createDefaultRoom } from '../utils/roomManager.ts';
import { GAME_LIMITS, isIndividualGame } from '../config/gameLimits.ts';
import { breakAuctionTie, latestTurnAnswer, resolveTokenAuction } from '../utils/perguntasEVerdadesEngine.ts';
import { newNotaSecretId, notaSecretOf, revealNotaSecret, storeNotaSecret } from '../utils/notaSecret.ts';
import { publicFaixaRoom } from '../utils/naSuaFaixaEngine.ts';
import {
  checkJoinName,
  claimOrRegisterPlayerInRoom,
  cleanPlayerName,
  markStalePlayersOffline,
  MAX_PLAYER_NAME_LENGTH
} from '../utils/partyNetworkEngine.ts';
import { canControlTurn, currentTurnPlayerId, removeFromRound, removePlayerFromGameState, skipTurn } from '../app/turnControl.ts';
import { normalizeRoomState } from '../utils/normalizeRoomState.ts';
import { buildStartedRoundUpdater, matchRoundsFor } from '../app/buildStartedRoundUpdater.ts';
import type { GameRoom, Player, TeamId } from '../types/game.ts';

const g = globalThis as any;
if (!g.window) g.window = { setTimeout, clearTimeout, location: { search: '', origin: 'http://x' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };

const mk = (id: string, team: TeamId, score: number, extra: Partial<Player> = {}): Player =>
  ({ id, name: id, team, score, roundsPlayed: 3, roundsWon: 0, accuracy: 0, avatar: 'x', color: '#fff', isVip: false, powerCards: {}, connected: true, lastActive: 0, ...extra }) as any;

const next = (room: GameRoom) => buildNextRoundUpdater({ setSuddenDeathBanner: () => {}, duvidoEndsEarly: false } as any)(room);

test('Limite inicia pelo modo da sala e mantém a escolha do diretor nas rodadas seguintes', () => {
  const data = { pergunta: 'Quantos lados tem um hexágono?', valor_exato: 6, unidade: 'lados' };
  const start = buildStartedRoundUpdater({
    customTimer: 0,
    customMaxRounds: 3,
    customConfigOverride: undefined,
    gameId: 'limite',
    data,
    currentUserId: 'host',
    effectiveTheme: 'Geral',
    generated: { source: 'curated', data, themeUsed: 'Geral', subthemeUsed: '', signature: 'hexagono' },
    customTheme: ''
  });
  const base = createDefaultRoom('TESTE1', 'host');
  const room = {
    ...base,
    players: [mk('Ana', 'A', 0), mk('Bia', 'B', 0)],
    customConfig: { ...base.customConfig!, limitePlayMode: 'mesa' }
  };
  assert.equal(start({ ...room, connectionMode: 'local' }).limite?.playMode, 'mesa');
  assert.equal(start({ ...room, connectionMode: 'multi' }).limite?.playMode, 'digital');
  const tv = start({ ...room, connectionMode: 'host' });
  assert.equal(tv.limite?.playMode, 'digital');
  const changed = { ...tv, limite: { ...tv.limite!, playMode: 'mesa' as const } };
  assert.equal(start({ ...changed, roundNumber: 2 }).limite?.playMode, 'mesa');
  assert.equal(start({ ...changed, roundNumber: 1 }).limite?.playMode, 'digital');
});

/** Sala na ultima rodada de um jogo, com os pontos dos jogadores ja somados e a rodada sem pontos novos. */
function lastRound(game: GameRoom['activeGame'], players: Player[], extra: Partial<GameRoom> = {}): GameRoom {
  const base = createDefaultRoom('TESTE1', 'host');
  const teams = { ...base.teams } as any;
  (['A', 'B'] as TeamId[]).forEach((t) => (teams[t] = { ...teams[t], score: players.filter((p) => p.team === t).reduce((a, p) => a + p.score, 0) }));
  return { ...base, screen: 'playing', activeGame: game, roundNumber: 3, maxRounds: 3, players, teams, nota: { pointsAwarded: {} } as any, ...extra } as GameRoom;
}

// ---------------------------------------------------------------- vencedor por jogador nos jogos individuais
test('jogo individual: vence o jogador com mais pontos, nao a equipe com mais pontos (repro do relatorio)', () => {
  // equipe A soma 9 (5 + 4) e B soma 6 (6 + 0), mas quem fez mais pontos foi a Bia (B)
  const out = next(lastRound('nota', [mk('Ana', 'A', 5), mk('Caio', 'A', 4), mk('Bia', 'B', 6), mk('Davi', 'B', 0)]));
  assert.equal(out.screen, 'game-over');
  const h = out.sessionStats.history.at(-1)!;
  assert.equal(h.scoring, 'individual');
  assert.deepEqual(h.winnerPlayerIds, ['Bia']);
  assert.deepEqual(buildVictoryModel(out).champions.map((c: any) => c.name), ['Bia']);
  assert.equal(computePlayerSessionTrophies(out).Bia, 1);
  assert.ok(!computePlayerSessionTrophies(out).Ana, 'a equipe A nao ganha trofeu');
  assert.equal(out.sessionStats.victoriesA || 0, 0, 'jogo individual nao conta vitoria de equipe');
});

test('metadados: Adedanha e os jogos de pontuacao por jogador estao numa lista so', () => {
  assert.ok(isIndividualGame('adedanha'));
  assert.ok(isIndividualGame('perguntas-e-verdades'));
  assert.ok(!isIndividualGame('mimica'));
  for (const [id, meta] of Object.entries(GAME_LIMITS)) {
    assert.ok(meta.min >= 1 && meta.max >= meta.min, id);
    assert.ok(['extra-round', 'extra-lap', 'short-match', 'own-rule'].includes(meta.tiebreak), id);
  }
});

// ---------------------------------------------------------------- desempate
test('desempate: 0 a 0 tambem abre rodada extra so entre os empatados', () => {
  const out = next(lastRound('nota', [mk('a', 'A', 0), mk('b', 'B', 0), mk('c', 'A', 0)]));
  assert.equal(out.screen, 'playing');
  assert.equal(out.tiebreak?.round, 1);
  assert.equal(out.tiebreak?.mode, 'player');
  assert.deepEqual([...(out.tiebreak?.contenders || [])].sort(), ['a', 'b', 'c']);
  assert.equal(out.maxRounds, 4);
});

test('desempate: so os empatados entram, e so os pontos deles contam', () => {
  const out = next(lastRound('nota', [mk('a', 'A', 5), mk('b', 'B', 5), mk('c', 'A', 1)]));
  assert.deepEqual([...(out.tiebreak?.contenders || [])].sort(), ['a', 'b']);
  // na rodada extra o "c" faz 3 pontos, mas nao conta
  const during = { ...out, roundNumber: 4 } as GameRoom;
  const updated = during.players.map((p) => ({ ...p, score: p.score + (p.id === 'c' ? 3 : p.id === 'a' ? 1 : 0) }));
  const filtered = filterTiebreakRound(during, { A: 4, B: 0, C: 0, D: 0 }, updated);
  assert.equal(filtered.players.find((p) => p.id === 'c')!.score, 1);
  assert.equal(filtered.players.find((p) => p.id === 'a')!.score, 6);
  assert.equal(filtered.roundPts.A, 1);
});

test(`desempate: no maximo ${MAX_TIEBREAK_ROUNDS} rodadas extras; empatado depois disso vira "Empate" com vitoria dividida`, () => {
  let room = lastRound('nota', [mk('a', 'A', 2), mk('b', 'B', 2)]);
  for (let i = 1; i <= MAX_TIEBREAK_ROUNDS; i++) {
    room = next(room);
    assert.equal(room.screen, 'playing', `desempate ${i}`);
    assert.equal(room.tiebreak?.round, i);
    room = { ...room, roundNumber: room.maxRounds, nota: { pointsAwarded: {} } as any };
  }
  const out = next(room);
  assert.equal(out.screen, 'game-over');
  const h = out.sessionStats.history.at(-1)!;
  assert.equal(h.sharedVictory, true);
  assert.deepEqual([...(h.winnerPlayerIds || [])].sort(), ['a', 'b']);
  assert.equal(h.tiebreakRounds, MAX_TIEBREAK_ROUNDS);
  assert.equal(out.tiebreak, null);
});

test('desempate de equipe: 0 a 0 no Duvido abre a rodada extra entre as equipes', () => {
  const out = next(lastRound('duvido', [mk('a', 'A', 0), mk('b', 'B', 0)], { duvido: { phase: 'RESULT', resultWinnerTeam: null } as any }));
  assert.equal(out.tiebreak?.mode, 'team');
  assert.deepEqual([...(out.tiebreak?.contenders || [])].sort(), ['A', 'B']);
});

test('desempate de equipe com vitoria dividida conta uma vitoria para cada equipe empatada', () => {
  const duvido = { phase: 'RESULT', resultWinnerTeam: null } as const;
  let room = lastRound('duvido', [mk('a', 'A', 0), mk('b', 'B', 0)], { duvido: duvido as GameRoom['duvido'] });
  for (let i = 0; i < MAX_TIEBREAK_ROUNDS; i++) room = { ...next(room), duvido: duvido as GameRoom['duvido'] };
  room = { ...room, roundNumber: room.maxRounds };
  const out = next(room);
  assert.equal(out.screen, 'game-over');
  assert.equal(out.sessionStats.victoriesA, 1);
  assert.equal(out.sessionStats.victoriesB, 1);
  assert.deepEqual([...(out.sessionStats.history.at(-1)!.winnerTeams || [])].sort(), ['A', 'B']);
});

test('Perguntas e Verdades tem regra propria e nao abre rodada extra', () => {
  assert.equal(canTiebreak({ activeGame: 'perguntas-e-verdades', players: [] } as any), false);
  assert.deepEqual(findLeaders('player', [{ id: 'x', score: 3 }, { id: 'y', score: 3 }], {}, []), ['x', 'y']);
});

// ---------------------------------------------------------------- leilao de Perguntas e Verdades
test('leilao empatado: desempate deterministico, sem fichas de bonus e sem repetir o leilao', () => {
  const tokens = { p1: 6, p2: 8, p3: 10 };
  const res = resolveTokenAuction(tokens, { p1: 3, p2: 3, p3: 1 }, {}, ['p2', 'p3', 'p1']);
  assert.equal(res.status, 'WINNER');
  assert.equal(res.winnerPlayerId, 'p1', 'empate: leva quem tem menos fichas');
  assert.equal(res.tieBroken, true);
  assert.deepEqual(res.updatedTokens, { p1: 3, p2: 5, p3: 9 }, 'todos pagam o lance, sem bonus');
  // mesma quantidade de fichas: decide a ordem da mesa
  assert.equal(breakAuctionTie(['p1', 'p2'], { p1: 5, p2: 5 }, ['p2', 'p1']), 'p2');
});

test('leilao 0 a 0 com todos empatados tambem tem vencedor (antes repetia o leilao para sempre)', () => {
  const res = resolveTokenAuction({ a: 10, b: 10 }, { a: 0, b: 0 }, {}, ['b', 'a']);
  assert.equal(res.status, 'WINNER');
  assert.equal(res.winnerPlayerId, 'b');
});

test('faixa da resposta do PV vem do estado sincronizado (ultima pergunta do jogador da vez)', () => {
  const entry = (roundNumber: number, asker: string) => ({ formattedQuestion: `${roundNumber}${asker}`, answerSummary: 'sim', roundNumber, askerPlayerId: asker }) as any;
  const pv = { auctionRound: 2, activeTurnPlayerId: 'p1', questionHistory: [entry(2, 'p1'), entry(1, 'p2')] } as any;
  assert.equal(latestTurnAnswer(pv)?.question, '2p1');
  assert.equal(latestTurnAnswer({ ...pv, auctionRound: 3 }), null);
  assert.equal(latestTurnAnswer({ ...pv, activeTurnPlayerId: 'p2' }), null);
});

// ---------------------------------------------------------------- Nota: nota secreta fora do estado publico
test('Nota: a nota secreta fica so na TV ate a revelacao', () => {
  const secretId = newNotaSecretId();
  storeNotaSecret(secretId, 7);
  const state = { secretId, secretScore: undefined } as any;
  assert.ok(!JSON.stringify(state).includes('"secretScore":7'));
  assert.equal(notaSecretOf(state), 7, 'a TV que sorteou acha a nota pelo id');
  assert.equal(revealNotaSecret(state).secretScore, 7, 'na revelacao a nota entra no estado publico');
  assert.equal(notaSecretOf({ secretId: 'outro' } as any), undefined, 'outro aparelho nao sabe a nota');
});

// ---------------------------------------------------------------- nomes
test('nomes: "IA ..." e reservado, nome repetido de quem esta jogando sugere "Nome 2", maximo de 24 caracteres', () => {
  const room = { players: [mk('ia-facil-x', 'A', 0, { name: 'IA Fácil' } as any), mk('p1', 'A', 0, { name: 'Carla', deviceClientId: 'cel-1', connectionType: 'mobile' } as any)] } as any;
  const reserved = checkJoinName(room, 'IA Fácil');
  assert.equal(reserved.ok, false);
  assert.equal(!reserved.ok && reserved.reason, 'reserved');
  const dup = checkJoinName(room, '  Carla ', 'cel-2');
  assert.equal(dup.ok, false);
  assert.equal(!dup.ok && dup.suggestion, 'Carla 2');
  assert.equal(checkJoinName(room, 'Carla', 'cel-1').ok, true, 'o mesmo aparelho volta para o lugar dele');
  assert.equal(cleanPlayerName('x'.repeat(200)).length, MAX_PLAYER_NAME_LENGTH);
});

test('nomes: um 2o celular com o mesmo nome nao toma o lugar de quem esta jogando', () => {
  const base = createDefaultRoom('TESTE1', 'host');
  const first = claimOrRegisterPlayerInRoom(base, { clientId: 'cel-1', playerName: 'Carla', role: 'player', roomCode: 'TESTE1' } as any);
  const second = claimOrRegisterPlayerInRoom(first.nextRoom, { clientId: 'cel-2', playerName: 'Carla', role: 'player', roomCode: 'TESTE1' } as any);
  assert.notEqual(second.claimedPlayer.id, first.claimedPlayer.id);
  assert.equal(second.claimedPlayer.name, 'Carla 2');
  const bot = claimOrRegisterPlayerInRoom(first.nextRoom, { clientId: 'cel-3', playerName: 'IA Difícil', role: 'player', roomCode: 'TESTE1' } as any);
  assert.ok(!bot.claimedPlayer.name.startsWith('IA '));
});

test('quem entra no meio da partida espera a proxima rodada', () => {
  const base = { ...createDefaultRoom('TESTE1', 'host'), screen: 'playing', activeGame: 'nota' } as GameRoom;
  const res = claimOrRegisterPlayerInRoom(base, { clientId: 'cel-9', playerName: 'Novo', role: 'player', roomCode: 'TESTE1' } as any);
  assert.equal(res.claimedPlayer.waitingNextRound, true);
});

// ---------------------------------------------------------------- jogador ausente
test('presenca: celular sem sinal ha mais de 15 s fica offline', () => {
  const room = { players: [mk('p1', 'A', 0, { connectionType: 'mobile', lastActive: 0 } as any), mk('tv', 'B', 0, { lastActive: 0 })] } as any;
  const out = markStalePlayersOffline(room, 20_000);
  assert.equal(out.players[0].connected, false);
  assert.equal(out.players[1].connected, true, 'lugar criado na TV nao depende de sinal');
  assert.equal(markStalePlayersOffline(room, 10_000), room);
});

test('TV: "Pular a vez" passa a vez nos jogos de turno e "Tirar da rodada" limpa o estado do jogo', () => {
  const players = [mk('a', 'A', 0), mk('b', 'B', 0), mk('c', 'A', 0)];
  const room = {
    ...createDefaultRoom('TESTE1', 'host'),
    screen: 'playing',
    activeGame: 'pontinhos',
    players,
    pontinhos: { phase: 'PLAYING', turnPlayerId: 'b', pointsAwarded: {} }
  } as any as GameRoom;
  assert.ok(canControlTurn(room));
  assert.equal(currentTurnPlayerId(room), 'b');
  assert.equal(currentTurnPlayerId(skipTurn(room)), 'c');
  const removed = removePlayerFromGameState(room, 'b');
  assert.notEqual(removed.pontinhos!.turnPlayerId, 'b');
});

test('PV: pular uma vez reinicia o leilão e tirar o jogador escolhe um alvo diferente', () => {
  const room = {
    screen: 'playing',
    activeGame: 'perguntas-e-verdades',
    players: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd', waitingNextRound: true }],
    perguntasEVerdades: {
      phase: 'PLAYER_ACTION', activeTurnPlayerId: 'a', targetOpponentId: 'b',
      auctionRound: 1, bettingPlayerIndex: 2, tokenTimerConfig: 30,
      auctionWinnerId: 'a', auctionWinningBid: 3,
      tokens: { a: 7, b: 10, c: 10 },
      currentBids: { a: 3, b: 2, c: 0 }, bidSubmitted: { a: true, b: true, c: true }
    }
  } as unknown as GameRoom;
  const skipped = skipTurn(room).perguntasEVerdades!;
  assert.equal(skipped.phase, 'TOKEN_AUCTION');
  assert.equal(skipped.bettingPlayerIndex, 0);
  assert.equal(skipped.timerSeconds, 30);
  assert.deepEqual(skipped.bidSubmitted, {});
  const removed = removeFromRound(room, 'a');
  assert.equal(removed.perguntasEVerdades?.activeTurnPlayerId, 'b');
  assert.equal(removed.perguntasEVerdades?.targetOpponentId, 'c');
  assert.equal(removed.players[0].waitingNextRound, true);
});

// ---------------------------------------------------------------- normalizacao e F5
test('normalizeRoomState: estado quebrado nao derruba a tela', () => {
  assert.equal(normalizeRoomState(null), null);
  assert.equal(normalizeRoomState('lixo'), null);
  assert.equal(normalizeRoomState({ roomId: 'ABC123', players: 'x' }), null, 'forma invalida e descartada');
  const out = normalizeRoomState({ roomId: 'ABC123', screen: 'playing', activeGame: 'jogo-que-nao-existe', players: [{ id: 'p1' }, 'lixo'] })!;
  assert.ok(Array.isArray(out.players));
  assert.ok(out.teams.A && out.teams.B, 'equipes A e B sempre existem (TypeError do WindowWrapperView)');
  assert.equal(out.screen, 'lobby', 'tela de jogo sem jogo valido volta ao lobby');
});

test('normalizeRoomState: tira a linha secreta do Na Sua Faixa do estado publico', () => {
  const room = { ...createDefaultRoom('ABC123', 'h'), naSuaFaixa: { rulesVersion: 2, phase: 'GUESS', answer: 500 } } as any;
  assert.equal(Object.hasOwn(normalizeRoomState(room)!.naSuaFaixa!, 'answer'), false);
  assert.equal(Object.hasOwn(publicFaixaRoom(room).naSuaFaixa!, 'answer'), false);
});

test('F5 na TV: volta sozinha para a partida salva ha menos de 30 min', () => {
  const now = 1_000_000_000;
  const room = { ...createDefaultRoom('ABC123', 'h'), screen: 'playing', activeGame: 'nota', lastUpdated: now - 60_000 } as GameRoom;
  assert.equal(shouldAutoResume(room, now), true);
  assert.equal(shouldAutoResume({ ...room, lastUpdated: now - AUTO_RESUME_MAX_AGE_MS - 1 }, now), false);
  assert.equal(shouldAutoResume({ ...room, screen: 'lobby', activeGame: null }, now), false);
});

// ---------------------------------------------------------------- modo programa
test('Mimica modo programa: toda equipe joga o mesmo numero de vezes; Quem Sou Eu: pelo menos 1 rodada por jogador', () => {
  const players = [mk('a', 'A', 0), mk('b', 'B', 0), mk('c', 'C', 0), mk('d', 'A', 0), mk('e', 'B', 0), mk('f', 'C', 0)];
  const show = { ruleset: 'show' } as any;
  assert.equal(matchRoundsFor('mimica', 2, 3, players.length, show), 6, '2 voltas x 3 equipes');
  assert.equal(matchRoundsFor('proibido', 4, 3, players.length, {}) % 3, 0, 'vez por equipe: multiplo do numero de equipes');
  assert.ok(matchRoundsFor('quem-sou-eu', 2, 3, players.length, show) >= players.length);
});

test('tela de fim: empate 0 a 0 depois dos desempates mostra todos os empatados, nao so o primeiro', () => {
  let room = lastRound('nota', [mk('Ana', 'A', 0), mk('Bia', 'B', 0), mk('Caio', 'A', 0)]);
  for (let i = 0; i < MAX_TIEBREAK_ROUNDS; i++) {
    room = next(room);
    room = { ...room, roundNumber: room.maxRounds, nota: { pointsAwarded: {} } as any };
  }
  const out = next(room);
  assert.equal(out.screen, 'game-over');
  const model = buildVictoryModel(out);
  assert.equal(model.tie, true);
  assert.deepEqual(model.champions.map((c: any) => c.name).sort(), ['Ana', 'Bia', 'Caio']);
});
