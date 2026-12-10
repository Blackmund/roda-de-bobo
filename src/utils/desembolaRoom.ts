import { desembolaBotAction, desembolaBotDelay } from '../ai/desembola';
import { isBot } from '../ai/bots';
import { buildNextRoundUpdater } from '../app/buildNextRoundUpdater';
import { validatePlayerCount } from '../config/gameLimits';
import { normalizeDesembolaConfig, type DesembolaAction, type DesembolaReply } from '../types/desembola';
import type { GameRoom } from '../types/game';
import { applyDesembolaAction, tickDesembola } from './desembolaEngine';
import { loadDesembolaDictionary } from './desembolaDictionary';
import {
  openDesembolaAction, prepareDesembola, readDesembolaPrivate, saveDesembolaPrivate, sealDesembolaReceipt,
} from './desembolaSession';

type Update = (updater: (current: GameRoom) => GameRoom) => void;
const closed = { ok: false, reason: 'closed' } as const;
const unavailable = { ok: false, reason: 'unavailable' } as const;

export async function startDesembolaMatch(room: GameRoom, config: GameRoom['customConfig'], update: Update) {
  const validation = validatePlayerCount('desembola', room.players.length);
  if (!validation.ok) throw new Error(validation.message);
  const round = await prepareDesembola(room, config?.desembola);
  update((current) => {
    if (current.roomId !== room.roomId || current.activeGame !== room.activeGame || current.screen !== room.screen) return current;
    saveDesembolaPrivate(current, round);
    const rules = normalizeDesembolaConfig(config?.desembola);
    return {
      ...current, desembola: round.state, screen: 'playing', roundNumber: 1, roundLog: [], timerConfig: 0,
      customConfig: config && { ...config, desembola: rules }, maxRounds: rules.rounds,
      players: current.players.map((player) => ({
        ...player, score: 0, roundsPlayed: 0, roundsWon: 0, accuracy: 0,
        waitingNextRound: !round.state.playerIds.includes(player.id),
      })),
    };
  });
}

export async function dispatchDesembolaHost(
  room: GameRoom, update: Update, request: { action: DesembolaAction; clientId: string } | { payload: unknown },
): Promise<DesembolaReply> {
  if (room.screen !== 'playing' || !room.desembola) return closed;
  const requestedAt = Date.now();
  const dictionary = await loadDesembolaDictionary();
  const roundId = room.desembola.id;
  // A troca de rodada precisa da grade nova. O id antigo impede dois avanços simultâneos.
  const local = 'action' in request ? request : undefined;
  const nextRound = async (current: GameRoom, finish: boolean) => {
    const state = current.desembola!;
    if (state.phase !== 'reveal') return closed;
    // Sem a rodada guardada, este aparelho só acompanha: avançar daqui tiraria a partida da TV.
    if (!readDesembolaPrivate(current)) return unavailable;
    const config = state.nextConfig ?? state.config;
    const last = finish || (config.rounds !== 0 && state.round >= config.rounds);
    const customConfig = current.customConfig && { ...current.customConfig, desembola: config };
    const next = last ? undefined : await prepareDesembola(current, config, false);
    return new Promise<DesembolaReply>((resolve) => {
      update((latest) => {
        if (latest.desembola?.id !== roundId || latest.screen !== 'playing' || latest.desembola.phase !== 'reveal') {
          resolve(closed);
          return latest;
        }
        const scored = buildNextRoundUpdater({ setSuddenDeathBanner: () => {}, duvidoEndsEarly: last })(latest);
        if (next) saveDesembolaPrivate(latest, next);
        resolve({ ok: true });
        return next ? {
          ...scored, desembola: next.state, customConfig, maxRounds: config.rounds,
          players: scored.players.map((player) => ({ ...player, waitingNextRound: !next.state.playerIds.includes(player.id) })),
        } : scored;
      });
    });
  };
  if (local && (local.action.type === 'next-round' || local.action.type === 'finish')) {
    return nextRound(room, local.action.type === 'finish');
  }
  return new Promise((resolve) => {
    update((current) => {
      const saved = readDesembolaPrivate(current);
      if (current.screen !== 'playing' || current.desembola?.id !== roundId || !saved) {
        resolve(unavailable);
        return current;
      }
      const state = saved.state;
      const wire = 'payload' in request ? openDesembolaAction(request.payload, saved.secretKey) : undefined;
      const clientId = local?.clientId ?? wire?.clientId;
      const player = current.players.find((item) => item.id === clientId || item.deviceClientId === clientId);
      if ((!local && (!wire || wire.roundId !== roundId || wire.playerId !== player?.id)) || !clientId) {
        resolve(closed);
        return current;
      }
      const { ledger } = saved;
      const previous = wire && ledger.receipts[wire.id];
      if (wire && previous) {
        resolve({ ok: true });
        if (current.desembola.receipts?.[wire.id] === previous) return current;
        const next = { ...state, revision: state.revision + 1, sentAt: Date.now(), receipts: {
          ...Object.fromEntries(Object.entries(state.receipts ?? {}).slice(-47)), [wire.id]: previous,
        } };
        saveDesembolaPrivate(current, { ...saved, state: next });
        return { ...current, desembola: next };
      }
      const action = local?.action ?? wire!.action;
      const result = applyDesembolaAction(
        state, ledger, action, player?.id ?? clientId, !!local, requestedAt, dictionary,
      );
      let next = result.state;
      let nextLedger = result.ledger;
      if (wire) {
        const receipt = sealDesembolaReceipt(result.reply, wire.publicKey, saved.secretKey);
        next = { ...next, receipts: { ...Object.fromEntries(Object.entries(state.receipts ?? {}).slice(-47)), [wire.id]: receipt } };
        nextLedger = { ...nextLedger, receipts: { ...nextLedger.receipts, [wire.id]: receipt } };
      }
      if (next !== state) {
        next = { ...next, revision: state.revision + 1, sentAt: Date.now() };
        saveDesembolaPrivate(current, { ...saved, state: next, ledger: nextLedger });
      }
      resolve(result.reply);
      return next.revision === current.desembola.revision ? current : { ...current, desembola: next };
    });
  });
}

