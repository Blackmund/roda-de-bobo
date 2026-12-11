import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { GameRoom } from '../types/game';
import {
  desembolaWordFromPath, normalizeDesembolaConfig, type DesembolaAction, type DesembolaMode,
} from '../types/desembola';
import { createDesembolaDictionary, generateDesembolaBoard, solveDesembola } from '../utils/desembolaDictionary';
import {
  applyDesembolaAction, desembolaDailySeed, newDesembolaLedger, startDesembolaRound, tickDesembola,
} from '../utils/desembolaEngine';
import { dispatchDesembolaHost, startDesembolaMatch } from '../utils/desembolaRoom';
import {
  openDesembolaAction, openDesembolaReceipt, readDesembolaPending, readDesembolaPrivate, saveDesembolaPending,
  saveDesembolaPrivate, wrapDesembolaAction,
} from '../utils/desembolaSession';
import { newDeviceKeys } from '../utils/desembolaDevice';
import { createDesembolaEndpoint } from '../utils/desembolaTransport';
import { createDefaultRoom } from '../utils/roomManager';
import { desembolaTestDictionary, simulateDesembola } from './desembolaSimulation';

const dictionary = createDesembolaDictionary(['CÁSA', 'CASAL', 'QUASE'], ['CASA']);
const partyConfig = normalizeDesembolaConfig({ challenges: true });
const board = ['C', 'A', 'S', 'A', 'O', 'F', 'I', 'L', 'QU', 'A', 'S', 'E', 'G', 'M', 'P', 'T'];
const casa = { type: 'word', path: [0, 1, 2, 3] } as const;
const word = (path: readonly number[]): DesembolaAction => ({ type: 'word', path: [...path] });

test('configuração limitada, grade diagonal, QU e acentos', () => {
  assert.equal(normalizeDesembolaConfig({ seconds: 500 }).seconds, 240);
  assert.equal(normalizeDesembolaConfig({ seconds: 10 }).seconds, 30);
  assert.equal(normalizeDesembolaConfig({ mode: 'diario', size: 6, seconds: 30 }).seconds, 90);
  assert.equal(normalizeDesembolaConfig({ challenges: true, scoring: 'classica' }).challenges, false);
  assert.equal(desembolaWordFromPath(board, 4, [8, 9, 10, 11]), 'QUASE');
  assert.equal(desembolaWordFromPath(board, 4, [0, 5, 10, 15]), 'CFST');
  assert.equal(desembolaWordFromPath(board, 4, [0, 5, 0]), undefined);
  assert.equal(desembolaWordFromPath(board, 4, [3, 4]), undefined);
  assert.equal(dictionary.has('CASA', partyConfig), true);
  assert.equal(dictionary.has('PLAY', partyConfig), false);
  assert.equal(desembolaDailySeed(Date.UTC(2026, 11, 10, 2, 59)), 20261209);
  assert.equal(desembolaDailySeed(Date.UTC(2026, 11, 10, 3)), 20261210);
  for (const size of [4, 5, 6] as const) {
    const config = normalizeDesembolaConfig({ size });
    assert.equal(generateDesembolaBoard(config, dictionary, 42).length, size ** 2);
  }
});

test('uma palavra por jogador, sigilo e contestação sem bônus', () => {
  let state = { ...startDesembolaRound({ id: '1', playerIds: ['a', 'b'], config: partyConfig, now: 0, seed: 2, dictionary }), board };
  let ledger = newDesembolaLedger(state.id);
  const apply = (action: DesembolaAction, player: string, at = state.startsAt + 500) => {
    const result = applyDesembolaAction(state, ledger, action, player, player === 'host', at, dictionary);
    state = { ...result.state, board };
    ledger = result.ledger;
    return result.reply;
  };
  assert.deepEqual(apply(word(casa.path), 'a'), { ok: true, word: 'CASA' });
  assert.deepEqual(apply(word(casa.path), 'a'), { ok: false, reason: 'duplicate' });
  assert.deepEqual(apply(word(casa.path), 'b'), { ok: true, word: 'CASA' });
  assert.equal(apply(word([0, 1, 2, 3, 7]), 'a').ok, true);
  assert.doesNotMatch(JSON.stringify(state), /CASA/);
  state = { ...tickDesembola(state, ledger, state.endsAt, dictionary), board };
  assert.equal(state.phase, 'judging');
  assert.deepEqual(state.challengeCandidates, [{ playerId: 'a', word: 'CASAL' }]);
  assert.equal(Boolean(state.results), false);
  const judgingAt = state.endsAt - 1000;
  assert.equal(apply({ type: 'challenge', targetId: 'a', word: 'CASAL' }, 'b', judgingAt).ok, true);
  assert.equal(apply({ type: 'verdict', challengeId: '0', verdict: 'rejeitada' }, 'b', judgingAt).ok, true);
  assert.equal(apply({ type: 'end-judging' }, 'host', judgingAt).ok, true);
  assert.equal(state.results?.find((entry) => entry.playerId === 'a')?.points, 5);
  assert.equal(state.results?.find((entry) => entry.playerId === 'b')?.points, 2);
  assert.equal(state.results?.[0].words.find((entry) => entry.word === 'CASAL')?.rejected, true);
});

