import nacl from 'tweetnacl';
import type { DesembolaAction, DesembolaConfig, DesembolaReply, DesembolaState } from '../types/desembola';
import type { GameRoom } from '../types/game';
import { loadDesembolaDictionary } from './desembolaDictionary';
import { newDesembolaLedger, startDesembolaRound, type DesembolaLedger } from './desembolaEngine';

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
  secretKey: string;
}

interface PrivateRound {
  state: DesembolaState;
  ledger: DesembolaLedger;
  secretKey: string;
}

const encode = (data: Uint8Array) => btoa(String.fromCharCode(...data));
const decode = (data: string) => Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const keyOf = (room: GameRoom) => `rdb:desembola:host:${room.roomId}:${room.hostId}`;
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

export async function prepareDesembola(room: GameRoom, config: Partial<DesembolaConfig> | undefined, initial = true) {
  const dictionary = await loadDesembolaDictionary();
  const keys = nacl.box.keyPair();
  const id = encode(nacl.randomBytes(18));
  const derived = startDesembolaRound({
    id,
    config,
    playerIds: room.players.filter((player) => player.connected !== false || !player.deviceClientId).map(({ id }) => id),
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
  try {
    const current = JSON.parse(localStorage.getItem(keyOf(room)) || 'null') as PrivateRound | null;
    return current && current.state.id === room.desembola?.id ? current : undefined;
  } catch {
    return undefined;
  }
}

export function saveDesembolaPrivate(room: GameRoom, privateRound: PrivateRound): void {
  localStorage.setItem(keyOf(room), JSON.stringify(privateRound));
}

export function wrapDesembolaAction(state: DesembolaState, action: DesembolaAction, clientId: string, playerId: string): DesembolaPending | undefined {
  if (!state.transportKey) return;
  const keys = nacl.box.keyPair();
  const secretKey = encode(keys.secretKey);
  const id = encode(nacl.randomBytes(12));
  return {
    id, roundId: state.id, secretKey,
    envelope: {
      publicKey: encode(keys.publicKey),
      box: seal({ id, roundId: state.id, action, clientId, playerId }, state.transportKey, secretKey),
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

export function openDesembolaReceipt(state: DesembolaState, pending: DesembolaPending): DesembolaReply | undefined {
  const receipt = state.receipts?.[pending.id];
  return receipt && state.transportKey ? open<DesembolaReply>(receipt, state.transportKey, pending.secretKey) : undefined;
}

export function readDesembolaPending(room: string, clientId: string): DesembolaPending[] {
  try {
    return JSON.parse(sessionStorage.getItem(pendingKey(room, clientId)) || '[]');
  } catch {
    return [];
  }
}

export function saveDesembolaPending(room: string, clientId: string, pending: DesembolaPending[]): void {
  if (pending.length) sessionStorage.setItem(pendingKey(room, clientId), JSON.stringify(pending));
  else sessionStorage.removeItem(pendingKey(room, clientId));
}

export function readDesembolaOwnWords(room: string, clientId: string, roundId: string): string[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(wordsKey(room, clientId)) || 'null');
    return saved?.roundId === roundId && Array.isArray(saved.words) ? saved.words : [];
  } catch {
    return [];
  }
}

export function saveDesembolaOwnWord(room: string, clientId: string, roundId: string, word: string) {
  const words = readDesembolaOwnWords(room, clientId, roundId);
  if (!words.includes(word)) sessionStorage.setItem(wordsKey(room, clientId), JSON.stringify({ roundId, words: [...words, word] }));
}
