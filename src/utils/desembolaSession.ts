import nacl from 'tweetnacl';
import type { DesembolaAction, DesembolaConfig, DesembolaReply, DesembolaState } from '../types/desembola';
import type { GameRoom, Player } from '../types/game';
import { loadDesembolaDictionary } from './desembolaDictionary';
import { deviceKeys } from './desembolaDevice';
import { DESEMBOLA_MAX_PLAYERS, newDesembolaLedger, startDesembolaRound, type DesembolaLedger } from './desembolaEngine';
import { desembolaHostKey, readStored, removeStored, writeStored } from './desembolaStore';

interface WireAction {
  id: string;
  roundId: string;
  action: DesembolaAction;
  clientId: string;
  playerId: string;
}

export interface DesembolaEnvelope {
  publicKey: string;
  box: string;
}

export interface DesembolaPending {
  id: string;
  roundId: string;
  envelope: DesembolaEnvelope;
}

interface PrivateRound {
  state: DesembolaState;
  ledger: DesembolaLedger;
  secretKey: string;
  /** Hora da próxima jogada de cada IA. Fica guardada para que duas abas da TV sigam a mesma agenda. */
  bots?: Record<string, number>;
}

const encode = (data: Uint8Array) => btoa(String.fromCharCode(...data));
const decode = (data: string) => Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const pendingKey = (room: string, user: string) => `rdb:desembola:pending:${room}:${user}`;
const wordsKey = (room: string, user: string) => `rdb:desembola:mine:${room}:${user}`;

function seal(value: object, publicKey: string, secretKey: string): string {
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const message = nacl.box(encoder.encode(JSON.stringify(value)), nonce, decode(publicKey), decode(secretKey));
  const bytes = new Uint8Array(nonce.length + message.length);
  bytes.set(nonce);
  bytes.set(message, nonce.length);
  return encode(bytes);
}

function open<T>(value: string, publicKey: string, secretKey: string): T | undefined {
  try {
    const bytes = decode(value);
    const nonce = bytes.subarray(0, nacl.box.nonceLength);
    const message = nacl.box.open(bytes.subarray(nonce.length), nonce, decode(publicKey), decode(secretKey));
    return message ? JSON.parse(decoder.decode(message)) : undefined;
  } catch {
    return undefined;
  }
}

const AWAY_MS = 3 * 60 * 1000;

/** Quem joga a rodada: os conectados e quem só ficou com a tela apagada por pouco tempo. */
export function desembolaRoundPlayers(room: GameRoom, now = Date.now()): string[] {
  const online = (player: Player) => player.connected !== false || !player.deviceClientId;
  const able = room.players.filter((player) => online(player) || now - (player.lastActive || 0) < AWAY_MS);
  if (able.length <= DESEMBOLA_MAX_PLAYERS) return able.map(({ id }) => id);
  const chosen = new Set([...able.filter(online), ...able.filter((player) => !online(player))].slice(0, DESEMBOLA_MAX_PLAYERS));
  return able.filter((player) => chosen.has(player)).map(({ id }) => id);
}

export async function prepareDesembola(room: GameRoom, config: Partial<DesembolaConfig> | undefined, initial = true) {
  const dictionary = await loadDesembolaDictionary();
  const keys = nacl.box.keyPair();
  const id = encode(nacl.randomBytes(18));
  const derived = startDesembolaRound({
    id,
    config,
    playerIds: desembolaRoundPlayers(room),
    now: Date.now(),
    seed: new DataView(nacl.randomBytes(4).buffer).getUint32(0),
    dictionary,
    previous: initial ? undefined : room.desembola,
  });
  return {
    state: { ...derived, transportKey: encode(keys.publicKey) },
    secretKey: encode(keys.secretKey),
    ledger: newDesembolaLedger(id),
  };
}

export function readDesembolaPrivate(room: GameRoom): PrivateRound | undefined {
  const current = readStored<PrivateRound>('localStorage', desembolaHostKey(room.roomId));
  return current?.state && current.state.id === room.desembola?.id ? current : undefined;
}

export function saveDesembolaPrivate(room: GameRoom, privateRound: PrivateRound): void {
  writeStored('localStorage', desembolaHostKey(room.roomId), privateRound);
}

/** O envelope é fechado com o segredo do próprio celular: só ele consegue falar em nome de quem joga ali. */
export function wrapDesembolaAction(
  state: DesembolaState, action: DesembolaAction, clientId: string, playerId: string, keys = deviceKeys(),
): DesembolaPending | undefined {
  if (!state.transportKey) return;
  const id = encode(nacl.randomBytes(12));
  return {
    id, roundId: state.id,
    envelope: {
      publicKey: keys.publicKey,
      box: seal({ id, roundId: state.id, action, clientId, playerId }, state.transportKey, keys.secretKey),
    },
  };
}

export function openDesembolaAction(payload: unknown, secretKey: string): (WireAction & { publicKey: string }) | undefined {
  if (!payload || typeof payload !== 'object') return;
  const { publicKey, box } = payload as Partial<DesembolaEnvelope>;
  if (typeof publicKey !== 'string' || publicKey.length !== 44 || typeof box !== 'string' || box.length > 2048) return;
  const data = open<WireAction>(box, publicKey, secretKey);
  if (!data || typeof data.id !== 'string' || !/^[A-Za-z0-9+/]{16}$/.test(data.id) ||
    typeof data.roundId !== 'string' || typeof data.clientId !== 'string' ||
    typeof data.playerId !== 'string' || typeof data.action?.type !== 'string') return;
  return { ...data, publicKey };
}

export function sealDesembolaReceipt(reply: DesembolaReply, publicKey: string, secretKey: string): string {
  return seal(reply, publicKey, secretKey);
}

export function openDesembolaReceipt(
  state: DesembolaState, pending: DesembolaPending, keys = deviceKeys(),
): DesembolaReply | undefined {
  const receipt = state.receipts?.[pending.id];
  return receipt && state.transportKey ? open<DesembolaReply>(receipt, state.transportKey, keys.secretKey) : undefined;
}

export function readDesembolaPending(room: string, clientId: string): DesembolaPending[] {
  const saved = readStored<DesembolaPending[]>('sessionStorage', pendingKey(room, clientId));
  return Array.isArray(saved) ? saved : [];
}

export function saveDesembolaPending(room: string, clientId: string, pending: DesembolaPending[]): void {
  if (pending.length) writeStored('sessionStorage', pendingKey(room, clientId), pending);
  else removeStored('sessionStorage', pendingKey(room, clientId));
}

export function readDesembolaOwnWords(room: string, clientId: string, roundId: string): string[] {
  const saved = readStored<{ roundId: string; words: string[] }>('sessionStorage', wordsKey(room, clientId));
  return saved?.roundId === roundId && Array.isArray(saved.words) ? saved.words : [];
}

export function saveDesembolaOwnWord(room: string, clientId: string, roundId: string, word: string) {
  const words = readDesembolaOwnWords(room, clientId, roundId);
  if (!words.includes(word)) writeStored('sessionStorage', wordsKey(room, clientId), { roundId, words: [...words, word] });
}
