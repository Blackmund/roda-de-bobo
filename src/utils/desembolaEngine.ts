import {
  desembolaBoardFor, desembolaWordFromPath, normalizeDesembolaConfig,
  type DesembolaAction, type DesembolaConfig, type DesembolaParticipant,
  type DesembolaPlayerResult, type DesembolaReply, type DesembolaState,
} from '../types/desembola';
import { desembolaLetter, desembolaRandom, generateDesembolaBoard, solveDesembola, type DesembolaDictionary } from './desembolaDictionary';

export const DESEMBOLA_MAX_PLAYERS = 8;
export const DESEMBOLA_MAX_WORDS = 180;
const PRANK_DURATION = { giro: 9000, gelo: 4000, neblina: 6000, tinta: 7000 };

export interface DesembolaLedger {
  id: string;
  words: Record<string, Record<string, number[]>>;
  receipts: NonNullable<DesembolaState['receipts']>;
}

export function newDesembolaLedger(id: string): DesembolaLedger {
  return { id, words: {}, receipts: {} };
}

export function desembolaDailySeed(at: number): number {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(at);
  return Number(date.filter((item) => item.type !== 'literal').map((item) => item.value).join(''));
}

export function startDesembolaRound(options: {
  id: string;
  playerIds: string[];
  config: Partial<DesembolaConfig> | undefined;
  now: number;
  seed: number;
  dictionary: DesembolaDictionary;
  previous?: DesembolaState;
}): DesembolaState {
  const { id, now, dictionary, previous } = options;
  const config = normalizeDesembolaConfig(options.config);
  const seed = config.mode === 'diario' ? desembolaDailySeed(now - (config.dailyOffset ?? 0) * 86400000) : options.seed;
  const survival = config.mode === 'sobrevivencia';
  const startsAt = now + 4300;
  const size = survival ? 6 : config.size;
  const board = survival ? Array<string | null>(36).fill(null) : generateDesembolaBoard(config, dictionary, seed);
  const playerIds = [...new Set(options.playerIds)].slice(0, DESEMBOLA_MAX_PLAYERS);
  const participants = Object.fromEntries(playerIds.map((playerId, index): [string, DesembolaParticipant] => {
    const privateBoard = survival ? Array<string | null>(36).fill(null) : undefined;
    if (privateBoard) generateDesembolaBoard(config, dictionary, seed + index * 1877).forEach((letter, cell) => {
      privateBoard[(1 + Math.floor(cell / 4)) * 6 + 1 + cell % 4] = letter;
    });
    const random = desembolaRandom(seed + index * 131);
    const kinds = Object.keys(PRANK_DURATION) as (keyof typeof PRANK_DURATION)[];
    const prankKinds = config.pranks ? [
      ...kinds.splice(Math.floor(random() * kinds.length), 1),
      kinds[Math.floor(random() * kinds.length)],
    ] : undefined;
    return [playerId, {
      count: 0,
      challengesLeft: config.challenges ? 3 : 0,
      pranksLeft: config.pranks ? 2 : 0,
      prankKinds,
      survival: privateBoard ? {
        board: privateBoard, expiresAt: startsAt + 47704, growAt: startsAt + 30000, growthLetters: 0, revision: 0,
      } : undefined,
    }];
  }));
  return {
    id, phase: 'playing', config, size, board, participants, playerIds, startsAt,
    endsAt: survival ? startsAt + 47704 : startsAt + config.seconds * 1000,
    revision: 0,
    round: (previous?.round ?? 0) + 1,
    effects: [], challenges: [], totals: previous?.totals ?? {},
  };
}

export function desembolaWordPoints(length: number, mode: DesembolaConfig['scoring']): number {
  if (length < 3) return 0;
  if (mode === 'festa') return length - 2;
  return [1, 1, 2, 3, 5, 11][Math.min(length, 8) - 3];
}

