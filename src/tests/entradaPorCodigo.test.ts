import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { CODE, mount, mountHook, openWire, pause, player, resetDevice, roomWith, run, until } from './domHarness';
import type { ConnectionMode, GameRoom } from '../types/game';
import App from '../App';
import { createDefaultRoom, useGameRoom } from '../utils/roomManager';
import { startDesembolaMatch } from '../utils/desembolaRoom';
import { claimOrRegisterPlayerInRoom } from '../utils/partyNetworkEngine';
import { seatNotice } from '../utils/seatNotice';
import { SeatNoticeBar } from '../components/SeatNoticeBar';

/** Zeca abre a raiz do site e digita o código da sala que outro aparelho criou. */
const cleanup: (() => unknown)[] = [];
afterEach(async () => { for (const end of cleanup.splice(0).reverse()) await end(); });
const $ = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const shows = (text: RegExp) => text.test(document.body.textContent ?? '');
const OWN = 'MINHA2';
const joinButton = () => [...document.querySelectorAll('button')].find((item) => /entrar na sala/i.test(`${item.textContent} ${item.title} ${item.getAttribute('aria-label')}`));

async function type(id: string, value: string) {
  const input = $(id) as HTMLInputElement;
  await run(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const submit = (id: string) => run(() => { $(id)!.click(); });

async function match(room: GameRoom) {
  let now = room;
  await startDesembolaMatch(room, room.customConfig, (updater) => { now = updater(now); });
  return now;
}
const at = {
  lobby: async (mode: ConnectionMode) => roomWith({ connectionMode: mode }),
  configuração: async (mode: ConnectionMode) => roomWith({ connectionMode: mode, activeGame: 'desembola', screen: 'game-setup' }),
  partida: async (mode: ConnectionMode) => match(roomWith({ connectionMode: mode, activeGame: 'desembola' })),
};

/** Quem abriu a sala, do outro lado do canal: responde a quem pede a sala e põe na lista quem pede para entrar. */
function fakeOwner(first: GameRoom) {
  const wire = openWire();
  cleanup.push(wire.close);
  const owner = {
    wire, room: { ...first, lastUpdated: Date.now() } as GameRoom, joins: 0, answers: true,
    /** Página de antes da confirmação de lugar: põe a pessoa na lista e republica a cada pedido, sem confirmar. */
    oldVersion: false,
    asked: () => wire.log.filter((message) => message.type === 'PLAYER_JOIN_REQUEST').length,
  };
  let seen = 0;
  const timer = setInterval(() => {
    for (const message of wire.log.slice(seen)) {
      if (!owner.answers) continue;
      if (message.type === 'REQUEST_SYNC') wire.sendState(owner.room);
      if (message.type === 'PLAYER_JOIN_REQUEST') {
        owner.joins++;
        const request = message as unknown as { clientId: string; playerName: string };
        owner.room = { ...claimOrRegisterPlayerInRoom(owner.room, { ...request, role: 'player', roomCode: CODE }).nextRoom, lastUpdated: Math.max(Date.now(), owner.room.lastUpdated + 1) };
        wire.sendState(owner.room);
        if (!owner.oldVersion) wire.send({ type: 'PLAYER_ACTION', clientId: 'dono', playerId: request.clientId, actionType: 'SEAT_OK', payload: { clientId: request.clientId } });
      }
    }
    seen = wire.log.length;
  }, 15);
  cleanup.push(() => clearInterval(timer));
  return owner;
}

async function openRoot(saved: Record<string, GameRoom> = {}) {
  resetDevice('/');
  localStorage.setItem('PARTY_DEVICE_CLIENT_ID', 'zeca');
  localStorage.setItem('rb_active_host_room_code', OWN);
  const own = { ...createDefaultRoom(OWN, 'zeca'), screen: 'lobby' as const, connectionMode: 'host' as const, players: [player('visita', { isVip: true }), player('outra')] };
  for (const [code, room] of Object.entries({ [OWN]: own, ...saved })) localStorage.setItem(`rb_room_state_${code}`, JSON.stringify(room));
  const app = await mount(createElement(App));
  cleanup.push(app.unmount);
  await until(joinButton, 'abrir a raiz');
}
async function enter(times = 1) {
  await run(() => { joinButton()!.click(); });
  await until(() => $('join-room-code-input'), 'abrir a entrada');
  await type('join-room-code-input', CODE);
  await type('join-room-name-input', 'Zeca');
  for (let i = 0; i < times; i++) $('join-room-submit-btn')?.click();
  await pause(150);
}
/** O que o celular do Zeca publicou sobre a sala: nunca pode ser a sala dele com o código dos outros. */
const published = (owner: ReturnType<typeof fakeOwner>) => owner.wire.states();

for (const mode of ['host', 'multi'] as const) {
  for (const [place, make] of Object.entries(at)) {
    test(`código digitado pela raiz, ${mode === 'host' ? 'com TV' : 'só celulares'}, ${place}: entra de primeira e não mexe na sala`, { timeout: 120000 }, async () => {
      const owner = fakeOwner(await make(mode));
      await openRoot();
      await enter();
      await until(() => owner.room.players.some((p) => p.id === 'zeca'), 'chegar a quem abriu a sala');
      await until(() => place === 'partida' ? $('controller-desembola') || $('des-espera') : shows(/Assento Confirmado/), 'acompanhar a sala');
      await pause(400);
      assert.equal($('screen-mobile-join'), null, 'não volta para a tela de entrada');
      assert.ok(published(owner).every((state) => state.hostId === 'dono' && state.players.some((p) => p.id === 'ana')), 'não publica a própria sala por cima');
      if (place !== 'lobby') assert.equal(published(owner).length, 0);
      assert.equal(new URLSearchParams(location.search).get('join'), CODE, 'recarregar volta para a mesma sala');
    });
  }
}

test('quem já entrou antes nesta sala, e em outra, acompanha a partida de agora e não a guardada', { timeout: 120000 }, async () => {
  const old = roomWith({ hostId: 'zeca', activeGame: 'desembola', screen: 'game-setup', players: [player('zeca')], lastUpdated: Date.now() + 5000 });
  const owner = fakeOwner(await at.partida('host'));
  await openRoot({ [CODE]: old, OUTRA3: { ...old, roomId: 'OUTRA3' } });
  await enter();
  await until(() => $('controller-desembola') || $('des-espera'), 'acompanhar a partida');
  assert.equal(published(owner).length, 0);
  assert.ok(owner.room.players.some((p) => p.id === 'zeca' && p.waitingNextRound));
});

test('tocar várias vezes em Entrar deixa um lugar só e nunca publica a sala do celular', { timeout: 120000 }, async () => {
  const owner = fakeOwner(await at.partida('host'));
  await openRoot();
  await enter(5);
  await until(() => $('controller-desembola') || $('des-espera'), 'acompanhar a partida');
  assert.equal(owner.room.players.filter((p) => p.name === 'Zeca').length, 1);
  assert.equal(published(owner).length, 0);
});

test('sem resposta de quem abriu a sala, o celular não diz que o lugar está confirmado, para de pedir depois do aviso e entra ao tentar de novo', { timeout: 120000 }, async () => {
  const owner = fakeOwner(await at.lobby('host'));
  owner.answers = false;
  await openRoot();
  await enter();
  await until(() => $('join-waiting'), 'mostrar que está entrando');
  owner.wire.sendState(owner.room);
  await pause(2500);
  assert.ok(!shows(/Assento Confirmado|dentro da sala/));
  await until(() => $('join-retry'), 'avisar que ninguém respondeu', 15000);
  // Depois do aviso o celular para de pedir: só volta a pedir com "Tentar de novo".
  const sent = owner.asked();
  await pause(4000);
  assert.equal(owner.asked(), sent, 'não repete o pedido depois do aviso');
  owner.answers = true;
  await submit('join-retry');
  await until(() => shows(/Assento Confirmado/), 'confirmar', 10000);
});

test('a primeira resposta de uma TV atrasada retoma a entrada sem criar outro lugar', { timeout: 30000 }, async () => {
  const owner = fakeOwner(await at.lobby('host'));
  owner.answers = false;
  await openRoot();
  await enter();
  await until(() => $('join-retry'), 'avisar após as tentativas iniciais', 15000);
  assert.ok(!shows(/Assento Confirmado/));
  owner.answers = true;
  owner.wire.sendState(owner.room);
  await until(() => shows(/Assento Confirmado/), 'confirmar sem novo toque', 7000);
  assert.equal(owner.room.players.filter((p) => p.deviceClientId === 'zeca' || p.id === 'zeca').length, 1);
});

for (const mode of ['host', 'multi'] as const) {
  test(`${mode === 'host' ? 'TV' : 'quem abriu a sala'} com a versão anterior do site: o celular entra pela lista, para de pedir e avisa`, { timeout: 120000 }, async () => {
    const owner = fakeOwner(await at.partida(mode));
    owner.oldVersion = true;
    await openRoot();
    await enter();
    await until(() => shows(/Assento Confirmado/) || $('controller-desembola') || $('des-espera'), 'entrar', 10000);
    assert.ok(!$('join-waiting'));
    await pause(9000);
    assert.equal(owner.asked(), 1, 'um pedido só');
    assert.equal(seatNotice().oldHost, true);
    assert.equal(seatNotice().phonesOnly, mode === 'multi');
    assert.equal(seatNotice().pending, false);
  });
}

test('TV com a versão anterior que perde o lugar recém-criado: o celular pede de novo e fica na lista', { timeout: 120000 }, async () => {
  const owner = fakeOwner(await at.lobby('host'));
  owner.oldVersion = true;
  await openRoot();
  await enter();
  await until(() => owner.joins === 1 && shows(/Assento Confirmado/), 'entrar', 10000);
  // A versão antiga às vezes publica uma sala montada antes da entrada: a pessoa some da lista.
  const before = owner.room;
  owner.room = { ...before, players: before.players.filter((p) => p.id !== 'zeca' && p.deviceClientId !== 'zeca'), lastUpdated: before.lastUpdated + 1 };
  owner.wire.sendState(owner.room);
  await until(() => owner.joins === 2, 'pedir o lugar de novo', 10000);
  await until(() => shows(/Assento Confirmado/), 'voltar à lista', 10000);
  await pause(9000);
  assert.equal(owner.asked(), 2);
});

test('com a versão atual, a confirmação chega e não há aviso de versão anterior', { timeout: 120000 }, async () => {
  const owner = fakeOwner(await at.lobby('host'));
  await openRoot();
  await enter();
  await until(() => shows(/Assento Confirmado/), 'confirmar', 10000);
  await pause(5000);
  assert.equal(owner.asked(), 1);
  assert.equal(seatNotice().oldHost, false);
});

test('sem internet ao tocar em Entrar, a faixa diz que ainda não entrou', { timeout: 120000 }, async () => {
  fakeOwner(await at.lobby('host')).answers = false;
  await openRoot();
  const online = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(navigator), 'onLine');
  Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
  cleanup.push(() => { Reflect.deleteProperty(navigator, 'onLine'); if (online) Object.defineProperty(Object.getPrototypeOf(navigator), 'onLine', online); });
  const bar = await mount(createElement(SeatNoticeBar), false);
  cleanup.push(bar.unmount);
  await enter();
  await until(() => $('seat-notice-offline'), 'avisar que ainda não entrou');
  assert.match($('seat-notice-offline')!.textContent!, /ainda não entrou/);
});

test('pelo link, o lugar também só aparece confirmado depois da resposta', { timeout: 120000 }, async () => {
  const owner = fakeOwner(await at.configuração('host'));
  owner.answers = false;
  resetDevice(`/?join=${CODE}`);
  localStorage.setItem('PARTY_DEVICE_CLIENT_ID', 'zeca');
  const app = await mount(createElement(App));
  cleanup.push(app.unmount);
  owner.wire.sendState(owner.room);
  await until(() => $('mobile-join-name-input'), 'abrir a entrada');
  await type('mobile-join-name-input', 'Zeca');
  await submit('mobile-join-submit-btn');
  await pause(600);
  assert.ok(!shows(/Assento Confirmado|dentro da sala/));
  owner.answers = true;
  await until(() => shows(/Assento Confirmado/), 'confirmar', 10000);
});

// ---------------- Do lado de quem conduz ----------------
async function tv(room: GameRoom) {
  resetDevice();
  localStorage.setItem('rb_active_host_room_code', CODE);
  localStorage.setItem(`rb_room_state_${CODE}`, JSON.stringify({ ...room, lastUpdated: Date.now() - 50 }));
  const wire = openWire();
  cleanup.push(wire.close);
  const hook = await mountHook(() => useGameRoom(CODE, 'dono', true, false, { phoneRoute: false }));
  cleanup.push(hook.unmount);
  return { wire, room: () => hook.current.value.room };
}

test('TV: um estado velho da configuração ou do lobby não derruba a partida', async () => {
  const setup = await at.configuração('host');
  const host = await tv(await match(setup));
  await until(() => host.room().screen === 'playing', 'retomar');
  const { id } = host.room().desembola!;
  for (const stale of [setup, roomWith(), { ...setup, hostId: 'zeca', players: [player('zeca')] }]) {
    host.wire.sendState({ ...stale, lastUpdated: host.room().lastUpdated + 1000 });
    await pause(400);
    assert.equal(host.room().screen, 'playing');
    assert.equal(host.room().desembola?.id, id);
  }
});

test('TV: quem pede para entrar no meio da partida recebe a confirmação, e a rodada continua', async () => {
  const host = await tv(await at.partida('host'));
  await until(() => host.room().screen === 'playing', 'retomar');
  host.wire.send({ type: 'PLAYER_JOIN_REQUEST', clientId: 'zeca', playerName: 'Zeca', role: 'player' });
  await until(() => host.wire.log.some((m) => m.actionType === 'SEAT_OK' && m.payload?.clientId === 'zeca'), 'confirmar o lugar');
  assert.ok(host.room().players.some((p) => p.id === 'zeca' && p.waitingNextRound));
  assert.equal(host.room().screen, 'playing');
});

for (const mode of ['host', 'multi'] as const) {
  test(`${mode === 'host' ? 'TV' : 'só celulares'}: o lugar novo não some quando outro celular, sem saber dele, mexe na sala no mesmo instante`, async () => {
    const before = roomWith({ connectionMode: mode, screen: 'lobby' });
    const host = await tv(before);
    await pause(100);
    host.wire.send({ type: 'PLAYER_JOIN_REQUEST', clientId: 'zeca', playerName: 'Zeca', role: 'player' });
    await until(() => host.room().players.some((p) => p.id === 'zeca'), 'entrar');
    host.wire.sendState({ ...before, theme: 'Cinema', lastUpdated: host.room().lastUpdated + 5 });
    await until(() => host.room().theme === 'Cinema', 'aceitar a mudança');
    assert.ok(host.room().players.some((p) => p.id === 'zeca'));
    await until(() => host.wire.states().at(-1)?.theme === 'Cinema' && host.wire.states().at(-1)!.players.some((p) => p.id === 'zeca'), 'contar a todos');
  });
}

test('receber uma sala com o próprio id como anfitrião não torna ninguém dono dela', async () => {
  resetDevice();
  localStorage.setItem('rb_active_host_room_code', OWN);
  const room = await at.partida('multi');
  const wire = openWire();
  cleanup.push(wire.close);
  const hook = await mountHook(() => useGameRoom(CODE, 'zeca', false, false, { phoneRoute: false }));
  cleanup.push(hook.unmount);
  wire.sendState({ ...room, hostId: 'zeca', lastUpdated: Date.now() });
  await until(() => hook.current.value.room.screen === 'playing', 'acompanhar');
  assert.equal(hook.current.value.desembolaHost, false);
});
