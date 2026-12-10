import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CODE, player, resetDevice, roomWith } from './domHarness';
import type { GameRoom } from '../types/game';
import { DEFAULT_GAME_CUSTOM_CONFIG } from '../types/game';
import { normalizeDesembolaConfig, type DesembolaReply } from '../types/desembola';
import {
  acceptsDesembolaStart, actsAsRoomHost, desembolaStartRoute, needsPhones, returnsToOwnBoard, surpriseGames, type DesembolaDevice,
} from '../app/desembolaRole';
import { newDeviceKeys } from '../utils/desembolaDevice';
import { rememberOwnRoom } from '../utils/ownRooms';
import { resumeOwnMatch } from '../utils/desembolaGuard';
import { dispatchDesembolaHost, startDesembolaMatch, updateDesembolaHost } from '../utils/desembolaRoom';
import { desembolaRoundPlayers, openDesembolaReceipt, readDesembolaPrivate, saveDesembolaPrivate, wrapDesembolaAction } from '../utils/desembolaSession';
import { bindDesembolaDevice, desembolaHostKey, forgetDesembolaDevice, purgeDesembola } from '../utils/desembolaStore';
import { solveDesembola } from '../utils/desembolaDictionary';
import { desembolaTestDictionary } from './desembolaSimulation';

beforeEach(() => resetDevice());

/** Partida já valendo palavras, com a sala e o atualizador de quem conduz. */
async function match(over: Partial<GameRoom> = {}, config = {}) {
  let room = roomWith({ activeGame: 'desembola', ...over });
  const update = (updater: (current: GameRoom) => GameRoom) => { room = updater(room); };
  await startDesembolaMatch(room, { ...DEFAULT_GAME_CUSTOM_CONFIG, desembola: normalizeDesembolaConfig(config) }, update);
  if (room.desembola) {
    const state = { ...room.desembola, startsAt: Date.now() - 100 };
    saveDesembolaPrivate(room, { ...readDesembolaPrivate(room)!, state });
    room = { ...room, desembola: state };
  }
  const paths = room.desembola ? [...solveDesembola(room.desembola.board, room.desembola.size, room.desembola.config, desembolaTestDictionary()).values()] : [];
  const word = (index: number) => ({ type: 'word' as const, path: paths[index] });
  return { get: () => room, set: (next: GameRoom) => { room = next; }, update, word };
}

test('item 4: só o celular com o segredo do lugar manda palavra por ele', async () => {
  const game = await match({ players: [player('fix-ana', { deviceClientId: 'cel-ana' }), player('beto'), player('visita', { deviceClientId: undefined, connectionType: 'tv-local' })] });
  const ana = newDeviceKeys();
  const intruder = newDeviceKeys();
  const send = async (keys: typeof ana, clientId: string, playerId: string, index: number) => {
    const message = wrapDesembolaAction(game.get().desembola!, game.word(index), clientId, playerId, keys)!;
    const reply = await dispatchDesembolaHost(game.get(), game.update, { payload: message.envelope });
    return { reply, receipt: openDesembolaReceipt(game.get().desembola!, message, keys) };
  };
  const count = (id: string) => game.get().desembola!.participants[id].count;
  assert.equal(bindDesembolaDevice(CODE, 'cel-ana', ana.publicKey), ana.publicKey);
  const refused = await send(intruder, 'cel-ana', 'fix-ana', 0);
  assert.deepEqual(refused.receipt, { ok: false, reason: 'device' } satisfies DesembolaReply);
  assert.equal((await send(intruder, 'fix-ana', 'fix-ana', 0)).reply.ok, false, 'o id do lugar não é prova');
  assert.equal((await send(intruder, 'visita', 'visita', 0)).reply.ok, false, 'lugar sem celular não recebe palavra pela rede');
  assert.equal(count('fix-ana') + count('visita'), 0);
  // Recarregar ou reconectar mantém o segredo; a resposta continua chegando.
  assert.equal((await send(ana, 'cel-ana', 'fix-ana', 0)).receipt?.ok, true);
  assert.equal((await send(ana, 'cel-ana', 'fix-ana', 1)).receipt?.ok, true);
  assert.equal(count('fix-ana'), 2);
  // Quem conduz tirou a pessoa da sala: o mesmo aparelho volta com outra chave.
  forgetDesembolaDevice(CODE, 'cel-ana');
  const fresh = newDeviceKeys();
  assert.equal((await send(fresh, 'cel-ana', 'fix-ana', 2)).receipt?.ok, true);
  assert.equal((await send(ana, 'cel-ana', 'fix-ana', 3)).receipt?.ok, false);
});