const botSchedules = new Map<string, number>();
const definitionRequests = new Set<string>();

async function lookupDefinition(word: string) {
  const search = new URLSearchParams({
    action: 'parse', page: word.toLowerCase(), prop: 'wikitext|revid', redirects: '1', origin: '*', format: 'json', formatversion: '2',
  });
  try {
    const response = await fetch(`https://pt.wiktionary.org/w/api.php?${search}`, { signal: AbortSignal.timeout(2400) });
    if (!response.ok) return;
    const { parse } = await response.json();
    if (typeof parse?.wikitext !== 'string' || !Number.isSafeInteger(parse.revid)) return;
    const wikitext: string = parse.wikitext;
    let portuguese = false;
    for (const line of wikitext.split(/\r?\n/)) {
      const heading = line.match(/^=\s*([^=]+?)\s*=\s*$/);
      if (heading) portuguese = /^português$|^\{\{-pt-\}\}$/i.test(heading[1]);
      if (!portuguese || !/^#\s+/.test(line)) continue;
      const text = line.slice(1).replace(/\{\{escopo\|[^{}]*\}\}/gi, '')
        .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, title, label) => label || title.split('#')[0])
        .replace(/'{2,5}/g, '').trim();
      if (text && text.length <= 160 && !/[{}[\]<>]/.test(text)) {
        return { text, url: `https://pt.wiktionary.org/w/index.php?oldid=${parse.revid}` };
      }
    }
  } catch {
    // A contestação continua mesmo quando o Wikcionário não responde.
  }
}

export async function updateDesembolaHost(room: GameRoom, update: Update) {
  if (room.screen !== 'playing' || !room.desembola) return;
  if (!readDesembolaPrivate(room)) return;
  const stateId = room.desembola.id;
  const now = Date.now();
  if (room.desembola.phase === 'judging' && room.desembola.config.showDefinition) {
    for (const challenge of room.desembola.challenges) {
      const key = `${stateId}:${challenge.id}`;
      if (challenge.definition || definitionRequests.has(key)) continue;
      if (definitionRequests.size >= 256) definitionRequests.delete(definitionRequests.values().next().value!);
      definitionRequests.add(key);
      void lookupDefinition(challenge.word).then((definition) => {
        if (!definition) return;
        update((current) => {
          const saved = readDesembolaPrivate(current);
          if (saved?.state.id !== stateId || saved.state.phase !== 'judging') return current;
          const state = {
            ...saved.state, revision: saved.state.revision + 1, sentAt: Date.now(),
            challenges: saved.state.challenges.map((item) => item.id === challenge.id ? { ...item, definition } : item),
          };
          saveDesembolaPrivate(current, { ...saved, state });
          return { ...current, desembola: state };
        });
      }).catch(console.error);
    }
  }
  const playing = room.desembola.phase === 'playing' && now >= room.desembola.startsAt;
  const bots = playing ? room.players.filter((player) => isBot(player) && room.desembola!.playerIds.includes(player.id)) : [];
  const due = bots.filter((bot) => {
    const key = stateId + bot.id;
    if (!botSchedules.has(key)) botSchedules.set(key, now + desembolaBotDelay(bot));
    return now >= botSchedules.get(key)!;
  });
  const dictionary = due.length || room.desembola.config.challenges ? await loadDesembolaDictionary() : undefined;
  update((current) => {
    const saved = readDesembolaPrivate(current);
    if (current.screen !== 'playing' || current.desembola?.id !== stateId || !saved) return current;
    const state = saved.state;
    let next = tickDesembola(state, saved.ledger, now, dictionary);
    let ledger = saved.ledger;
    if (next.phase === 'playing' && dictionary) for (const bot of due) {
      botSchedules.set(stateId + bot.id, now + desembolaBotDelay(bot));
      if ((next.participants[bot.id]?.survival?.expiresAt ?? next.endsAt) <= now) continue;
      const action = desembolaBotAction(next, bot, dictionary, ledger.words[bot.id] ?? {});
      if (!action) continue;
      const result = applyDesembolaAction(next, ledger, action, bot.id, false, now, dictionary);
      next = result.state;
      ledger = result.ledger;
    }
    if (next === state) return state.revision > current.desembola.revision ? { ...current, desembola: state } : current;
    next = { ...next, revision: state.revision + 1, sentAt: Date.now() };
    saveDesembolaPrivate(current, { ...saved, state: next, ledger });
    if (next.phase === 'reveal') for (const bot of bots) botSchedules.delete(stateId + bot.id);
    return { ...current, desembola: next };
  });
}