function batteryDrain(start: number, end: number, startsAt: number): number {
  const primitive = (time: number) => {
    const seconds = Math.max(0, (time - startsAt) / 1000);
    const linear = Math.min(220, seconds);
    return linear * (1.5 + linear / 80) + Math.max(0, seconds - 220) * 7;
  };
  return primitive(end) - primitive(start);
}

function survivalRecharge(now: number, expiry: number, startsAt: number, length: number): number {
  const energy = Math.min(100, batteryDrain(now, expiry, startsAt) + 4 + 5 * (length - 2));
  let lo = now;
  let hi = now + 67000;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (batteryDrain(now, mid, startsAt) < energy) lo = mid;
    else hi = mid;
  }
  return hi;
}

function evolveSurvival(player: NonNullable<DesembolaParticipant['survival']>, now: number, modern: boolean) {
  const full = player.board.every(Boolean);
  if (now < player.growAt && (full || player.growthLetters < 35)) return player;
  const board = [...player.board];
  const random = desembolaRandom(now);
  if (!full) {
    const filled = board.flatMap((value, index) => value ? [index] : []);
    const rows = filled.map((cell) => Math.floor(cell / 6));
    const cols = filled.map((cell) => cell % 6);
    const top = Math.min(...rows);
    const bottom = Math.max(...rows);
    const left = Math.min(...cols);
    const right = Math.max(...cols);
    const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
    const lines = [
      ...(top > 0 ? [range(left, right).map((col) => (top - 1) * 6 + col)] : []),
      ...(bottom < 5 ? [range(left, right).map((col) => (bottom + 1) * 6 + col)] : []),
      ...(left > 0 ? [range(top, bottom).map((row) => row * 6 + left - 1)] : []),
      ...(right < 5 ? [range(top, bottom).map((row) => row * 6 + right + 1)] : []),
    ];
    for (const cell of lines[Math.floor(random() * lines.length)]) board[cell] = desembolaLetter(random, modern);
  } else {
    const first = Math.floor(random() * 36);
    const alternatives = board.flatMap((letter, index) => letter !== board[first] ? [index] : []);
    const second = alternatives[Math.floor(random() * alternatives.length)] ?? first;
    [board[first], board[second]] = [board[second], board[first]];
  }
  return {
    ...player, board, growthLetters: 0,
    growAt: now + (board.every(Boolean) ? 7000 + 4000 * random() : 30000),
    revision: player.revision + 1,
    previous: { board: player.board, revision: player.revision, until: now + 2000 },
  };
}

export function scoreDesembolaRound(state: DesembolaState, ledger: DesembolaLedger): DesembolaPlayerResult[] {
  const owners = new Map<string, number>();
  for (const words of Object.values(ledger.words)) for (const word of Object.keys(words)) {
    owners.set(word, (owners.get(word) ?? 0) + 1);
  }
  const results = state.playerIds.map((playerId) => {
    const words = Object.entries(ledger.words[playerId] ?? {}).map(([word, path]) => {
      const unique = state.config.mode === 'sobrevivencia' || owners.get(word) === 1;
      const standard = desembolaWordPoints(word.length, state.config.scoring);
      const rejected = state.challenges.some((item) => item.word === word && item.targetId === playerId && item.verdict === 'rejeitada');
      const multiplier = state.config.scoring === 'classica' ? Number(unique)
        : unique && state.config.mode === 'festa' && state.playerIds.length > 1 && !rejected ? 2 : 1;
      return { word, path, unique, rejected, points: standard * multiplier };
    }).sort((a, b) => a.word.localeCompare(b.word));
    const lengths = words.filter((word) => !word.rejected).map(({ word }) => word.length);
    const exact = Math.max(4, state.config.minLength);
    const long = Math.max(6, state.config.minLength + 2);
    const survivedMs = state.participants[playerId].survival?.survivedMs;
    return {
      playerId, words, survivedMs, stars: 0,
      points: survivedMs === undefined ? words.reduce((sum, word) => sum + word.points, 0) : Math.round(survivedMs / 1000),
      goals: [
        { kind: 'exact' as const, length: exact, current: lengths.filter((length) => length === exact).length, target: 5 },
        { kind: 'long' as const, length: long, current: lengths.filter((length) => length >= long).length, target: 2 },
        { kind: 'total' as const, current: lengths.length, target: 8 },
      ],
    };
  });
  const compare = (a: DesembolaPlayerResult, b: DesembolaPlayerResult) =>
    b.points - a.points || (state.config.mode === 'sobrevivencia' ? b.words.length - a.words.length : 0);
  results.sort(compare);
  return results.map((result) => ({ ...result, stars: Number(result.points > 0 && compare(result, results[0]) === 0) }));
}