test('item 4: o segredo do celular é um só por aparelho e não circula na sala', async () => {
  const { deviceKeys } = await import('../utils/desembolaDevice');
  const keys = deviceKeys();
  assert.deepEqual(deviceKeys(), keys);
  const game = await match();
  const message = wrapDesembolaAction(game.get().desembola!, game.word(0), 'ana', 'ana')!;
  assert.equal(message.envelope.publicKey, keys.publicKey);
  await dispatchDesembolaHost(game.get(), game.update, { payload: message.envelope });
  assert.ok(!JSON.stringify([message, game.get()]).includes(keys.secretKey));
});

test('item 3: avançar a rodada usa o placar guardado, mesmo se a tela mostrar outro', async () => {
  const game = await match({}, { rounds: 2 });
  const host = (type: 'end-round' | 'next-round') => dispatchDesembolaHost(game.get(), game.update, { clientId: 'dono', action: { type } });
  assert.ok((await host('end-round')).ok);
  const shown = game.get().desembola!;
  game.set({ ...game.get(), desembola: { ...shown, totals: { beto: { stars: 9, points: 99 } }, results: shown.results!.map((r) => ({ ...r, points: 99 })) } });
  assert.ok((await host('next-round')).ok);
  assert.deepEqual(game.get().players.map((p) => p.score), [0, 0]);
  assert.equal(game.get().desembola?.totals.beto.points, 0);
});

test('item 3: ao retomar, o servidor só acrescenta quem chegou ou a saída do jogo', async () => {
  const game = await match();
  const own = game.get();
  const server = { ...own, lastUpdated: own.lastUpdated + 5, players: [...own.players.map((p) => ({ ...p, score: 50 })), player('caio', { score: 70 })], desembola: { ...own.desembola!, transportKey: 'x' } };
  const resumed = resumeOwnMatch(own, server);
  assert.equal(resumed.desembola, own.desembola);
  assert.deepEqual(resumed.players.map((p) => [p.id, p.score]), [['ana', 0], ['beto', 0], ['caio', 0]]);
  assert.equal(resumeOwnMatch(own, { ...server, screen: 'lobby', activeGame: null }).screen, 'playing', 'um lobby velho não tira da partida');
  assert.equal(resumeOwnMatch(own, { ...server, screen: 'lobby', activeGame: null, leftDesembola: own.desembola!.id }).screen, 'lobby');
  assert.equal(resumeOwnMatch(roomWith(), server).screen, 'lobby', 'uma partida que não é desta TV não aparece do nada');
});

test('item 5: tela apagada por pouco tempo não tira da rodada seguinte; quem saiu de verdade fica fora', () => {
  const now = Date.now();
  const away = (id: string, ms: number) => player(id, { connected: false, lastActive: now - ms });
  const room = (players: GameRoom['players']) => desembolaRoundPlayers(roomWith({ players }), now);
  assert.deepEqual(room([player('ana'), away('beto', 40000), away('caio', 10 * 60000)]), ['ana', 'beto']);
  const eight = Array.from({ length: 8 }, (_, i) => player(`p${i}`));
  assert.deepEqual(room([away('beto', 40000), ...eight]), eight.map((p) => p.id), 'com a mesa cheia, quem está conectado vem antes');
});

test('item 5: a rodada com alguém ausente termina sozinha', async () => {
  const game = await match({ players: [player('ana'), player('beto', { connected: false, lastActive: Date.now() - 30000 })] });
  assert.deepEqual(game.get().desembola!.playerIds, ['ana', 'beto']);
  const saved = readDesembolaPrivate(game.get())!;
  const over = { ...saved.state, startsAt: 1, endsAt: 2 };
  saveDesembolaPrivate(game.get(), { ...saved, state: over });
  game.set({ ...game.get(), desembola: over });
  await updateDesembolaHost(game.get(), game.update);
  assert.equal(game.get().desembola?.phase, 'reveal');
});