test('Clássica descarta palavras em comum, e Diário pontua sem bônus de exclusividade', () => {
  for (const mode of ['festa', 'diario'] as const) {
    let state = {
      ...startDesembolaRound({
        id: mode, playerIds: ['a', 'b'], config: { mode, scoring: 'classica' },
        now: 0, seed: 2, dictionary,
      }),
      board,
    };
    let ledger = newDesembolaLedger(state.id);
    for (const [player, action] of [
      ['a', word(casa.path)], ['b', word(casa.path)], ['a', word([0, 1, 2, 3, 7])],
    ] as const) {
      const result = applyDesembolaAction(state, ledger, action, player, false, state.startsAt + 1, dictionary);
      state = { ...result.state, board };
      ledger = result.ledger;
      assert.ok(result.reply.ok);
    }
    const result = tickDesembola(state, ledger, state.endsAt).results!;
    assert.deepEqual(result.map(({ points }) => points), mode === 'festa' ? [2, 0] : [5, 2]);
  }
});

test('rodadas infinitas aceitam ajustes entre rodadas e terminam por ação da TV', async () => {
  const run = (updater: (current: GameRoom) => GameRoom) => { room = updater(room); };
  const originalFetch = globalThis.fetch;
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { value: {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value),
  }, configurable: true });
  globalThis.fetch = async (url) => new Response(await readFile(new URL(`../../public${url}`, import.meta.url), 'utf8'));
  const base = createDefaultRoom('RUN', 'host');
  let room: GameRoom = { ...base, connectionMode: 'host', activeGame: 'desembola', screen: 'lobby' };
  room.players = ['a', 'b'].map((id) => ({
    id, name: id, avatar: '🔤', color: '#111111', isVip: false, team: 'A', score: 0,
    connected: true, lastActive: 0, powerCards: { ligacao: false, troca: false, x2: false, menos1: false },
  }));
  const host = (action: DesembolaAction) => dispatchDesembolaHost(room, run, { clientId: 'host', action });
  try {
    await startDesembolaMatch(room, { ...base.customConfig!, desembola: normalizeDesembolaConfig({ rounds: 0 }) }, run);
    assert.ok((await host({ type: 'end-round' })).ok);
    assert.ok((await host({ type: 'configure-next', config: { size: 5 } })).ok);
    assert.ok((await host({ type: 'next-round' })).ok);
    assert.equal(room.roundNumber, 2);
    assert.equal(room.desembola?.size, 5);
    assert.equal(room.screen, 'playing');
    assert.ok((await host({ type: 'end-round' })).ok);
    assert.ok((await host({ type: 'finish' })).ok);
    assert.equal(room.screen, 'game-over');
    assert.equal(room.sessionStats.history[0].roundsPlayed, 2);
  } finally {
    globalThis.fetch = originalFetch;
    Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('MQTT e WebSocket recebem o mesmo envelope, com reenvio após recarregar TV e celular', async () => {
  const hostStorage = new Map<string, string>();
  const controllerStorage = new Map<string, string>();
  const storage = (values: Map<string, string>) => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  const originalFetch = globalThis.fetch;
  Object.defineProperty(globalThis, 'localStorage', { value: storage(hostStorage), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: storage(controllerStorage), configurable: true });
  globalThis.fetch = async (url) => new Response(await readFile(new URL(`../../public${url}`, import.meta.url), 'utf8'));
  let room: GameRoom = { ...createDefaultRoom('WIRE', 'host'), connectionMode: 'host', screen: 'lobby', activeGame: 'desembola' };
  room.players = ['a', 'b'].map((id) => ({
    id, deviceClientId: id, name: id, avatar: '🔤', color: '#111111', isVip: false, team: 'A', score: 0,
    connected: true, lastActive: 0, powerCards: { ligacao: false, troca: false, x2: false, menos1: false },
  }));
  const update = (updater: (previous: GameRoom) => GameRoom) => { room = updater(room); };
  try {
    await startDesembolaMatch(room, room.customConfig, update);
    const state = { ...room.desembola!, startsAt: Date.now() - 100 };
    const privateRound = readDesembolaPrivate(room)!;
    room.desembola = state;
    saveDesembolaPrivate(room, { ...privateRound, state });
    const [found, path] = [...solveDesembola(state.board, state.size, state.config, desembolaTestDictionary())][0];
    const messages = ['a', 'b'].map((id) => wrapDesembolaAction(state, word(path), id, id)!);
    saveDesembolaPending(room.roomId, 'a', [messages[0]]);
    const restartingPhone = readDesembolaPending(room.roomId, 'a')[0];
    const sameRound = room;
    const packets = [...messages, restartingPhone, ...messages].map((message) => JSON.parse(JSON.stringify(message.envelope)));
    assert.equal(openDesembolaAction(packets[0], newDeviceKeys().secretKey), undefined);
    await Promise.all(packets.map((payload) => dispatchDesembolaHost(sameRound, update, { payload })));
    assert.equal(room.desembola?.participants.a.count, 1);
    assert.equal(room.desembola?.participants.b.count, 1);
    assert.equal(room.desembola?.results, undefined);
    assert.deepEqual(openDesembolaReceipt(room.desembola!, restartingPhone), { ok: true, word: found });
    assert.equal(openDesembolaReceipt(room.desembola!, messages[0], newDeviceKeys()), undefined);
    const restarted = JSON.parse(JSON.stringify(room)) as GameRoom;
    const refreshed = new Map(hostStorage);
    Object.defineProperty(globalThis, 'localStorage', { value: storage(refreshed), configurable: true });
    room = restarted;
    await dispatchDesembolaHost(room, update, { payload: messages[0].envelope });
    assert.equal(room.desembola?.participants.a.count, 1);
    await dispatchDesembolaHost(room, update, { clientId: 'host', action: { type: 'end-round' } });
    assert.equal(room.desembola?.results?.flatMap((result) => result.words).length, 2);
    assert.equal(room.desembola?.results?.some((result) => result.words[0].unique), false);
  } finally {
    globalThis.fetch = originalFetch;
    Reflect.deleteProperty(globalThis, 'localStorage');
    Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

test('o tabuleiro do dia não muda com os filtros de vocabulário da sala', () => {
  const start = (config: object) => startDesembolaRound({
    id: 'd', playerIds: ['a', 'b'], config: { mode: 'diario', ...config }, now: Date.UTC(2026, 11, 10, 12), seed: 1,
    dictionary: desembolaTestDictionary(),
  }).board;
  assert.deepEqual(start({ familyFriendly: true, modernSlang: true }), start({}));
  assert.notDeepEqual(start({ dailyOffset: 1 }), start({}));
});

test('celular recebe a resposta quando a sala muda, sem esperar o reenvio, e a TV segue sem o hostId', async () => {
  const memory = () => {
    const values = new Map<string, string>();
    return {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    };
  };
  const originalFetch = globalThis.fetch;
  Object.defineProperty(globalThis, 'localStorage', { value: memory(), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: memory(), configurable: true });
  globalThis.fetch = async (url) => new Response(await readFile(new URL(`../../public${url}`, import.meta.url), 'utf8'));
  let room: GameRoom = { ...createDefaultRoom('SYNC', 'host'), connectionMode: 'host', screen: 'lobby', activeGame: 'desembola' };
  room.players = ['a', 'b'].map((id) => ({
    id, deviceClientId: id, name: id, avatar: '🔤', color: '#111111', isVip: false, team: 'A', score: 0, waitingNextRound: true,
    connected: true, lastActive: 0, powerCards: { ligacao: false, troca: false, x2: false, menos1: false },
  }));
  const update = (updater: (previous: GameRoom) => GameRoom) => { room = updater(room); };
  let sent = 0;
  let own: string[] = [];
  let phone: ReturnType<typeof createDesembolaEndpoint> | undefined;
  try {
    await startDesembolaMatch(room, room.customConfig, update);
    assert.deepEqual(room.players.map((player) => player.waitingNextRound), [false, false]);
    const state = { ...room.desembola!, startsAt: Date.now() - 100 };
    saveDesembolaPrivate(room, { ...readDesembolaPrivate(room)!, state });
    room = { ...room, desembola: state, hostId: 'outro' };
    const [found, path] = [...solveDesembola(state.board, state.size, state.config, desembolaTestDictionary())][0];
    let delivered: Promise<unknown> = Promise.resolve();
    phone = createDesembolaEndpoint({
      roomCode: room.roomId, clientId: 'a', host: false, getRoom: () => room, update,
      publish: (_, payload) => { sent++; delivered = dispatchDesembolaHost(room, update, { payload }); },
      onOwnWords: (words) => { own = words; },
    });
    const reply = phone.send(word(path));
    await delivered;
    phone.sync();
    assert.deepEqual(await Promise.race([reply, new Promise((resolve) => setTimeout(resolve, 300, 'esperou'))]), { ok: true, word: found });
    assert.equal(sent, 1);
    assert.deepEqual(own, [found]);
    // Um celular em "Ver Tela da TV" não tem a rodada guardada e não pode tomar a partida da TV.
    const tv = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { value: memory(), configurable: true });
    const before = room;
    for (const type of ['end-round', 'next-round', 'finish'] as const) {
      assert.equal((await dispatchDesembolaHost(room, update, { clientId: 'b', action: { type } })).ok, false);
    }
    const reveal = { ...room, desembola: { ...room.desembola!, phase: 'reveal' as const } };
    assert.deepEqual(await dispatchDesembolaHost(reveal, update, { clientId: 'b', action: { type: 'next-round' } }), { ok: false, reason: 'unavailable' });
    assert.equal(room, before);
    Object.defineProperty(globalThis, 'localStorage', { value: tv, configurable: true });
    // Quem saiu não leva a partida, mesmo com mais estrelas.
    assert.ok((await dispatchDesembolaHost(room, update, { clientId: 'tv', action: { type: 'end-round' } })).ok);
    assert.equal(room.desembola?.totals.a.stars, 1);
    room = { ...room, players: room.players.filter((player) => player.id !== 'a') };
    assert.ok((await dispatchDesembolaHost(room, update, { clientId: 'tv', action: { type: 'finish' } })).ok);
    assert.deepEqual(room.sessionStats.history[0].winnerPlayerIds, ['b']);
  } finally {
    phone?.stop();
    globalThis.fetch = originalFetch;
    Reflect.deleteProperty(globalThis, 'localStorage');
    Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

for (const mode of ['festa', 'diario', 'sobrevivencia'] as const satisfies readonly DesembolaMode[]) {
  for (const count of [2, 8]) {
    test(`partida completa de ${mode}, ${count} jogadores`, () => {
      const report = simulateDesembola(mode, count, 91);
      assert.equal(report.room.screen, 'game-over');
      assert.equal(report.room.sessionStats.totalMatches, 1);
      assert.ok(report.room.sessionStats.history[0].winnerPlayerIds?.length);
      assert.equal(Object.keys(report.submissions).length, count);
    });
  }
}

test('IAs têm atrasos humanos e produção ordenada por nível', (context) => {
  const summaries = ['facil', 'medio', 'dificil'].map((level) => {
    let words = 0;
    const delays: number[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const report = simulateDesembola('diario', 2, seed, [level]);
      words += Object.values(report.submissions).reduce((total, count) => total + count, 0);
      delays.push(...Object.values(report.delays).flat());
    }
    return { level, words: words / 24, delay: delays.reduce((a, b) => a + b, 0) / delays.length / 1000 };
  });
  context.diagnostic(JSON.stringify(summaries));
  assert.ok(summaries[0].words < summaries[1].words && summaries[1].words < summaries[2].words);
  assert.ok(summaries[2].delay >= 2 && summaries[0].delay < 15);
});
