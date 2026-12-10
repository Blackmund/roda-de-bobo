import { readFileSync } from 'node:fs';
import { desembolaBotAction, desembolaBotDelay } from '../ai/desembola';
import { buildNextRoundUpdater } from '../app/buildNextRoundUpdater';
import { desembolaBoardFor, type DesembolaMode } from '../types/desembola';
import type { GameRoom, Player } from '../types/game';
import { createDesembolaDictionary, desembolaRandom, solveDesembola } from '../utils/desembolaDictionary';
import { applyDesembolaAction, newDesembolaLedger, startDesembolaRound, tickDesembola } from '../utils/desembolaEngine';
import { createDefaultRoom } from '../utils/roomManager';

let dictionary: ReturnType<typeof createDesembolaDictionary> | undefined;
export function desembolaTestDictionary() {
  function words(name: string) {
    return readFileSync(new URL(`../../public/assets/desembola/${name}.txt`, import.meta.url), 'utf8').trim().split(/\s+/);
  }
  dictionary ??= createDesembolaDictionary(words('palavras-pt'), words('comuns-pt'));
  return dictionary;
}

export function simulateDesembola(
  mode: DesembolaMode, count: number, seed: number, levels = ['facil', 'medio', 'dificil'], randomPolicy = false,
) {
  const random = desembolaRandom(seed);
  const lexicon = desembolaTestDictionary();
  const players = Array.from({ length: count }, (_, index): Player => ({
    id: `ia-${levels[index % levels.length]}-${index}`, name: `IA ${index + 1}`, avatar: '🤖',
    color: '#222222', team: 'A', score: 0, connected: true, isVip: false, lastActive: 0,
    powerCards: { ligacao: false, troca: false, x2: false, menos1: false },
  }));
  const maxRounds = mode === 'festa' ? 3 : 1;
  let room: GameRoom = { ...createDefaultRoom('TEST', 'host'), activeGame: 'desembola', screen: 'playing', players, maxRounds };
  const submissions: Record<string, number> = {};
  const delays: Record<string, number[]> = {};
  let now = Date.UTC(2026, 11, 9, 12);
  for (let i = 1; i <= maxRounds; i++) {
    let state = startDesembolaRound({
      id: String(i), config: { mode, rounds: maxRounds }, playerIds: players.map(({ id }) => id),
      seed: seed + i, now, dictionary: lexicon, previous: room.desembola,
    });
    let ledger = newDesembolaLedger(state.id);
    const schedule = players.map((bot) => state.startsAt + desembolaBotDelay(bot, random));
    for (now = state.startsAt; state.phase === 'playing' && now < state.startsAt + 600000; now += 250) {
      state = tickDesembola(state, ledger, now);
      for (const [index, player] of players.entries()) {
        if (now < schedule[index] || now >= (state.participants[player.id].survival?.expiresAt ?? state.endsAt)) continue;
        const delay = desembolaBotDelay(player, random);
        schedule[index] = now + delay;
        (delays[player.id] ??= []).push(delay);
        const used = ledger.words[player.id] ?? {};
        const action = randomPolicy ? (() => {
          const candidates = [...solveDesembola(desembolaBoardFor(state, player.id), state.size, state.config, lexicon)]
            .filter(([word]) => !Object.hasOwn(used, word));
          const choice = candidates[Math.floor(random() * candidates.length)];
          return choice ? { type: 'word' as const, path: choice[1] } : undefined;
        })() : desembolaBotAction(state, player, lexicon, used, random);
        if (!action) continue;
        const result = applyDesembolaAction(state, ledger, action, player.id, false, now, lexicon);
        if (result.reply.ok) submissions[player.id] = (submissions[player.id] ?? 0) + 1;
        state = result.state;
        ledger = result.ledger;
      }
    }
    room = buildNextRoundUpdater({ setSuddenDeathBanner: () => {}, duvidoEndsEarly: false })({ ...room, desembola: state });
  }
  return { room, submissions, delays };
}
