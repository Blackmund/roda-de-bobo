import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { CODE, mount, mountHook, openCloud, pause, player, resetDevice, roomWith, run, until } from './domHarness';
import type { GameId, GameRoom } from '../types/game';
import App from '../App';
import { buildStartedRoundUpdater } from '../app/buildStartedRoundUpdater';
import { actsAsRoomHost, returnsToOwnBoard } from '../app/desembolaRole';
import { CloudPartyTransport } from '../utils/cloudPartyTransport';
import { rememberOwnRoom } from '../utils/ownRooms';
import { useGameRoom } from '../utils/roomManager';
import { generateRoundContent } from '../utils/aiGameGenerator';
import { shouldAutoResume } from '../utils/sessionPersistence';

/** Modo só celulares, pela nuvem, sem servidor próprio: quem abriu a sala continua falando por ela como controle. */
const cleanup: (() => unknown)[] = [];
afterEach(async () => { for (const end of cleanup.splice(0).reverse()) await end(); });
const $ = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

const people = () => [player('ana', { isVip: true }), player('beto', { team: 'B' }), player('dono')];
const multi = (over: Partial<GameRoom> = {}) => roomWith({ connectionMode: 'multi', players: people(), ...over });
async function playing(game: GameId, over: Partial<GameRoom> = {}): Promise<GameRoom> {
  const room = multi({ activeGame: game, screen: 'rules', ...over });
  const generated = await generateRoundContent(game, 'Geral', { ...room.customConfig, contentSource: 'bank' } as never, [], 'medio');
  const started = buildStartedRoundUpdater({ gameId: game, data: generated.data, currentUserId: 'ana', effectiveTheme: 'Geral', customTheme: 'Geral', generated } as never)(room);
  return { ...started, lastUpdated: Date.now() };
}
function cloud() {
  const net = openCloud();
  cleanup.push(net.close);
  return net;
}
/** O aparelho que abriu a sala, com a tela da TV ou já como controle. */
async function owner(room: GameRoom, hostView = false) {
  resetDevice();
  localStorage.setItem('PARTY_DEVICE_CLIENT_ID', 'dono');
  rememberOwnRoom(CODE);
  localStorage.setItem(`rb_room_state_${CODE}`, JSON.stringify(room));
  const hook = await mountHook(() => useGameRoom(CODE, 'dono', hostView, false, { phoneRoute: false }));
  cleanup.push(hook.unmount);
  return hook.current;
}
async function openApp(room: GameRoom) {
  resetDevice('/');
  localStorage.setItem('PARTY_DEVICE_CLIENT_ID', 'dono');
  rememberOwnRoom(CODE);
  localStorage.setItem(`rb_room_state_${CODE}`, JSON.stringify(room));
  const app = await mount(createElement(App));
  cleanup.push(app.unmount);
}

for (const game of ['adedanha', 'limite'] as const) {
  test(`${game}: começar pelo aparelho que abriu a sala inicia a partida para todos, e ela fica guardada na nuvem`, { timeout: 120000 }, async () => {
    const net = cloud();
    const rules = multi({ activeGame: game, screen: 'rules', lastUpdated: Date.now() - 1000 });
    net.retain(rules);
    await openApp(rules);
    await until(() => $('tutorial-start-game-btn'), 'mostrar as regras');
    await pause(400);
    await run(() => { $('tutorial-start-game-btn')!.click(); });
    await until(() => net.room()?.screen === 'playing', 'guardar a partida na nuvem');
    await pause(800);
    assert.equal(net.room()?.activeGame, game);
    assert.equal(net.cloud.log.filter((message) => message.state).at(-1)?.state?.screen, 'playing', 'ninguém volta para a configuração');
    assert.ok($('mobile-standalone-game-view'), 'quem abriu a sala está jogando');
  });
}

test('quem recarrega recebe a partida de agora, mesmo que outro celular tenha mexido nela por último', { timeout: 120000 }, async () => {
  const net = cloud();
  const started = await playing('adedanha');
  net.retain(multi({ activeGame: 'adedanha', screen: 'rules', lastUpdated: started.lastUpdated - 5000 }));
  const host = await owner(started);
  await pause(300);
  const later = { ...started, roundNumber: 2, lastUpdated: Date.now() + 10 };
  net.sendState(later);
  await until(() => host.value.room.roundNumber === 2, 'acompanhar');
  net.cloud.log.length = 0;
  net.send({ type: 'REQUEST_SYNC', clientId: 'beto' });
  await until(() => net.cloud.log.some((message) => message.state?.roundNumber === 2 && message.state.screen === 'playing'), 'responder a quem chega');
});

test('a partida mexida por outro celular fica retida sem ninguém pedir', { timeout: 120000 }, async () => {
  const net = cloud();
  const started = await playing('adedanha');
  const host = await owner(started);
  await pause(300);
  net.sendState({ ...started, roundNumber: 2, lastUpdated: Date.now() + 10 });
  await until(() => host.value.room.roundNumber === 2, 'acompanhar');
  await until(() => net.room()?.roundNumber === 2, 'reter', 5000);
});

test('celular recarregado com quem abriu a sala fora do ar: a mensagem retida velha não desfaz a partida guardada nele', { timeout: 120000 }, async () => {
  const net = cloud();
  const started = await playing('adedanha');
  net.retain(multi({ activeGame: 'adedanha', screen: 'rules', lastUpdated: started.lastUpdated - 5000 }));
  resetDevice(`/?join=${CODE}`);
  localStorage.setItem(`rb_room_state_${CODE}`, JSON.stringify(started));
  const hook = await mountHook(() => useGameRoom(CODE, 'beto', false, false, { phoneRoute: true }));
  cleanup.push(hook.unmount);
  await pause(500);
  assert.equal(hook.current.value.room.screen, 'playing');
  // O que chega ao vivo sempre vale, inclusive a volta para o lobby.
  net.sendState(multi({ lastUpdated: Date.now() }));
  await until(() => hook.current.value.room.screen === 'lobby', 'acompanhar a sala');
});

