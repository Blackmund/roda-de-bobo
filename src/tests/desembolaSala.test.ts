import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CODE, mountHook, openWire, pause, player, resetDevice, roomWith, run, until } from './domHarness';
import type { GameRoom } from '../types/game';
import { useGameRoom } from '../utils/roomManager';
import { startDesembolaMatch } from '../utils/desembolaRoom';
import { readDesembolaPrivate } from '../utils/desembolaSession';
import { acceptFromOutside } from '../utils/desembolaGuard';
import { bindDesembolaDevice, desembolaHostKey } from '../utils/desembolaStore';

const cleanup: (() => unknown)[] = [];
afterEach(async () => { for (const end of cleanup.splice(0).reverse()) await end(); });

/** Aparelho que abriu a sala, com a sala salva nele. Com `match`, a partida já está em andamento quando ele liga. */
async function device({ saved, clientId = 'dono', hostView = true, match = false, keepOwn = true }: {
  saved?: GameRoom; clientId?: string; hostView?: boolean; match?: boolean; keepOwn?: boolean;
}) {
  resetDevice();
  let room = saved ?? roomWith({ activeGame: 'desembola' });
  if (match) await startDesembolaMatch(room, room.customConfig, (updater) => { room = { ...updater(room), lastUpdated: Date.now() - 50 }; });
  if (keepOwn) localStorage.setItem('rb_active_host_room_code', CODE);
  localStorage.setItem(`rb_room_state_${CODE}`, JSON.stringify(room));
  const wire = openWire();
  cleanup.push(wire.close);
  const starts: unknown[] = [];
  const view = { host: hostView };
  const hook = await mountHook(() => useGameRoom(CODE, clientId, view.host, false, { phoneRoute: !hostView, onStart: (request) => starts.push(request) }));
  cleanup.push(hook.unmount);
  return { wire, starts, saved: room, get: () => hook.current.value, room: () => hook.current.value.room };
}
const later = (room: GameRoom, over: Partial<GameRoom>): GameRoom => ({ ...room, ...over, lastUpdated: Math.max(Date.now(), room.lastUpdated + 1) });

test('TV recarregada: o primeiro estado que sai é a partida salva, e a mesma rodada continua', async () => {
  const tv = await device({ match: true });
  await until(() => tv.room().screen === 'playing', 'retomar a partida');
  await until(() => tv.wire.states().length, 'anunciar a sala');
  assert.ok(tv.wire.states().every((state) => state.screen === 'playing' && state.desembola?.id === tv.saved.desembola!.id));
  assert.ok(readDesembolaPrivate(tv.room()));
  assert.equal(tv.get().desembolaHost, true);
});

test('estado forjado não muda rodada, placar nem chave da TV, e os celulares recebem a sala verdadeira por cima', async () => {
  const tv = await device({ match: true });
  await until(() => tv.room().screen === 'playing', 'retomar a partida');
  const { desembola, players } = tv.room();
  const forgeries: Partial<GameRoom>[] = [
    { desembola: { ...desembola!, revision: desembola!.revision + 1000, phase: 'reveal', totals: { beto: { stars: 9, points: 99 } } }, players: players.map((p) => ({ ...p, score: 99 })) },
    { desembola: { ...desembola!, revision: desembola!.revision + 2000, transportKey: 'A'.repeat(43) + '=' } },
    { screen: 'game-over', hostId: 'intruso' },
    { desembola: { ...desembola!, id: 'outra' } },
    { screen: 'lobby', activeGame: null, players: [] },
  ];
  for (const forged of forgeries) {
    const before = tv.wire.states().length;
    const sent = later(tv.room(), forged);
    tv.wire.sendState(sent);
    await until(() => tv.wire.states().length > before, 'publicar a sala verdadeira');
    const healed = tv.wire.states().at(-1)!;
    assert.equal(healed.screen, 'playing');
    assert.equal(healed.desembola?.id, desembola!.id);
    assert.equal(healed.desembola?.phase, 'playing');
    assert.equal(healed.desembola?.transportKey, desembola!.transportKey);
    assert.equal(healed.hostId, 'dono');
    assert.deepEqual(healed.players.map((p) => p.score), [0, 0]);
    assert.ok(healed.lastUpdated > sent.lastUpdated, 'mais nova que a forjada');
    if (sent.desembola?.id === desembola!.id) assert.ok(healed.desembola!.revision > sent.desembola.revision, 'revisão maior que a forjada');
  }
  tv.wire.sendState({ ...tv.room(), lastUpdated: Date.now() + 1e12, screen: 'lobby', activeGame: null });
  await pause(300);
  assert.equal(tv.room().screen, 'playing');
  assert.ok(tv.room().lastUpdated < Date.now() + 60000, 'uma data absurda não contamina o relógio da sala');
});

