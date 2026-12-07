import { faixaPosition, lockFaixa, revealFaixa } from './naSuaFaixaEngine';
import type { FaixaState } from './naSuaFaixaEngine';

const key = 'rdb-faixa-private-line';
type Secret = { roundId: string; playerId: string; answer: number };
let memory: Secret | undefined;

function readSecret(s: FaixaState, playerId: string): number | undefined {
  try {
    const raw = typeof window !== 'undefined' ? window.sessionStorage?.getItem(key) : null;
    const secret: Secret | undefined = memory ?? (raw ? JSON.parse(raw) : undefined);
    if (secret?.roundId === s.id && secret.playerId === playerId && faixaPosition(secret.answer)) return secret.answer;
  } catch {
    if (memory?.roundId === s.id && memory.playerId === playerId) return memory.answer;
  }
}

/** Persiste só na aba que marcou a linha. Retorna exclusivamente a confirmação pública. */
export function saveFaixaLine(s: FaixaState, playerId: string, answer: number): FaixaState {
  if (!faixaPosition(answer)) return s;
  const locked = lockFaixa(s, playerId);
  if (locked === s) return s;
  memory = { roundId: s.id, playerId, answer: readSecret(s, playerId) ?? answer };
  try {
    if (typeof window !== 'undefined') window.sessionStorage?.setItem(key, JSON.stringify(memory));
  } catch {
    // Sem sessionStorage, a linha fica na memória da aba até ela ser fechada.
  }
  return locked;
}

export function revealSavedFaixaLine(s: FaixaState, playerId: string): FaixaState {
  if (s.phase !== 'UNCOVER' || s.subjectId !== playerId) return s;
  const answer = readSecret(s, playerId);
  return answer === undefined ? s : revealFaixa(s, playerId, answer);
}