test('quem abriu a sala recarrega no meio: volta para o próprio controle, com os pontos, sem passar pelo lobby', { timeout: 120000 }, async () => {
  const net = cloud();
  const started = await playing('limite', { players: people() });
  const scored = { ...started, roundNumber: 2, players: started.players.map((p) => ({ ...p, score: p.id === 'dono' ? 7 : 3 })), lastUpdated: Date.now() - 1000 };
  net.retain(scored);
  await openApp(scored);
  await until(() => $('mobile-standalone-game-view'), 'voltar para o controle');
  await pause(600);
  assert.equal(net.room()?.players.find((p) => p.id === 'dono')?.score, 7);
  assert.equal(net.room()?.roundNumber, 2);
  assert.ok(net.cloud.log.every((message) => !message.state || message.state.screen === 'playing'), 'os outros nunca saem da partida');
});

test('os outros jogam enquanto quem abriu a sala está fora: ao voltar, é ele que se atualiza', { timeout: 120000 }, async () => {
  const net = cloud();
  const before = { ...(await playing('limite')), lastUpdated: Date.now() - 4000 };
  const after = { ...before, roundNumber: 2, lastUpdated: Date.now() - 2000 };
  // Um celular que acompanhou tudo.
  resetDevice(`/?join=${CODE}`);
  const phone = new CloudPartyTransport({ roomCode: CODE, clientId: 'ana', isHost: false });
  cleanup.push(() => phone.destroy());
  const seen: number[] = [];
  Object.assign(phone, { onStateUpdate: (state: GameRoom) => seen.push(state.roundNumber) });
  await pause(200);
  phone.publishStateUpdate(after);
  const host = await owner(before, true);
  await until(() => host.value.room.roundNumber === 2, 'receber a sala mais nova');
  await until(() => net.room()?.roundNumber === 2, 'guardar a mais nova', 5000);
  assert.ok(!seen.includes(1), 'ninguém volta no tempo');
});

test('sem rede, o cronômetro que anda só no aparelho de quem abriu a sala não a torna mais nova', { timeout: 120000 }, async () => {
  const net = cloud();
  const started = await playing('limite');
  const host = await owner({ ...started, limite: { ...started.limite!, timerActive: true, callTimerRemaining: 30 } });
  const tick = () => run(() => host.value.broadcastState((room) => ({ ...room, limite: { ...room.limite!, callTimerRemaining: room.limite!.callTimerRemaining - 1 } })));
  await pause(300);
  net.drop();
  const before = host.value.room.lastUpdated;
  await tick();
  assert.equal(host.value.room.limite!.callTimerRemaining, 29);
  assert.equal(host.value.room.lastUpdated, before);
});

test('trocar entre o controle e a tela da TV não derruba a conexão de quem abriu a sala', { timeout: 120000 }, async () => {
  const net = cloud();
  await openApp({ ...(await playing('limite')), lastUpdated: Date.now() - 1000 });
  await until(() => $('mobile-standalone-game-view'), 'voltar para o controle');
  await pause(400);
  const before = net.connections();
  await run(() => { [...document.querySelectorAll('button')].find((item) => /Ver Tela da TV/.test(item.textContent ?? ''))!.click(); });
  await pause(400);
  assert.equal($('mobile-standalone-game-view'), null);
  assert.equal(net.connections(), before);
});

test('na-sua-faixa: a partida começada pelo celular do líder vale para quem abriu a sala', { timeout: 120000 }, async () => {
  const net = cloud();
  const lobby = multi({ lastUpdated: Date.now() - 1000 });
  const host = await owner(lobby, true);
  await pause(300);
  net.sendState({ ...(await playing('na-sua-faixa')), lastUpdated: Date.now() + 10 });
  await until(() => host.value.room.screen === 'playing', 'começar');
  await pause(300);
  assert.equal(host.value.room.activeGame, 'na-sua-faixa');
});

test('quem fala pela sala: só celulares é quem a abriu, em qualquer tela; com TV e numa tela só, nada muda', () => {
  resetDevice();
  const room = multi({ activeGame: 'adedanha', screen: 'playing' });
  const device = (hostView: boolean) => ({ clientId: 'dono', hostView, phoneRoute: false });
  for (const hostView of [true, false]) {
    assert.equal(actsAsRoomHost(room, device(hostView)), false, 'ver a tela da TV em outro celular não cria um segundo dono');
    for (const connectionMode of ['host', 'local'] as const) assert.equal(actsAsRoomHost({ ...room, connectionMode }, device(hostView)), hostView);
  }
  rememberOwnRoom(CODE);
  for (const hostView of [true, false]) {
    assert.equal(actsAsRoomHost(room, device(hostView)), true);
    for (const connectionMode of ['host', 'local'] as const) assert.equal(actsAsRoomHost({ ...room, connectionMode }, device(hostView)), hostView);
  }
  assert.equal(returnsToOwnBoard(room, device(true)), true);
  assert.equal(returnsToOwnBoard({ ...room, connectionMode: 'host' }, device(true)), false);
  const now = Date.now();
  assert.equal(shouldAutoResume({ ...room, lastUpdated: now + 3000 }, now), true, 'relógio de outro celular adiantado');
  assert.equal(shouldAutoResume({ ...room, connectionMode: 'host', lastUpdated: now + 3000 }, now), false);
});
