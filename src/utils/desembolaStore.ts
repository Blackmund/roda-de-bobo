import type { GameRoom } from '../types/game';

/**
 * Armazenamento do Desembola. Se o navegador recusar a gravação (cheio ou bloqueado), o valor fica na memória desta
 * aba: a partida continua, só não sobrevive a uma recarga.
 */
const HOST = 'rdb:desembola:host:';
const DEVICES = 'rdb:desembola:celulares:';
const KEEP_MS = 12 * 60 * 60 * 1000;
const MAX_DEVICES = 256;

type Kind = 'localStorage' | 'sessionStorage';
const memory: Record<Kind, Map<string, string>> = { localStorage: new Map(), sessionStorage: new Map() };

export const desembolaHostKey = (roomId: string) => HOST + roomId.toUpperCase();

export function readStored<T>(kind: Kind, key: string): T | undefined {
  try {
    const raw = memory[kind].get(key) ?? globalThis[kind].getItem(key);
    return raw ? JSON.parse(raw) as T : undefined;
  } catch {
    return undefined;
  }
}

export function writeStored(kind: Kind, key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  const write = () => {
    globalThis[kind].setItem(key, raw);
    memory[kind].delete(key);
  };
  try {
    write();
  } catch {
    try {
      // Cheio: as partidas de outras salas saem para dar lugar a esta.
      if (key.startsWith(HOST) || key.startsWith(DEVICES)) purgeDesembola(key.slice(key.lastIndexOf(':') + 1), Infinity);
      write();
    } catch {
      memory[kind].set(key, raw);
    }
  }
}

export function removeStored(kind: Kind, key: string): void {
  memory[kind].delete(key);
  try {
    globalThis[kind].removeItem(key);
  } catch {
    // Armazenamento bloqueado: não havia o que apagar.
  }
}

/** Apaga o que sobrou de salas antigas. A sala atual fica. */
export function purgeDesembola(roomId: string, now = Date.now()): void {
  try {
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index) ?? '');
    for (const key of keys) {
      if (!key.startsWith(HOST) && !key.startsWith(DEVICES)) continue;
      if (key.endsWith(':' + roomId.toUpperCase())) continue;
      const saved = readStored<{ at?: number; state?: { sentAt?: number } }>('localStorage', key);
      if (now - (saved?.at ?? saved?.state?.sentAt ?? 0) > KEEP_MS) removeStored('localStorage', key);
    }
  } catch {
    // Sem acesso ao armazenamento não há o que limpar.
  }
}

// ---------------- Celulares conhecidos pelo aparelho que conduz ----------------
interface Devices { at: number; keys: Record<string, string> }
const devicesOf = (roomId: string) => readStored<Devices>('localStorage', DEVICES + roomId.toUpperCase())?.keys ?? {};

/** A primeira chave pública que um celular apresenta na sala é a que vale. Devolve a chave em vigor. */
export function bindDesembolaDevice(roomId: string, clientId: string, publicKey: unknown): string | undefined {
  const keys = devicesOf(roomId);
  if (Object.hasOwn(keys, clientId)) return keys[clientId];
  if (typeof publicKey !== 'string' || publicKey.length !== 44 || Object.keys(keys).length >= MAX_DEVICES) return undefined;
  writeStored('localStorage', DEVICES + roomId.toUpperCase(), { at: Date.now(), keys: { ...keys, [clientId]: publicKey } });
  return publicKey;
}

/** Quem conduz tirou a pessoa da sala: o aparelho dela pode entrar de novo com outra chave. */
export function forgetDesembolaDevice(roomId: string, clientId: string): void {
  const { [clientId]: known, ...keys } = devicesOf(roomId);
  if (known) writeStored('localStorage', DEVICES + roomId.toUpperCase(), { at: Date.now(), keys });
}

/** Este aparelho abriu a sala. É ele que roda o Desembola, na tela da TV ou como celular. */
export function ownsDesembolaRoom(room: Pick<GameRoom, 'roomId' | 'hostId'>, clientId: string): boolean {
  if (room.hostId === clientId) return true;
  try {
    return localStorage.getItem('rb_active_host_room_code')?.toUpperCase() === room.roomId.toUpperCase();
  } catch {
    return false;
  }
}
