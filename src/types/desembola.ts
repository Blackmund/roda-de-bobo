export type DesembolaMode = 'festa' | 'diario' | 'sobrevivencia';
export type DesembolaSize = 4 | 5 | 6;
export type DesembolaScoring = 'festa' | 'classica';
export type DesembolaPhase = 'playing' | 'judging' | 'reveal';
export type DesembolaPrank = 'giro' | 'gelo' | 'neblina' | 'tinta';

export interface DesembolaConfig {
  mode: DesembolaMode;
  dailyOffset?: number;
  size: DesembolaSize;
  seconds: number;
  minLength: 3 | 4;
  rounds: 0 | 1 | 2 | 3 | 5 | 10;
  scoring: DesembolaScoring;
  challenges: boolean;
  showDefinition: boolean;
  pranks: boolean;
  familyFriendly: boolean;
  modernSlang: boolean;
}

export interface DesembolaWord {
  word: string;
  path: number[];
  points: number;
  unique: boolean;
  rejected?: boolean;
}

export interface DesembolaPlayerResult {
  playerId: string;
  words: DesembolaWord[];
  points: number;
  stars: number;
  survivedMs?: number;
  goals: { kind: 'exact' | 'long' | 'total'; length?: number; current: number; target: number }[];
}

export interface DesembolaChallenge {
  id: string;
  challengerId: string;
  targetId: string;
  word: string;
  verdict?: 'aceita' | 'rejeitada';
  definition?: { text: string; url: string };
}

export interface DesembolaEffect {
  kind: DesembolaPrank;
  targetId: string;
  endsAt: number;
}

export interface DesembolaParticipant {
  count: number;
  challengesLeft: number;
  pranksLeft: number;
  prankKinds?: DesembolaPrank[];
  survival?: {
    board: (string | null)[];
    expiresAt: number;
    survivedMs?: number;
    growAt: number;
    growthLetters: number;
    revision: number;
    previous?: { board: (string | null)[]; revision: number; until: number };
  };
}

export interface DesembolaState {
  id: string;
  phase: DesembolaPhase;
  config: DesembolaConfig;
  nextConfig?: DesembolaConfig;
  round: number;
  revision: number;
  /** Hora da TV na última mudança: o celular acerta o próprio relógio por ela. */
  sentAt?: number;
  board: (string | null)[];
  size: DesembolaSize;
  startsAt: number;
  endsAt: number;
  playerIds: string[];
  participants: Record<string, DesembolaParticipant>;
  results?: DesembolaPlayerResult[];
  challengeCandidates?: { playerId: string; word: string }[];
  challenges: DesembolaChallenge[];
  effects: DesembolaEffect[];
  transportKey?: string;
  receipts?: Record<string, string>;
  totals: Record<string, { stars: number; points: number; survivedMs?: number; words?: number }>;
}

export type DesembolaAction =
  | { type: 'word'; path: number[]; boardRevision?: number }
  | { type: 'hint' }
  | { type: 'prank'; targetId: string; kind: DesembolaPrank }
  | { type: 'challenge'; targetId: string; word: string }
  | { type: 'verdict'; challengeId: string; verdict: 'aceita' | 'rejeitada' }
  | { type: 'end-round' }
  | { type: 'end-judging' }
  | { type: 'configure-next'; config: Partial<DesembolaConfig> }
  | { type: 'next-round' }
  | { type: 'finish' };

export type DesembolaFailure = 'closed' | 'path' | 'short' | 'dictionary' | 'duplicate' | 'device' | 'unavailable';

export type DesembolaReply =
  | { ok: true; word?: string; path?: number[] }
  | { ok: false; reason: DesembolaFailure };

export type SendDesembolaAction = (action: DesembolaAction) => Promise<DesembolaReply>;

export const DESEMBOLA_DEFAULTS: DesembolaConfig = {
  mode: 'festa',
  size: 4,
  seconds: 90,
  minLength: 3,
  rounds: 3,
  scoring: 'festa',
  challenges: false,
  showDefinition: true,
  pranks: false,
  familyFriendly: false,
  modernSlang: false,
};