test('item 6: armazenamento cheio não derruba a TV, e a rodada segue pela memória', async () => {
  const originals = { localStorage, sessionStorage };
  const full = { length: 0, key: () => null, getItem: () => null, removeItem: () => {}, setItem: () => { throw new DOMException('cheio', 'QuotaExceededError'); } };
  for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: full, configurable: true });
  try {
    const game = await match();
    const message = wrapDesembolaAction(game.get().desembola!, game.word(0), 'ana', 'ana')!;
    assert.ok((await dispatchDesembolaHost(game.get(), game.update, { payload: message.envelope })).ok);
    assert.equal(game.get().desembola?.participants.ana.count, 1);
    for (const type of ['end-round', 'next-round'] as const) {
      assert.ok((await dispatchDesembolaHost(game.get(), game.update, { clientId: 'dono', action: { type } })).ok);
    }
    assert.equal(game.get().roundNumber, 2);
  } finally {
    for (const [name, value] of Object.entries(originals)) Object.defineProperty(globalThis, name, { value, configurable: true });
    // Larga o que ficou na memória desta aba.
    const { removeStored } = await import('../utils/desembolaStore');
    for (const key of [desembolaHostKey(CODE), `rdb:desembola:celulares:${CODE}`, 'rdb:desembola:meu-celular']) removeStored('localStorage', key);
  }
});

test('item 6: partidas velhas são apagadas ao começar, e a rodada desta sala sai no fim', async () => {
  const old = (hours: number) => JSON.stringify({ state: { id: 'x', sentAt: Date.now() - hours * 3600000 } });
  localStorage.setItem(desembolaHostKey('VELHA1'), old(13));
  localStorage.setItem(desembolaHostKey('RECENT'), old(1));
  localStorage.setItem('rdb:desembola:celulares:VELHA1', JSON.stringify({ at: 1, keys: {} }));
  localStorage.setItem('rb_room_state_VELHA1', '{}');
  const game = await match({}, { rounds: 1 });
  assert.equal(localStorage.getItem(desembolaHostKey('VELHA1')), null);
  assert.equal(localStorage.getItem('rdb:desembola:celulares:VELHA1'), null);
  assert.ok(localStorage.getItem(desembolaHostKey('RECENT')) && localStorage.getItem('rb_room_state_VELHA1'));
  for (const type of ['end-round', 'next-round'] as const) await dispatchDesembolaHost(game.get(), game.update, { clientId: 'dono', action: { type } });
  assert.equal(game.get().screen, 'game-over');
  assert.equal(localStorage.getItem(desembolaHostKey(CODE)), null);
  purgeDesembola(CODE, Infinity);
  assert.equal(localStorage.getItem(desembolaHostKey('RECENT')), null);
});

test('item 7: com duas abas da TV, cada jogada marcada de uma IA acontece uma vez', async () => {
  const bot = player('ia-impossivel-1', { deviceClientId: undefined, connectionType: 'tv-local' });
  const game = await match({ players: [player('ana'), bot] });
  // Cada aba tem a própria cópia da sala, e as duas leem a mesma rodada guardada.
  const tabs = [game.get(), game.get()];
  const tick = () => Promise.all(tabs.map((_, i) => updateDesembolaHost(tabs[i], (updater) => { tabs[i] = updater(tabs[i]); })));
  await tick();
  const agenda = readDesembolaPrivate(tabs[0])!;
  assert.ok(agenda.bots![bot.id] > Date.now());
  const words = () => Object.keys(readDesembolaPrivate(tabs[0])!.ledger.words[bot.id] ?? {}).length;
  for (let turn = 0; turn < 8; turn++) {
    const before = words();
    saveDesembolaPrivate(tabs[0], { ...readDesembolaPrivate(tabs[0])!, bots: { [bot.id]: Date.now() - 1 } });
    await tick();
    await tick();
    assert.ok(words() - before <= 1, 'uma palavra por jogada marcada');
  }
  assert.ok(words() >= 1);
  assert.deepEqual(tabs.map((room) => room.desembola!.participants[bot.id].count), [words(), words()]);
});

