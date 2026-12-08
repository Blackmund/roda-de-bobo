/**
 * Protecoes do servidor (server.ts), separadas para poderem ser testadas sem subir o servidor.
 * - limite de mensagens por conexao WebSocket (balde de fichas);
 * - limite de chamadas de IA por IP (janela de 1 minuto);
 * - cache curto das respostas de IA (mesmo pedido = mesma resposta, sem gastar o Gemini de novo);
 * - relogio: estado com lastUpdated muito no futuro e recusado (um celular com relogio adiantado travava a sala);
 * - codigo de sala no formato do jogo.
 */

export const WS_MAX_PAYLOAD_BYTES = 512 * 1024;
export const HTTP_JSON_LIMIT = '1mb';
export const MAX_FUTURE_SKEW_MS = 60_000;
export const AI_RATE_LIMIT_PER_MIN = 10;
export const AI_LIGHT_RATE_LIMIT_PER_MIN = 30;
export const AI_CACHE_TTL_MS = 10 * 60_000;

/** Codigos de sala: 4 a 8 letras/numeros (o jogo gera 6 do alfabeto sem ambiguidade). */
export function isValidRoomCodeFormat(code: unknown): code is string {
  return typeof code === 'string' && /^[A-Z0-9]{4,8}$/.test(code.trim().toUpperCase());
}

/**
 * Balde de fichas: `capacity` mensagens de rajada, repondo `refillPerSec` por segundo.
 * `take()` devolve false quando a conexao passou do limite (a mensagem e descartada).
 */
export class TokenBucket {
  private tokens: number;
  private last: number;

  constructor(private capacity: number, private refillPerSec: number, now = Date.now()) {
    this.tokens = capacity;
    this.last = now;
  }

  take(now = Date.now()): boolean {
    const elapsed = Math.max(0, now - this.last) / 1000;
    this.last = now;
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSec);
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

/** Limite por chave (IP) numa janela fixa de `windowMs`. */
export class WindowRateLimiter {
  private hits = new Map<string, { start: number; count: number }>();

  constructor(private limit: number, private windowMs = 60_000) {}

  /** Conta um acesso; devolve quantos segundos esperar quando passou do limite (0 = liberado). */
  hit(key: string, now = Date.now()): number {
    const cur = this.hits.get(key);
    if (!cur || now - cur.start >= this.windowMs) {
      this.hits.set(key, { start: now, count: 1 });
      if (this.hits.size > 5000) this.sweep(now);
      return 0;
    }
    if (cur.count >= this.limit) return Math.ceil((cur.start + this.windowMs - now) / 1000);
    cur.count += 1;
    return 0;
  }

  private sweep(now: number) {
    for (const [k, v] of this.hits) if (now - v.start >= this.windowMs) this.hits.delete(k);
  }
}

/** Cache com validade e tamanho maximo (o mais antigo sai primeiro). */
export class TtlCache<T> {
  private map = new Map<string, { at: number; value: T }>();

  constructor(private ttlMs: number, private maxEntries = 300) {}

  get(key: string, now = Date.now()): T | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (now - e.at > this.ttlMs) {
      this.map.delete(key);
      return undefined;
    }
    return e.value;
  }

  set(key: string, value: T, now = Date.now()) {
    this.map.delete(key);
    this.map.set(key, { at: now, value });
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  get size() {
    return this.map.size;
  }
}

/** JSON com as chaves em ordem, para que o mesmo pedido gere a mesma chave de cache. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

export type IncomingStateCheck = { ok: true; ts: number } | { ok: false; reason: 'future' | 'stale' };

/**
 * Decide se o estado recebido substitui o guardado (last-writer-wins pelo lastUpdated).
 * - lastUpdated mais de 60 s a frente do relogio do servidor e recusado;
 * - um estado guardado "do futuro" (gravado antes desta protecao) nao bloqueia mais nada, para a sala
 *   voltar a aceitar as atualizacoes legitimas.
 */
export function checkIncomingState(
  incomingTs: unknown,
  currentTs: unknown,
  now = Date.now(),
  maxSkewMs = MAX_FUTURE_SKEW_MS
): IncomingStateCheck {
  const inc = Number(incomingTs) || 0;
  if (inc > now + maxSkewMs) return { ok: false, reason: 'future' };
  const stored = Number(currentTs) || 0;
  const cur = stored > now + maxSkewMs ? 0 : stored;
  return inc >= cur ? { ok: true, ts: inc } : { ok: false, reason: 'stale' };
}
