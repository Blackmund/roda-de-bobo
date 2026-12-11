import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { createElement, type ReactElement } from 'react';
import type { GameRoom, Player } from '../types/game';
import { createDefaultRoom } from '../utils/roomManager';
import { forgetOwnRoomsInMemory } from '../utils/ownRooms';
import { CloudPartyTransport } from '../utils/cloudPartyTransport';

/** Um navegador de mentira para testar o aparelho inteiro: DOM, armazenamento e o canal por onde a sala circula. */
registerHooks({
  resolve: (specifier, context, next) => specifier === 'mqtt'
    ? { url: 'data:text/javascript,export default { connect: (...args) => globalThis.__mqttConnect(...args) }', format: 'module', shortCircuit: true }
    : next(specifier, context),
  load: (url, context, next) =>
    /\.(css|webp|png|svg)(\?.*)?$/.test(url) ? { format: 'module', source: 'export default ""', shortCircuit: true } : next(url, context),
});

const dom = new Window({ url: 'http://localhost/' });
const g = globalThis as unknown as Record<string, unknown>;
const own = new Set(['undefined', 'NaN', 'Infinity', 'globalThis', 'window', 'self', 'top', 'parent', 'fetch', 'setTimeout', 'clearTimeout',
  'setInterval', 'clearInterval', 'queueMicrotask', 'performance', 'console', 'process', 'Buffer', 'WebSocket', 'BroadcastChannel', 'crypto',
  'URL', 'URLSearchParams', 'TextEncoder', 'TextDecoder', 'Response', 'Request', 'Headers', 'AbortSignal', 'AbortController', 'Blob']);
for (const key of new Set([...Object.getOwnPropertyNames(dom), ...Object.getOwnPropertyNames(Object.getPrototypeOf(dom))])) {
  if (own.has(key) || key === 'constructor' || /^(Array|Object|Function|String|Number|Boolean|Symbol|Map|Set|WeakMap|WeakSet|Promise|Proxy|Reflect|JSON|Math|Date|RegExp|.*Error|.*Array|BigInt|Intl|Atomics|DataView|ArrayBuffer|SharedArrayBuffer|WebAssembly|eval|parse.*|is.*|encode.*|decode.*|escape|unescape)$/.test(key)) continue;
  const value = (dom as unknown as Record<string, unknown>)[key];
  Object.defineProperty(globalThis, key, { value: typeof value === 'function' && !/^[A-Z]/.test(key) ? value.bind(dom) : value, configurable: true, writable: true });
}
Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true });
g.scrollTo = () => {};
// A animação nativa do happy-dom rejeita ao ser cancelada; sem ela, a biblioteca anima por conta própria.
Reflect.deleteProperty(Element.prototype, 'animate');

// Sem servidor de mensagens: a sala circula pelo BroadcastChannel do próprio transporte.
const realConnect = (CloudPartyTransport.prototype as unknown as { connectMqtt: () => Promise<void> }).connectMqtt;
Object.defineProperty(CloudPartyTransport.prototype, 'connectMqtt', { value: async () => {}, configurable: true });

export const network = { dictionary: true };
g.fetch = async (url: unknown) => {
  if (!String(url).startsWith('/assets/desembola/') || !network.dictionary) throw new Error('sem rede');
  return new Response(await readFile(new URL(`../../public${url}`, import.meta.url), 'utf8'));
};

export const CODE = 'SALA22';

/** Quantas vezes um canal de sala foi aberto, pelo teste (`openWire`) ou pelo aparelho. */
let syncOpened = 0;
const NativeChannel = globalThis.BroadcastChannel;
g.BroadcastChannel = class extends NativeChannel {
  constructor(name: string) {
    super(name);
    if (name.startsWith('roda_cloud_sync_')) syncOpened++;
  }
};

export const player = (id: string, over: Partial<Player> = {}): Player => ({
  id, deviceClientId: id, name: id, avatar: '🔤', color: '#111111', isVip: false, team: 'A', score: 0, connected: true, lastActive: Date.now(),
  connectionType: 'mobile', powerCards: { ligacao: false, troca: false, x2: false, menos1: false }, ...over,
});

export const roomWith = (over: Partial<GameRoom> = {}): GameRoom => ({
  ...createDefaultRoom(CODE, 'dono'), connectionMode: 'host', screen: 'lobby', players: [player('ana', { isVip: true }), player('beto')], ...over,
});

export interface Wire { type: string; state?: GameRoom; actionType?: string; payload?: Record<string, unknown>; clientId?: string }

