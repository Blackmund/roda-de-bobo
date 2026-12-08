/**
 * Publicacao por mudanca: quando so um cronometro andou (timerSeconds, callTimerRemaining, revealCountdown),
 * a TV manda um patch de poucos bytes em vez da sala inteira (que passa de 50 KB). Os celulares aplicam o
 * patch sobre o ultimo estado completo que receberam. Qualquer outra mudanca publica a sala completa.
 */
import type { GameRoom } from '../types/game';

export const TIMER_KEYS: ReadonlySet<string> = new Set(['timerSeconds', 'callTimerRemaining', 'revealCountdown']);
/** campos que mudam a cada publicacao e nao contam como mudanca de conteudo */
const STAMP_KEYS: ReadonlySet<string> = new Set(['lastUpdated', 'serverUpdatedAt']);

export type TimerPatch = Array<[string[], number]>;

export interface TimerTickMessage {
  type: 'TIMER_TICK';
  roomCode: string;
  /** lastUpdated exato do estado ao qual este patch se aplica. */
  baseTs: number;
  lastUpdated: number;
  patch: TimerPatch;
  timestamp: number;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

/**
 * Se prev -> next mudou so campos de cronometro (numeros), devolve o patch; senao null.
 * Usa a igualdade por referencia das atualizacoes imutaveis, entao custa pouco.
 */
export function timerOnlyPatch(prev: GameRoom | null | undefined, next: GameRoom | null | undefined): TimerPatch | null {
  if (!prev || !next || prev === next) return null;
  const patch: TimerPatch = [];
  const walk = (a: unknown, b: unknown, path: string[], depth: number): boolean => {
    if (a === b) return true;
    if (depth > 12) return false;
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!walk(a[i], b[i], [...path, String(i)], depth + 1)) return false;
      return true;
    }
    if (!isObj(a) || !isObj(b)) return false;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      const va = a[k];
      const vb = b[k];
      if (va === vb) continue;
      if (depth === 0 && STAMP_KEYS.has(k)) continue;
      if (TIMER_KEYS.has(k) && typeof va === 'number' && typeof vb === 'number') {
        patch.push([[...path, k], vb]);
        continue;
      }
      if (!walk(va, vb, [...path, k], depth + 1)) return false;
    }
    return true;
  };
  if (!walk(prev, next, [], 0)) return null;
  return patch.length > 0 ? patch : null;
}

/**
 * A sala mudou de verdade? Ignora so os carimbos do nivel de cima (lastUpdated, serverUpdatedAt).
 * Atualizacoes que devolvem um objeto novo com o mesmo conteudo nao precisam ser publicadas.
 */
export function sameRoomContent(prev: GameRoom | null | undefined, next: GameRoom | null | undefined): boolean {
  if (prev === next) return true;
  if (!prev || !next) return false;
  const eq = (a: unknown, b: unknown, depth: number): boolean => {
    if (a === b) return true;
    if (depth > 40 || !isObj(a) || !isObj(b)) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a).filter((k) => a[k] !== undefined);
    const kb = Object.keys(b).filter((k) => b[k] !== undefined);
    if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) return false;
    if (depth > 0 && ka.length !== kb.length) return false;
    for (const k of new Set([...ka, ...kb])) {
      if (depth === 0 && STAMP_KEYS.has(k)) continue;
      if (!eq(a[k], b[k], depth + 1)) return false;
    }
    return true;
  };
  return eq(prev, next, 0);
}

/** Aplica o patch copiando so o caminho tocado. Caminho que nao existe mais invalida o patch (null). */
export function applyTimerPatch<T>(state: T, patch: TimerPatch): T | null {
  let out: unknown = state;
  for (const [path, value] of patch) {
    if (!path.length || !TIMER_KEYS.has(path[path.length - 1]) || typeof value !== 'number') return null;
    const set = (node: unknown, i: number): unknown => {
      if (!isObj(node)) throw new Error('path');
      const key = path[i];
      if (i === path.length - 1) {
        if (typeof node[key] !== 'number') throw new Error('path');
        return Array.isArray(node) ? Object.assign([...node], { [key]: value }) : { ...node, [key]: value };
      }
      const child = set(node[key], i + 1);
      return Array.isArray(node) ? Object.assign([...node], { [key]: child }) : { ...node, [key]: child };
    };
    try {
      out = set(out, 0);
    } catch {
      return null;
    }
  }
  return out as T;
}

/** Aplica o tick somente sobre o estado usado para calcular o patch. */
export function applyTimerTickToState(current: GameRoom | null | undefined, msg: Pick<TimerTickMessage, 'baseTs' | 'lastUpdated' | 'patch'>):
  | { kind: 'applied'; state: GameRoom }
  | { kind: 'stale' }
  | { kind: 'needs-sync' } {
  if (!current || !Number.isFinite(msg.baseTs) || !Number.isFinite(msg.lastUpdated)) return { kind: 'needs-sync' };
  const known = current.lastUpdated || 0;
  if (msg.lastUpdated <= known) return { kind: 'stale' };
  if (known !== msg.baseTs) return { kind: 'needs-sync' };
  const patched = applyTimerPatch(current, msg.patch);
  if (!patched) return { kind: 'needs-sync' };
  return { kind: 'applied', state: { ...patched, lastUpdated: msg.lastUpdated } };
}