test('item 8: em "Uma tela só" o sorteio pula o Desembola, a configuração não começa e a partida não nasce', async () => {
  assert.ok(!surpriseGames('local').includes('desembola') && !surpriseGames(undefined).includes('desembola'));
  for (const mode of ['host', 'multi'] as const) assert.ok(surpriseGames(mode).includes('desembola'));
  assert.equal(surpriseGames('local').length, 17);
  assert.equal(needsPhones('adedanha', 'local'), false);
  assert.equal((await match({ connectionMode: 'local' })).get().screen, 'lobby');
  const { Step2ConfigureGame } = await import('../components/setup/Step2ConfigureGame');
  const setup = (activeGame: string, connectionMode: string) => renderToStaticMarkup(createElement(Step2ConfigureGame as never, {
    activeGame, connectionMode, theme: 'Geral', dynamicThemes: [], difficulty: 'medio', timer: 60, rounds: 3,
    customConfig: { ...DEFAULT_GAME_CUSTOM_CONFIG }, onStartDirectly: () => {}, onChangeCustomConfig: () => {}, gameTitle: 'X',
  }));
  const button = (html: string) => html.match(/<button[^>]*setup-start-direct-btn[^>]*>/)![0];
  assert.match(button(setup('desembola', 'local')), /disabled/);
  assert.match(setup('desembola', 'local'), /precisa de celulares/);
  for (const html of [setup('desembola', 'host'), setup('adedanha', 'local')]) {
    assert.doesNotMatch(button(html), /disabled/);
    assert.doesNotMatch(html, /precisa de celulares/);
  }
});

test('itens 1 e 2: quem conduz, quem pede e quem só abre a configuração', () => {
  const at = (clientId: string, hostView: boolean, phoneRoute = !hostView): DesembolaDevice => {
    resetDevice();
    if (clientId === 'dono') rememberOwnRoom(CODE);
    return { clientId, hostView, phoneRoute };
  };
  const multi = roomWith({ connectionMode: 'multi', activeGame: 'desembola', screen: 'game-over' });
  const tv = roomWith({ activeGame: 'desembola', screen: 'game-over' });
  assert.equal(desembolaStartRoute(multi, at('dono', false, false)), 'here');
  assert.equal(desembolaStartRoute(multi, at('ana', false)), 'ask');
  assert.equal(desembolaStartRoute(tv, at('dono', true)), 'here');
  assert.equal(desembolaStartRoute(tv, at('ana', false)), 'setup', 'com TV, o celular abre a configuração nela');
  assert.equal(desembolaStartRoute(tv, at('ana', true)), 'ask', '"Ver Tela da TV" não roda a partida');
  assert.equal(desembolaStartRoute({ ...multi, activeGame: null, screen: 'lobby' }, at('dono', false, false)), 'here');
  assert.equal(acceptsDesembolaStart(multi, at('dono', false, false)), true);
  assert.equal(acceptsDesembolaStart({ ...multi, screen: 'playing' }, at('dono', false, false)), false);
  assert.equal(acceptsDesembolaStart(multi, at('ana', false)), false);
  assert.equal(acceptsDesembolaStart({ ...multi, connectionMode: 'local' }, at('dono', true)), false);
  assert.equal(actsAsRoomHost(tv, at('dono', false, true)), false, 'uma aba de celular no navegador da TV não conduz');
  for (const hostView of [true, false]) assert.equal(actsAsRoomHost({ ...tv, activeGame: 'adedanha' }, at('dono', hostView)), hostView);
  const playing = { ...multi, screen: 'playing' as const, players: [player('ana'), player('dono')] };
  assert.equal(returnsToOwnBoard(playing, at('dono', true)), true);
  assert.equal(returnsToOwnBoard({ ...playing, connectionMode: 'host' }, at('dono', true)), false);
  assert.equal(returnsToOwnBoard({ ...playing, players: [player('ana')] }, at('dono', true)), false);
});
