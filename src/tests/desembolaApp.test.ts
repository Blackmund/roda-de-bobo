import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { CODE, mount, network, openWire, pause, player, resetDevice, roomWith, run, until } from './domHarness';
import type { GameRoom } from '../types/game';
import App from '../App';
import { startDesembolaMatch } from '../utils/desembolaRoom';

/** O aplicativo inteiro, num aparelho só; os outros da sala falam pelo canal. */
const cleanup: (() => unknown)[] = [];
afterEach(async () => { for (const end of cleanup.splice(0).reverse()) await end(); });

const players = [player('ana', { isVip: true }), player('dono')];
const gameOver = (over: Partial<GameRoom> = {}) => roomWith({ activeGame: 'desembola', screen: 'game-over', connectionMode: 'multi', players, ...over });
const $ = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const tap = (element: Element | null | undefined) => run(() => { (element as HTMLElement).click(); });
const button = (text: string) => [...document.querySelectorAll('button')].find((item) => item.textContent?.includes(text));

async function open(clientId: string, path: string, saved?: GameRoom | (() => Promise<GameRoom>), dictionary = true) {
  resetDevice(path);
  network.dictionary = dictionary;
  localStorage.setItem('PARTY_DEVICE_CLIENT_ID', clientId);
  if (clientId === 'dono') localStorage.setItem('rb_active_host_room_code', CODE);
  if (saved) localStorage.setItem(`rb_room_state_${CODE}`, JSON.stringify(typeof saved === 'function' ? await saved() : saved));
  const wire = openWire();
  cleanup.push(wire.close);
  const app = await mount(createElement(App));
  cleanup.push(app.unmount);
  return { wire, last: () => wire.states().at(-1) };
}
/** Quem conduz responde a quem chega: reenvia a sala até o celular mostrar o fim de partida. */
async function showGameOver(phone: Awaited<ReturnType<typeof open>>, room: GameRoom) {
  const resend = setInterval(() => phone.wire.sendState(room), 300);
  try {
    phone.wire.sendState(room);
    await until(() => button('Jogar de novo'), 'mostrar o fim de partida', 20000);
  } finally {
    clearInterval(resend);
  }
}
const ask = (id: string) => ({ type: 'PLAYER_ACTION', clientId: 'ana', playerId: 'ana', actionType: 'DESEMBOLA_START', payload: { id } });

test('o dicionário que não chega mostra o aviso, e "Tentar de novo" começa a partida', { timeout: 120000 }, async () => {
  const owner = await open('dono', '/', gameOver(), false);
  await until(() => owner.last()?.screen === 'game-over', 'retomar o fim de partida');
  owner.wire.send(ask('p1'));
  await until(() => $('des-tentar'), 'avisar que o dicionário não chegou');
  assert.match($('des-carga')!.textContent!, /O dicionário não chegou/);
  assert.notEqual(owner.last()?.screen, 'playing');
  network.dictionary = true;
  await tap($('des-tentar'));
  await until(() => owner.last()?.screen === 'playing', 'começar', 20000);
  await until(() => !$('des-carga') && $('controller-desembola'), 'abrir o próprio tabuleiro de quem conduz', 20000);
});

test('só celulares: o pedido de quem lidera começa uma partida só, mesmo repetido', { timeout: 120000 }, async () => {
  const owner = await open('dono', '/', gameOver());
  await until(() => owner.last()?.screen === 'game-over', 'retomar o fim de partida');
  for (let i = 0; i < 3; i++) owner.wire.send(ask('p2'));
  await until(() => owner.last()?.screen === 'playing', 'começar', 20000);
  const { id } = owner.last()!.desembola!;
  owner.wire.send(ask('p2'));
  owner.wire.send(ask('p3'));
  await pause(500);
  assert.equal(owner.last()!.desembola!.id, id);
  // Quem lidera já saiu do jogo: um pedido antigo que chega atrasado não abre outra partida.
  owner.wire.sendState({ ...owner.last()!, screen: 'lobby', activeGame: null, leftDesembola: id, lastUpdated: Date.now() + 5 });
  await until(() => owner.last()?.screen === 'lobby', 'voltar ao lobby');
  owner.wire.send(ask('p2'));
  await pause(600);
  assert.equal(owner.last()?.screen, 'lobby');
});

test('só celulares: o pedido também vale do lobby, depois de outro jogo', { timeout: 120000 }, async () => {
  const owner = await open('dono', '/', gameOver({ activeGame: null, screen: 'lobby' }));
  await pause(300);
  owner.wire.send(ask('p4'));
  await until(() => owner.last()?.screen === 'playing' && owner.last()?.activeGame === 'desembola', 'começar', 20000);
});

test('só celulares: quem lidera sem conduzir repete o mesmo pedido até a partida começar, e não vai para a configuração', { timeout: 120000 }, async () => {
  const phone = await open('ana', `/?join=${CODE}`);
  const room = { ...gameOver(), lastUpdated: Date.now() };
  await showGameOver(phone, room);
  await tap(button('Jogar de novo'));
  const asked = () => phone.wire.log.filter((message) => message.actionType === 'DESEMBOLA_START');
  await until(() => asked().length >= 2, 'repetir o pedido');
  assert.equal(new Set(asked().map((message) => message.payload!.id)).size, 1);
  assert.ok($('des-carga'));
  assert.ok(phone.wire.states().every((state) => state.screen !== 'game-setup'));
  phone.wire.sendState({ ...room, screen: 'playing', lastUpdated: Date.now() + 5 });
  await until(() => !$('des-carga'), 'sair da espera');
  const total = asked().length;
  await pause(1300);
  assert.equal(asked().length, total);
});

test('com TV: "Jogar de novo" no celular continua abrindo a configuração na TV', { timeout: 120000 }, async () => {
  const phone = await open('ana', `/?join=${CODE}`);
  await showGameOver(phone, { ...gameOver({ connectionMode: 'host' }), lastUpdated: Date.now() });
  await tap(button('Jogar de novo'));
  await until(() => phone.last()?.screen === 'game-setup', 'abrir a configuração');
  assert.ok(!phone.wire.log.some((message) => message.actionType === 'DESEMBOLA_START'));
});

test('só celulares: quem conduz recarrega, volta ao próprio aparelho e comanda a rodada mesmo esperando a próxima', { timeout: 120000 }, async () => {
  const owner = await open('dono', '/', async () => {
    let room = roomWith({ activeGame: 'desembola', connectionMode: 'multi' });
    await startDesembolaMatch(room, room.customConfig, (updater) => { room = updater(room); });
    return { ...room, players: [...room.players, player('dono', { waitingNextRound: true })], lastUpdated: Date.now() };
  });
  await until(() => $('des-espera'), 'voltar para a espera no próprio aparelho', 20000);
  assert.equal($('screen-desembola'), null);
  await run(() => button('Encerrar rodada')!.click());
  await run(() => [...document.querySelectorAll('button')].filter((item) => item.textContent?.includes('Encerrar rodada')).at(-1)!.click());
  await until(() => owner.last()?.desembola?.phase === 'reveal', 'encerrar a rodada');
});