function reveal(state: DesembolaState, ledger: DesembolaLedger): DesembolaState {
  const results = scoreDesembolaRound(state, ledger);
  const totals = { ...state.totals };
  for (const result of results) {
    totals[result.playerId] = {
      stars: (totals[result.playerId]?.stars ?? 0) + result.stars,
      points: (totals[result.playerId]?.points ?? 0) + result.points,
      survivedMs: result.survivedMs,
      words: (totals[result.playerId]?.words ?? 0) + result.words.length,
    };
  }
  return { ...state, phase: 'reveal', results, totals, challengeCandidates: undefined };
}

function endRound(state: DesembolaState, ledger: DesembolaLedger, now: number, dictionary?: DesembolaDictionary): DesembolaState {
  if (state.config.mode === 'sobrevivencia') {
    const participants = { ...state.participants };
    for (const playerId of state.playerIds) {
      const player = participants[playerId];
      const survival = player.survival!;
      participants[playerId] = { ...player, survival: {
        ...survival, survivedMs: Math.max(0, Math.min(now, survival.expiresAt) - state.startsAt),
      } };
    }
    return reveal({ ...state, participants }, ledger);
  }
  const results = scoreDesembolaRound(state, ledger);
  const candidates = results.flatMap(({ playerId, words }) => words
    .filter(({ word, unique }) => unique && !dictionary?.common(word))
    .map(({ word }) => ({ playerId, word })));
  return state.config.challenges && candidates.length > 0
    ? { ...state, phase: 'judging', challengeCandidates: candidates, endsAt: now + 45000 }
    : reveal(state, ledger);
}

export function tickDesembola(state: DesembolaState, ledger: DesembolaLedger, now: number, dictionary?: DesembolaDictionary): DesembolaState {
  if (state.phase === 'judging') return now >= state.endsAt ? reveal(state, ledger) : state;
  if (state.phase !== 'playing' || now < state.startsAt) return state;
  if (now >= state.endsAt) return endRound(state, ledger, now, dictionary);
  if (state.config.mode !== 'sobrevivencia') return state;
  let participants = state.participants;
  for (const playerId of state.playerIds) {
    const player = participants[playerId];
    if (!player.survival || player.survival.expiresAt <= now) continue;
    const survival = evolveSurvival(player.survival, now, state.config.modernSlang);
    if (survival !== player.survival) participants = { ...participants, [playerId]: { ...player, survival } };
  }
  return participants === state.participants ? state : { ...state, participants };
}