/** Os outros aparelhos da sala, vistos pelo canal. */
export function openWire() {
  const channel = new BroadcastChannel(`roda_cloud_sync_${CODE}`);
  const log: Wire[] = [];
  channel.onmessage = (event) => log.push((event as MessageEvent).data as Wire);
  return {
    log,
    states: () => log.filter((message) => message.type === 'ROOM_STATE_UPDATE').map((message) => message.state!),
    sendState: (state: GameRoom) => channel.postMessage({ type: 'ROOM_STATE_UPDATE', roomCode: CODE, state: JSON.parse(JSON.stringify(state)), timestamp: Date.now() }),
    send: (message: object) => channel.postMessage({ roomCode: CODE, timestamp: Date.now(), ...message }),
    close: () => channel.close(),
  };
}

export const pause = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

/**
 * Espera até a condição valer. Conta só o tempo em que o aparelho roda: na primeira vez, compilar as telas para o
 * processo inteiro por vários segundos, e isso não pode gastar a espera.
 */
export async function until(check: () => unknown, what: string, ms = 8000) {
  for (let left = ms / 20; !check(); left--) {
    if (left <= 0) throw new Error(`não aconteceu: ${what}`);
    await pause(20);
  }
}
/** Faz algo no aparelho e deixa a tela assentar. */
export const run = async (action: () => unknown) => {
  await action();
  await pause(30);
};

export function resetDevice(path = '/') {
  localStorage.clear();
  forgetOwnRoomsInMemory();
  sessionStorage.clear();
  dom.happyDOM.setURL(`http://localhost${path}`);
  network.dictionary = true;
}

/** Liga o aparelho e espera ele abrir o canal da sala: o que fosse enviado antes disso se perderia. `opensRoom`: falso para o que não fala com a sala. */
export async function mount(element: ReactElement, opensRoom = true) {
  const { createRoot } = await import('react-dom/client');
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const before = syncOpened;
  await run(() => root.render(element));
  if (opensRoom) await until(() => syncOpened > before, 'abrir o canal da sala');
  return { container, unmount: async () => { await run(() => root.unmount()); container.remove(); } };
}

/** Monta só o hook e devolve o valor mais novo dele. */
export async function mountHook<T>(hook: () => T) {
  const current = {} as { value: T };
  const Probe = () => {
    current.value = hook();
    return null;
  };
  const mounted = await mount(createElement(Probe));
  return { current, ...mounted };
}

/**
 * Um servidor de mensagens de mentira, com a mensagem retida: só o que chega por ele vale como "pela nuvem". A conexão
 * demora um pouco, como a de verdade. Devolve a sala retida e a lista do que foi publicado.
 */
export function openCloud(delay = 120) {
  type Listener = (...args: unknown[]) => void;
  const clients = new Set<Map<string, Listener>>();
  const cloud = { log: [] as Wire[], retained: null as Wire | null };
  const deliver = (client: Map<string, Listener>, message: Wire, retain: boolean) =>
    setTimeout(() => { if (clients.has(client)) client.get('message')?.('sala', JSON.stringify(message), { retain }); }, 5);
  const publish = (raw: string, retain = false) => {
    const message = JSON.parse(raw) as Wire;
    cloud.log.push(message);
    if (retain) cloud.retained = message;
    for (const client of clients) deliver(client, message, false);
  };
  let connections = 0;
  g.__mqttConnect = () => {
    connections++;
    const on = new Map<string, Listener>();
    const client = {
      connected: false,
      on: (name: string, listener: Listener) => { on.set(name, listener); },
      subscribe: (_topic: string, _options: unknown, done: (error: null) => void) => {
        clients.add(on);
        if (cloud.retained) deliver(on, cloud.retained, true);
        setTimeout(() => done(null), 5);
      },
      publish: (_topic: string, raw: string, options: { retain: boolean }) => publish(raw, options.retain),
      end: () => { client.connected = false; clients.delete(on); on.clear(); },
    };
    setTimeout(() => { client.connected = true; on.get('connect')?.(); }, delay);
    return client;
  };
  const proto = CloudPartyTransport.prototype;
  const stub = Object.getOwnPropertyDescriptor(proto, 'connectMqtt')!;
  Object.defineProperty(proto, 'connectMqtt', { value: realConnect, configurable: true });
  return {
    cloud,
    room: () => cloud.retained?.state,
    connections: () => connections,
    /** A rede cai para todos. */
    drop: () => { for (const client of clients) client.get('offline')?.(); },
    /** Outro celular mexe na sala: a mensagem dele não fica retida. */
    sendState: (state: GameRoom) => publish(JSON.stringify({ type: 'ROOM_STATE_UPDATE', roomCode: CODE, state, timestamp: Date.now() })),
    retain: (state: GameRoom) => { cloud.retained = { type: 'ROOM_STATE_UPDATE', state }; },
    send: (message: object) => publish(JSON.stringify({ roomCode: CODE, timestamp: Date.now(), ...message })),
    close: () => { Object.defineProperty(proto, 'connectMqtt', stub); clients.clear(); },
  };
}
