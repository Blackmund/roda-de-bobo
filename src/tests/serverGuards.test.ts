import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_RATE_LIMIT_PER_MIN,
  MAX_FUTURE_SKEW_MS,
  TokenBucket,
  TtlCache,
  WindowRateLimiter,
  checkIncomingState,
  isValidRoomCodeFormat,
  stableStringify
} from '../server/serverGuards.ts';
import { wsReconnectDelay } from '../utils/cloudPartyTransport.ts';
import { isAiRoute } from '../utils/aiRoomAuth.ts';

test('relogio: lastUpdated mais de 60 s no futuro e recusado; o normal continua valendo', () => {
  const now = 1_000_000;
  assert.deepEqual(checkIncomingState(9e15, 0, now), { ok: false, reason: 'future' });
  assert.deepEqual(checkIncomingState(now + MAX_FUTURE_SKEW_MS - 1, 0, now), { ok: true, ts: now + MAX_FUTURE_SKEW_MS - 1 });
  assert.deepEqual(checkIncomingState(now - 5, now, now), { ok: false, reason: 'stale' });
  assert.deepEqual(checkIncomingState(now, now, now), { ok: true, ts: now });
});

test('relogio: sala ja "envenenada" com lastUpdated do futuro volta a aceitar atualizacoes', () => {
  const now = 1_000_000;
  assert.equal(checkIncomingState(now, 9e15, now).ok, true);
});

test('WebSocket: balde de fichas segura rajada e enchente', () => {
  const b = new TokenBucket(60, 20, 0);
  let ok = 0;
  for (let i = 0; i < 5000; i++) if (b.take(0)) ok++;
  assert.equal(ok, 60, 'rajada maxima');
  assert.equal(b.take(1000), true, 'repoe com o tempo');
  let later = 0;
  for (let i = 0; i < 100; i++) if (b.take(1000)) later++;
  assert.ok(later <= 20);
});

test('IA: limite por IP por minuto', () => {
  const lim = new WindowRateLimiter(AI_RATE_LIMIT_PER_MIN);
  for (let i = 0; i < AI_RATE_LIMIT_PER_MIN; i++) assert.equal(lim.hit('1.2.3.4', 1000), 0);
  assert.ok(lim.hit('1.2.3.4', 2000) > 0, '11a chamada no mesmo minuto espera');
  assert.equal(lim.hit('5.6.7.8', 2000), 0, 'outro IP nao e afetado');
  assert.equal(lim.hit('1.2.3.4', 61_001), 0, 'minuto seguinte libera');
});

test('IA: cache por pedido (mesmo tema = mesma chave) com validade', () => {
  const c = new TtlCache<string>(1000, 2);
  const k1 = stableStringify({ centralTheme: 'Futebol', count: 6 });
  assert.equal(k1, stableStringify({ count: 6, centralTheme: 'Futebol' }));
  c.set(k1, 'r1', 0);
  assert.equal(c.get(k1, 500), 'r1');
  assert.equal(c.get(k1, 1501), undefined, 'expira');
  c.set('a', '1', 0); c.set('b', '2', 0); c.set('c', '3', 0);
  assert.equal(c.size, 2, 'tamanho maximo');
  assert.equal(c.get('a', 0), undefined, 'sai o mais antigo');
});

test('codigo de sala: formato do jogo', () => {
  assert.ok(isValidRoomCodeFormat('ABC234'));
  assert.ok(isValidRoomCodeFormat('roda'));
  assert.ok(!isValidRoomCodeFormat(''));
  assert.ok(!isValidRoomCodeFormat('../etc'));
  assert.ok(!isValidRoomCodeFormat(undefined));
});

test('cliente: WebSocket do servidor reconecta com espera crescente ate 30 s', () => {
  const mid = () => 0.5;
  assert.equal(wsReconnectDelay(0, mid), 1000);
  assert.equal(wsReconnectDelay(1, mid), 2000);
  assert.equal(wsReconnectDelay(3, mid), 8000);
  assert.equal(wsReconnectDelay(10, mid), 30000);
  assert.ok(wsReconnectDelay(2, () => 0) >= 3200 && wsReconnectDelay(2, () => 0.999) <= 4800);
});

test('cliente: o codigo da sala vai so para as rotas de IA do proprio servidor', () => {
  const origin = 'http://localhost:3000';
  assert.ok(isAiRoute('/api/generate-round', origin));
  assert.ok(isAiRoute('http://localhost:3000/api/bot-think', origin));
  assert.ok(!isAiRoute('/api/rooms/ABC/state', origin));
  assert.ok(!isAiRoute('https://outro.site/api/generate-round', origin));
});