export function applyDesembolaAction(
  state: DesembolaState, ledger: DesembolaLedger, action: DesembolaAction, playerId: string,
  control: boolean, now: number, dictionary: DesembolaDictionary,
): { state: DesembolaState; ledger: DesembolaLedger; reply: DesembolaReply } {
  const finish = (reply: DesembolaReply, next = state, saved = ledger) => ({ state: next, ledger: saved, reply });
  const ok = { ok: true } as const;
  const closed = { ok: false, reason: 'closed' } as const;
  if (action.type === 'configure-next') {
    if (!control || state.phase !== 'reveal' || state.config.mode === 'diario') return finish(closed);
    return finish(ok, {
      ...state,
      nextConfig: normalizeDesembolaConfig({ ...state.config, ...state.nextConfig, ...action.config, mode: state.config.mode }),
    });
  }
  if (action.type === 'end-round') return control && state.phase === 'playing' ? finish(ok, endRound(state, ledger, now, dictionary)) : finish(closed);
  if (action.type === 'end-judging') return control && state.phase === 'judging' ? finish(ok, reveal(state, ledger)) : finish(closed);
  const player = state.participants[playerId];
  if (!player) return finish(closed);

  if (action.type === 'verdict' && state.phase === 'judging') {
    const challenge = state.challenges.find((item) => item.id === action.challengeId && item.challengerId === playerId && !item.verdict);
    if (!challenge || !['aceita', 'rejeitada'].includes(action.verdict)) return finish(closed);
    return finish(ok, { ...state, challenges: state.challenges.map((item) => item === challenge ? { ...item, verdict: action.verdict } : item) });
  }
  if (action.type === 'challenge' && state.phase === 'judging' && now < state.endsAt) {
    const candidate = state.challengeCandidates?.find(({ playerId: id, word }) =>
      id === action.targetId && word === action.word && !dictionary.common(word));
    if (!candidate || !player.challengesLeft || playerId === action.targetId ||
        state.challenges.some((item) => item.word === candidate.word)) return finish(closed);
    return finish(ok, {
      ...state,
      challenges: [...state.challenges, { id: String(state.challenges.length), challengerId: playerId, targetId: action.targetId, word: candidate.word }],
      participants: { ...state.participants, [playerId]: { ...player, challengesLeft: player.challengesLeft - 1 } },
    });
  }
  if (state.phase !== 'playing' || now < state.startsAt || now >= (player.survival?.expiresAt ?? state.endsAt)) return finish(closed);
  if (action.type === 'prank') {
    if (!player.prankKinds?.includes(action.kind) || !Object.hasOwn(PRANK_DURATION, action.kind) ||
        playerId === action.targetId || !state.playerIds.includes(action.targetId)) return finish(closed);
    return finish(ok, {
      ...state,
      effects: [...state.effects.filter((effect) => effect.endsAt > now), { kind: action.kind, targetId: action.targetId, endsAt: now + PRANK_DURATION[action.kind] }],
      participants: { ...state.participants, [playerId]: {
        ...player, pranksLeft: player.pranksLeft - 1, prankKinds: player.prankKinds.filter((kind) => kind !== action.kind),
      } },
    });
  }
  const previous = player.survival?.previous;
  const board = action.type === 'word' && previous && previous.revision === action.boardRevision && now <= previous.until
    ? previous.board : desembolaBoardFor(state, playerId);
  const words = ledger.words[playerId] ?? {};
  if (action.type === 'hint') {
    const path = [...solveDesembola(board, state.size, state.config, dictionary)]
      .find(([word]) => word.length === state.config.minLength && !Object.hasOwn(words, word))?.[1];
    return finish({ ok: true, path });
  }
  if (action.type !== 'word' || !Array.isArray(action.path)) return finish(closed);
  const word = desembolaWordFromPath(board, state.size, action.path);
  if (!word) return finish({ ok: false, reason: 'path' });
  if (word.length < state.config.minLength) return finish({ ok: false, reason: 'short' });
  if (!dictionary.has(word, state.config)) return finish({ ok: false, reason: 'dictionary' });
  if (Object.hasOwn(words, word)) return finish({ ok: false, reason: 'duplicate' });
  if (player.count >= DESEMBOLA_MAX_WORDS || state.effects.some((effect) =>
    effect.kind === 'gelo' && effect.targetId === playerId && effect.endsAt > now)) return finish(closed);
  const survival = player.survival && evolveSurvival({
    ...player.survival,
    expiresAt: survivalRecharge(now, player.survival.expiresAt, state.startsAt, word.length),
    growthLetters: player.survival.growthLetters + word.length,
  }, now, state.config.modernSlang);
  return finish({ ok: true, word }, {
    ...state,
    endsAt: survival ? Math.max(state.endsAt, survival.expiresAt) : state.endsAt,
    participants: { ...state.participants, [playerId]: { ...player, count: player.count + 1, survival } },
  }, { ...ledger, words: { ...ledger.words, [playerId]: { ...words, [word]: [...action.path] } } });
}
