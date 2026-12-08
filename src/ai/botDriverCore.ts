import type { GameRoom, Player } from '../types/game';
import type { BotMove } from './adapters';
import { ALL_ADAPTERS } from './registry';
import { isBot } from './bots';

type Adapter = (room: GameRoom, bot: Player) => BotMove | null;
type Outcome = 'changed' | 'noop' | 'error' | 'stale';

export interface BotDriverEnv {
  /** aplica a jogada na sala (o mesmo caminho do celular); pode rodar o updater depois, como o setState do React */
  broadcast: (updater: (prev: GameRoom) => GameRoom) => void;
  /** sala mais recente (para reavaliar uma jogada que não pegou) */
  getRoom: () => GameRoom;
  setTimer: (fn: () => void, ms: number) => number;
  clearTimer: (id: number) => void;
  warn: (...args: unknown[]) => void;
  adapters?: Record<string, Adapter>;
}

/** Tentativas de uma mesma jogada antes de desistir (com espera crescente entre elas). */
export const BOT_MAX_ATTEMPTS = 5;
export const botRetryDelay = (attempt: number) => Math.min(8000, 400 * 2 ** attempt);

const scopeOf = (r: GameRoom) => `${r.roomId}|${r.screen}|${r.activeGame}|${r.roundNumber}`;
const STATE_KEY: Record<string, string> = { estadios: 'geoguess', 'onde-estou': 'quemSouEu' };
const camel = (id: string) => id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

/** Fase do jogo ativo, para as mensagens de diagnóstico. */
export function botPhaseOf(room: GameRoom): string {
  const game = room.activeGame || '';
  const state = (room as unknown as Record<string, { phase?: unknown } | undefined>)[STATE_KEY[game] || camel(game)];
  return state && typeof state === 'object' && 'phase' in state ? String(state.phase) : '?';
}

/**
 * Faz os jogadores IA jogarem. A cada mudança da sala, pergunta ao adaptador do jogo se alguma IA precisa agir e
 * agenda a jogada com o tempo de "pensar" do nível. Uma jogada só conta como feita quando a sala muda de verdade.
 * Se não mudar (ou o adaptador falhar), registra um aviso com o jogo e a fase e tenta de novo com espera crescente,
 * até `BOT_MAX_ATTEMPTS`. Se a jogada deixou de fazer sentido (a sala andou), desiste em silêncio.
 */
export function createBotDriver(env: BotDriverEnv) {
  const adapters = env.adapters || ALL_ADAPTERS;
  const done = new Set<string>();
  const pending = new Map<string, number>();
  const attempts = new Map<string, number>();
  const warned = new Set<string>();
  let scope = '';

  const label = (room: GameRoom, bot: Player) => `[bots] ${bot.name || bot.id} em ${room.activeGame} (fase ${botPhaseOf(room)})`;

  const moveFor = (room: GameRoom, bot: Player): BotMove | null => {
    const adapter = room.activeGame ? adapters[room.activeGame] : undefined;
    if (!adapter) return null;
    try {
      return adapter(room, bot);
    } catch (error) {
      const sig = `${scopeOf(room)}|${botPhaseOf(room)}|${bot.id}`;
      if (!warned.has(sig)) {
        warned.add(sig);
        env.warn(`${label(room, bot)}: o adaptador falhou`, error);
      }
      return null;
    }
  };

  function run(move: BotMove, bot: Player, data: unknown, moveScope: string) {
    let outcome: Outcome | undefined;
    let failure: unknown;
    env.broadcast((prev) => {
      if (scopeOf(prev) !== moveScope || !prev.players.some((p) => p.id === bot.id)) {
        outcome = 'stale';
        return prev;
      }
      try {
        const next = move.apply(prev, data);
        outcome = next === prev ? 'noop' : 'changed';
        return next;
      } catch (error) {
        outcome = 'error';
        failure = error;
        return prev;
      }
    });
    let checks = 0;
    const settle = () => {
      // o setState do React pode rodar o updater um pouco depois
      if (outcome === undefined && checks++ < 40) {
        pending.set(move.key, env.setTimer(settle, 25));
        return;
      }
      pending.delete(move.key);
      if (scope !== moveScope) return;
      if (outcome === 'changed' || outcome === 'stale' || outcome === undefined) {
        done.add(move.key);
        attempts.delete(move.key);
        return;
      }
      const room = env.getRoom();
      const again = scopeOf(room) === moveScope ? moveFor(room, bot) : null;
      if (!again || again.key !== move.key) {
        // a sala andou e a jogada perdeu o sentido: nada a repetir
        done.add(move.key);
        return;
      }
      const n = (attempts.get(move.key) || 0) + 1;
      attempts.set(move.key, n);
      const what = outcome === 'error' ? 'a jogada falhou' : 'a jogada não mudou a sala';
      if (n >= BOT_MAX_ATTEMPTS) {
        done.add(move.key);
        env.warn(`${label(room, bot)}: ${what}; desisti depois de ${n} tentativas (${move.key})`, failure ?? '');
        return;
      }
      env.warn(`${label(room, bot)}: ${what}; nova tentativa em ${botRetryDelay(n)} ms (${move.key})`, failure ?? '');
      schedule(again, bot, botRetryDelay(n), moveScope);
    };
    settle();
  }

  function schedule(move: BotMove, bot: Player, delay: number, moveScope: string) {
    // o "pensar" (Gemini) corre junto com a espera, para a jogada sair no tempo certo
    const thinking = move.think ? move.think().catch(() => undefined) : Promise.resolve(undefined);
    const id = env.setTimer(async () => {
      const data = await thinking;
      if (pending.get(move.key) !== id) return;
      run(move, bot, data, moveScope);
    }, Math.max(150, delay));
    pending.set(move.key, id);
  }

  return {
    /** chamar a cada mudança da sala */
    sync(room: GameRoom) {
      const current = scopeOf(room);
      if (current !== scope) this.reset(current);
      if (room.screen !== 'playing' || !room.activeGame || !adapters[room.activeGame]) return;
      for (const bot of (room.players || []).filter(isBot)) {
        const move = moveFor(room, bot);
        if (!move || done.has(move.key) || pending.has(move.key)) continue;
        schedule(move, bot, move.delay, current);
      }
    },
    /** cancela tudo (troca de sala, jogo ou rodada) */
    reset(next = '') {
      pending.forEach((id) => env.clearTimer(id));
      pending.clear();
      done.clear();
      attempts.clear();
      warned.clear();
      scope = next;
    }
  };
}