export function normalizeDesembolaConfig(input?: Partial<DesembolaConfig>): DesembolaConfig {
  const config = { ...DESEMBOLA_DEFAULTS, ...input };
  const mode = config.mode === 'diario' || config.mode === 'sobrevivencia' ? config.mode : 'festa';
  return {
    mode,
    dailyOffset: mode === 'diario' && typeof config.dailyOffset === 'number' && Number.isInteger(config.dailyOffset)
      ? Math.max(0, Math.min(6, config.dailyOffset)) : 0,
    size: mode === 'festa' && (config.size === 5 || config.size === 6) ? config.size : 4,
    seconds: mode === 'festa' && Number.isFinite(config.seconds)
      ? Math.max(30, Math.min(240, Math.round(config.seconds))) : 90,
    minLength: mode !== 'diario' && config.minLength === 4 ? 4 : 3,
    rounds: mode === 'diario' ? 1
      : input?.rounds !== undefined && [0, 1, 2, 3, 5, 10].includes(config.rounds) ? config.rounds
      : mode === 'sobrevivencia' ? 1 : DESEMBOLA_DEFAULTS.rounds,
    scoring: mode === 'festa' && config.scoring === 'classica' ? 'classica' : 'festa',
    challenges: mode === 'festa' && config.scoring !== 'classica' && config.challenges === true,
    showDefinition: config.showDefinition !== false,
    pranks: mode === 'festa' && config.pranks === true,
    familyFriendly: config.familyFriendly === true,
    modernSlang: config.modernSlang === true,
  };
}

export function desembolaWordFromPath(board: readonly (string | null)[], size: number, path: readonly number[]): string | undefined {
  if (!path.length || path.length > board.length || new Set(path).size !== path.length) return;
  for (const [step, cell] of path.entries()) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= board.length || !board[cell]) return;
    if (!step) continue;
    const prev = path[step - 1];
    if (Math.abs(Math.floor(cell / size) - Math.floor(prev / size)) > 1 ||
        Math.abs(cell % size - prev % size) > 1) return;
  }
  return path.map((cell) => board[cell]).join('');
}

/** Metas da rodada, pelo tamanho das palavras que valeram. */
export function desembolaGoals(lengths: readonly number[], minLength: number): DesembolaPlayerResult['goals'] {
  const exact = Math.max(4, minLength);
  const long = Math.max(6, minLength + 2);
  return [
    { kind: 'exact', length: exact, current: lengths.filter((length) => length === exact).length, target: 5 },
    { kind: 'long', length: long, current: lengths.filter((length) => length >= long).length, target: 2 },
    { kind: 'total', current: lengths.length, target: 8 },
  ];
}

/** Sobrevivência: quanto do fio (cheio = 100) se gasta entre dois instantes. O gasto acelera até 220 s. */
export function desembolaDrain(start: number, end: number, startsAt: number): number {
  const primitive = (time: number) => {
    const seconds = Math.max(0, (time - startsAt) / 1000);
    const linear = Math.min(220, seconds);
    return linear * (1.5 + linear / 80) + Math.max(0, seconds - 220) * 7;
  };
  return primitive(end) - primitive(start);
}

export function desembolaBoardFor(state: DesembolaState, playerId: string): readonly (string | null)[] {
  return state.participants[playerId]?.survival?.board ?? state.board;
}

export function compareDesembolaPlayers(state: DesembolaState, a: string, b: string): number {
  const left = state.totals[a];
  const right = state.totals[b];
  if (!left || !right) return Number(!!left) - Number(!!right);
  if (state.config.mode === 'sobrevivencia') {
    return left.stars - right.stars || left.points - right.points || (left.words ?? 0) - (right.words ?? 0);
  }
  return left.stars - right.stars || left.points - right.points;
}
