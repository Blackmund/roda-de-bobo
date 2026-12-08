import type { NotaGameState } from '../types/game';

/**
 * Nota secreta do Jogo da Nota, no mesmo padrao de Na Sua Faixa (naSuaFaixaSecret.ts): o numero sorteado fica
 * so no aparelho que sorteou (a TV), na memoria e no localStorage, e nao vai no estado da sala (que vai
 * para todos os celulares e para os brokers MQTT publicos). Ele entra no estado publico so na revelacao.
 */
const key = 'rdb-nota-private-score';
type Secret = { roundId: string; score: number };
let memory: Secret | undefined;

export function newNotaSecretId(): string {
  return `nota-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Guarda o numero sorteado desta rodada (so neste aparelho). */
export function storeNotaSecret(roundId: string, score: number): void {
  memory = { roundId, score };
  try {
    if (typeof window !== 'undefined') window.localStorage?.setItem(key, JSON.stringify(memory));
  } catch {
    // sem localStorage, fica na memoria da aba
  }
}

function readStored(roundId: string | undefined): number | undefined {
  if (!roundId) return undefined;
  if (memory?.roundId === roundId) return memory.score;
  try {
    if (typeof window === 'undefined') return undefined;
    for (const storage of [window.localStorage, window.sessionStorage]) {
      const raw = storage?.getItem(key);
      const secret: Secret | undefined = raw ? JSON.parse(raw) : undefined;
      if (secret?.roundId === roundId && typeof secret.score === 'number') {
        storeNotaSecret(roundId, secret.score);
        return secret.score;
      }
    }
  } catch {
    // ignora
  }
  return undefined;
}

/**
 * A nota desta rodada: a publica (depois da revelacao) ou a guardada neste aparelho (a TV que sorteou).
 * Nos outros aparelhos, antes da revelacao, devolve undefined.
 */
export function notaSecretOf(n: Pick<NotaGameState, 'secretScore' | 'secretId'> | null | undefined): number | undefined {
  if (!n) return undefined;
  if (typeof n.secretScore === 'number') return n.secretScore;
  return readStored(n.secretId);
}

/** Estado publico na hora da revelacao: o numero passa a ir para todos. */
export function revealNotaSecret<T extends Pick<NotaGameState, 'secretScore' | 'secretId'>>(n: T): T {
  const score = notaSecretOf(n);
  return score === undefined ? n : { ...n, secretScore: score };
}