test('quem pede a sala durante um ataque recebe a partida da TV, nunca o estado forjado', async () => {
  const tv = await device({ match: true });
  await until(() => tv.room().screen === 'playing', 'retomar a partida');
  tv.wire.sendState(later(tv.room(), { screen: 'game-over' }));
  tv.wire.send({ type: 'REQUEST_SYNC', clientId: 'ana' });
  await pause(400);
  assert.ok(tv.wire.states().length);
  assert.ok(tv.wire.states().every((state) => state.screen === 'playing'));
});

test('quem lidera pelo celular ainda sai do jogo ou troca de jogo, sem levar a rodada nem o histórico junto', async () => {
  const tv = await device({ match: true });
  await until(() => tv.room().screen === 'playing', 'retomar a partida');
  assert.ok(localStorage.getItem(desembolaHostKey(CODE)));
  tv.wire.sendState(later(tv.room(), { screen: 'lobby', activeGame: null, leftDesembola: tv.room().desembola!.id, sessionStats: { ...tv.room().sessionStats, totalMatches: 50 } }));
  await until(() => tv.room().screen === 'lobby', 'voltar ao lobby');
  assert.equal(tv.room().desembola, undefined);
  assert.equal(tv.room().sessionStats.totalMatches, 0);
  assert.equal(localStorage.getItem(desembolaHostKey(CODE)), null, 'a rodada guardada é apagada');
});

test('só celulares: quem abriu a sala assume e larga o papel de anfitrião sem reconectar, e recebe o pedido mesmo no lobby', async () => {
  const saved = roomWith({ connectionMode: 'multi', players: [player('ana', { isVip: true }), player('dono')] });
  const owner = await device({ saved, hostView: false });
  assert.equal(owner.get().desembolaHost, false);
  owner.wire.send({ type: 'PLAYER_ACTION', clientId: 'ana', playerId: 'ana', actionType: 'DESEMBOLA_START', payload: { id: 'p1' } });
  await until(() => owner.starts.length, 'receber o pedido sem ser anfitrião');
  // Outro celular escolhe o Desembola: a partir daí este aparelho responde pela sala.
  owner.wire.sendState(later(owner.room(), { activeGame: 'desembola', screen: 'game-setup' }));
  await until(() => owner.get().desembolaHost, 'assumir');
  const asked = owner.wire.states().length;
  owner.wire.send({ type: 'REQUEST_SYNC', clientId: 'ana' });
  await until(() => owner.wire.states().length > asked, 'responder como anfitrião');
  await run(() => startDesembolaMatch(owner.room(), owner.room().customConfig, owner.get().broadcastState));
  await until(() => owner.room().screen === 'playing', 'começar');
  // Fim de partida e saída pedida por um líder que não conduz.
  await run(() => owner.get().broadcastState((room) => ({ ...room, screen: 'game-over' })));
  owner.wire.sendState(later(owner.room(), { activeGame: null, screen: 'lobby', leftDesembola: owner.room().desembola?.id }));
  await until(() => owner.room().screen === 'lobby' && !owner.get().desembolaHost, 'largar o papel');
  assert.equal(owner.wire.states().at(-1)!.screen, 'lobby', 'a última sala publicada por quem conduzia é o lobby');
  await pause(50);
  const quiet = owner.wire.states().length;
  owner.wire.send({ type: 'REQUEST_SYNC', clientId: 'ana' });
  await pause(100);
  assert.equal(owner.wire.states().length, quiet, 'no lobby só com celulares ele não responde mais pela sala');
});

test('celular que manda sair do jogo diz de qual rodada saiu, que é o que a TV exige', async () => {
  const phone = await device({ clientId: 'ana', hostView: false, keepOwn: false, match: true });
  const match = later(phone.saved, {});
  phone.wire.sendState(match);
  await until(() => phone.room().lastUpdated === match.lastUpdated, 'acompanhar');
  await run(() => phone.get().broadcastState((room) => ({ ...room, screen: 'lobby', activeGame: null, desembola: undefined })));
  await until(() => phone.wire.states().length, 'publicar a saída');
  assert.equal(acceptFromOutside(match, phone.wire.states().at(-1)!)?.screen, 'lobby');
});

