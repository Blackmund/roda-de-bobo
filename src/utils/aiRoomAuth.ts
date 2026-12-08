/**
 * As rotas de IA do servidor (/api/generate-*, /api/bot-think, ...) exigem o codigo da sala no cabecalho
 * X-Room-Code. Em vez de mexer em cada chamada, o fetch do navegador ganha o cabecalho nessas rotas.
 * O codigo vem da sala aberta (roomManager chama setAiRoomCode).
 */
export const AI_ROUTE_PREFIXES = [
  '/api/generate-themes',
  '/api/generate-subthemes',
  '/api/generate-round',
  '/api/duvido-check',
  '/api/bot-think',
  '/api/onde-estou-moments'
];

let currentRoomCode = '';

export function setAiRoomCode(code: string | null | undefined) {
  currentRoomCode = String(code || '').trim().toUpperCase();
}

export function getAiRoomCode() {
  return currentRoomCode;
}

export function isAiRoute(url: string, origin?: string): boolean {
  try {
    const u = new URL(url, origin || 'http://localhost');
    if (origin && u.origin !== new URL(origin).origin) return false;
    return AI_ROUTE_PREFIXES.some((p) => u.pathname === p);
  } catch {
    return false;
  }
}

let installed = false;

export function installAiRoomHeader() {
  if (installed || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!currentRoomCode || !isAiRoute(url, window.location.origin)) return original(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    if (!headers.has('X-Room-Code')) headers.set('X-Room-Code', currentRoomCode);
    return original(input, { ...init, headers });
  };
}
