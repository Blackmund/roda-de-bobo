import assert from 'node:assert/strict';
import test from 'node:test';
import { BOT_MAX_ATTEMPTS, createBotDriver } from '../ai/botDriverCore';
import type { BotMove } from '../ai/adapters';
import type { GameRoom, Player } from '../types/game';

const bot = { id: 'ia-medio-1', name: 'IA Média', team: 'A', score: 0, connected: true } as Player;
const baseRoom = (extra: Partial<GameRoom> = {}) => ({
  roomId: 'T', screen: 'playing', activeGame: 'limite', roundNumber: 1, players: [bot],
  limite: { phase: 'SECRET_GUESS' }, ...extra
} as unknown as GameRoom);

/** Relógio falso: roda os timers em ordem quando pedido. */
function fakeClock() {
  let now = 0;
  let seq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    setTimer: (fn: () => void, ms: number) => {
      timers.set(++seq, { at: now + ms, fn });
      return seq;
    },
    clearTimer: (id: number) => void timers.delete(id),
    async advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        timers.delete(next[0]);
        now = next[1].at;
        next[1].fn();
        await new Promise((resolve) => setImmediate(resolve));
      }
      now = end;
    },
    get pending() {
      return timers.size;
    }
  };
}

function harness(apply: (prev: GameRoom) => GameRoom, opts: { deferred?: boolean } = {}) {
  const clock = fakeClock();
  let room = baseRoom();
  const warnings: string[] = [];
  let applied = 0;
  const move = (): BotMove => ({ key: 'limite|q|ia-medio-1', delay: 1000, apply: (prev) => {
    applied++;
    return apply(prev);
  } });
  const driver = createBotDriver({
    broadcast: (updater) => {
      const run = () => {
        room = updater(room);
      };
      if (opts.deferred) clock.setTimer(run, 10);
      else run();
    },
    getRoom: () => room,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    warn: (...args) => warnings.push(String(args[0])),
    adapters: { limite: (r) => ((r.limite as { phase: string }).phase === 'SECRET_GUESS' ? move() : null) }
  });
  return { clock, driver, warnings, get room() { return room; }, get applied() { return applied; } };
}

test('driver: a jogada que muda a sala conta como feita e não se repete', async () => {
  const h = harness((prev) => ({ ...prev, botSay: { playerId: bot.id, text: 'ok', at: 1 } }) as GameRoom);
  h.driver.sync(h.room);
  await h.clock.advance(1000);
  assert.equal(h.applied, 1);
  h.driver.sync(h.room);
  await h.clock.advance(20_000);
  assert.equal(h.applied, 1);
  assert.deepEqual(h.warnings, []);
});

test('driver: também funciona quando o updater roda depois (setState do React)', async () => {
  const h = harness((prev) => ({ ...prev, botSay: { playerId: bot.id, text: 'ok', at: 1 } }) as GameRoom, { deferred: true });
  h.driver.sync(h.room);
  await h.clock.advance(1100);
  h.driver.sync(h.room);
  await h.clock.advance(20_000);
  assert.equal(h.applied, 1);
  assert.deepEqual(h.warnings, []);
});

test('driver: jogada que não muda a sala é tentada de novo com espera crescente e avisa jogo e fase', async () => {
  let calls = 0;
  const h = harness((prev) => (++calls < 3 ? prev : ({ ...prev, limite: { phase: 'REVEAL' } }) as unknown as GameRoom));
  h.driver.sync(h.room);
  await h.clock.advance(1000);
  assert.equal(calls, 1);
  assert.equal(h.warnings.length, 1);
  assert.match(h.warnings[0], /limite \(fase SECRET_GUESS\)/);
  assert.match(h.warnings[0], /não mudou a sala; nova tentativa em 800 ms/);
  await h.clock.advance(800);
  assert.equal(calls, 2);
  assert.match(h.warnings[1], /nova tentativa em 1600 ms/);
  await h.clock.advance(1600);
  assert.equal(calls, 3);
  assert.equal((h.room.limite as unknown as { phase: string }).phase, 'REVEAL');
  await h.clock.advance(60_000);
  assert.equal(calls, 3);
});

test('driver: erro do adaptador ou da jogada não some calado e o driver desiste depois do limite', async () => {
  const h = harness(() => {
    throw new Error('quebrou');
  });
  h.driver.sync(h.room);
  await h.clock.advance(120_000);
  assert.equal(h.applied, BOT_MAX_ATTEMPTS);
  assert.ok(h.warnings.every((w) => /a jogada falhou/.test(w)));
  assert.match(h.warnings.at(-1)!, /desisti depois de 5 tentativas/);
  assert.equal(h.clock.pending, 0);

  const warnings: string[] = [];
  const broken = createBotDriver({
    broadcast: () => undefined, getRoom: () => baseRoom(), setTimer: () => 0, clearTimer: () => undefined,
    warn: (...args) => warnings.push(String(args[0])),
    adapters: { limite: () => {
      throw new Error('adaptador');
    } }
  });
  broken.sync(baseRoom());
  broken.sync(baseRoom());
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /o adaptador falhou/);
});

test('driver: se a sala andou e a jogada perdeu o sentido, desiste sem aviso', async () => {
  const clock = fakeClock();
  let room = baseRoom();
  const warnings: string[] = [];
  let applied = 0;
  const driver = createBotDriver({
    broadcast: (updater) => {
      room = updater(room);
      // outro jogador encerrou a fase ao mesmo tempo
      room = { ...room, limite: { phase: 'REVEAL' } } as unknown as GameRoom;
    },
    getRoom: () => room,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    warn: (...args) => warnings.push(String(args[0])),
    adapters: { limite: (r) => ((r.limite as unknown as { phase: string }).phase === 'SECRET_GUESS'
      ? { key: 'k', delay: 500, apply: (prev) => (applied++, prev) } : null) }
  });
  driver.sync(room);
  await clock.advance(30_000);
  assert.equal(applied, 1);
  assert.deepEqual(warnings, []);
});