test('celular ignora o fim de partida antigo que chega depois de voltar ao lobby, e a troca de chave na mesma rodada', async () => {
  const phone = await device({ clientId: 'ana', hostView: false, keepOwn: false, match: true });
  const match = later(phone.saved, {});
  phone.wire.sendState(match);
  await until(() => phone.room().lastUpdated === match.lastUpdated, 'acompanhar');
  phone.wire.sendState(later(match, { desembola: { ...match.desembola!, revision: 5, transportKey: 'B'.repeat(43) + '=' } }));
  await pause(60);
  assert.equal(phone.room().desembola?.transportKey, match.desembola!.transportKey);
  const lobby = { ...match, screen: 'lobby' as const, activeGame: null, desembola: undefined, lastUpdated: match.lastUpdated + 500 };
  phone.wire.sendState(lobby);
  await until(() => phone.room().screen === 'lobby', 'ir ao lobby');
  phone.wire.sendState({ ...match, screen: 'game-over' });
  await pause(60);
  assert.equal(phone.room().screen, 'lobby');
});

test('"Ver Tela da TV" recarregado em outro aparelho só acompanha: não anuncia a partida nem esvazia a sala', async () => {
  const mirror = await device({ clientId: 'beto', hostView: true, keepOwn: false, match: true });
  await pause(200);
  assert.equal(mirror.room().screen, 'playing');
  assert.equal(mirror.get().desembolaHost, false);
  assert.equal(mirror.wire.states().length, 0);
});

test('quem conduz e joga no próprio celular não aparece offline; quem sumiu leva a hora em que sumiu', { timeout: 20000 }, async () => {
  const old = Date.now() - 60000;
  const saved = roomWith({
    activeGame: 'desembola', connectionMode: 'multi', players: [player('dono', { isVip: true, lastActive: old }), player('ana', { lastActive: old })],
  });
  const owner = await device({ saved, match: true });
  await until(() => owner.room().players[1].connected === false, 'marcar quem sumiu', 9000);
  assert.equal(owner.room().players[0].connected, true);
  assert.ok(owner.room().players[1].lastActive! > old);
});

test('a primeira chave de cada celular é a que vale, e tirar a pessoa da sala libera o lugar', async () => {
  const tv = await device({ saved: roomWith() });
  const hello = (publicKey: string) => tv.wire.send({ type: 'PLAYER_ACTION', clientId: 'ana', playerId: 'ana', actionType: 'DESEMBOLA_HELLO', payload: { publicKey } });
  const [mine, forged] = ['M', 'F'].map((letter) => letter.repeat(43) + '=');
  hello(mine);
  hello(forged);
  await pause(80);
  assert.equal(bindDesembolaDevice(CODE, 'ana', forged), mine);
  await run(() => tv.get().removePlayer('ana'));
  assert.equal(bindDesembolaDevice(CODE, 'ana', forged), forged);
});

test('pedido de entrada com o id público de um lugar não toma o lugar do celular que joga ali', async () => {
  const tv = await device({ saved: roomWith({ activeGame: 'desembola', players: [player('fix-ana', { deviceClientId: 'celular-da-ana' }), player('beto')] }), match: true });
  await until(() => tv.room().screen === 'playing', 'retomar a partida');
  tv.wire.send({ type: 'PLAYER_JOIN_REQUEST', clientId: 'fix-ana', playerName: 'Ana' });
  tv.wire.send({ type: 'PLAYER_JOIN_REQUEST', clientId: 'caio', playerName: 'Caio' });
  await until(() => tv.room().players.length === 3, 'quem chega ainda entra');
  assert.equal(tv.room().players[0].deviceClientId, 'celular-da-ana');
  assert.equal(tv.room().players[2].waitingNextRound, true);
});

test('duas abas da mesma TV: a segunda segue a sala gravada pela primeira, sem disputar', async () => {
  const tv = await device({ match: true });
  await until(() => tv.room().screen === 'playing', 'retomar a partida');
  const other = later(tv.room(), { roundNumber: 2 });
  localStorage.setItem(`rb_room_state_${CODE}`, JSON.stringify(other));
  const before = tv.wire.states().length;
  tv.wire.sendState(other);
  await until(() => tv.room().roundNumber === 2, 'seguir a outra aba');
  await pause(250);
  assert.ok(tv.wire.states().slice(before).every((state) => state.roundNumber === 2));
});
