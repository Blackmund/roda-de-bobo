import type { DesembolaReply, SendDesembolaAction } from '../types/desembola';
import type { GameRoom } from '../types/game';
import { dispatchDesembolaHost, updateDesembolaHost } from './desembolaRoom';
import {
  openDesembolaReceipt, readDesembolaOwnWords, readDesembolaPending,
  saveDesembolaOwnWord, saveDesembolaPending, wrapDesembolaAction, type DesembolaEnvelope, type DesembolaPending,
} from './desembolaSession';

export const DESEMBOLA_ACTION = 'DESEMBOLA_ACTION';
const closed = { ok: false, reason: 'closed' } as const;
const unavailable = { ok: false, reason: 'unavailable' } as const;

interface Options {
  roomCode: string;
  clientId: string;
  host: boolean;
  getRoom: () => GameRoom;
  update: (updater: (current: GameRoom) => GameRoom) => void;
  publish: (playerId: string, envelope: DesembolaEnvelope) => void;
  onOwnWords: (words: string[]) => void;
}

export function createDesembolaEndpoint(options: Options) {
  const { clientId, roomCode, getRoom, update, host, publish } = options;
  const replies = new Map<string, (reply: DesembolaReply) => void>();
  const playerFor = (room: GameRoom) => room.players.find((player) => player.deviceClientId === clientId || player.id === clientId);
  let running = false;
  let disposed = false;

  const send: SendDesembolaAction = async (action) => {
    const current = getRoom();
    if (disposed || current.screen !== 'playing' || !current.desembola) return unavailable;
    try {
      if (host) return await dispatchDesembolaHost(current, update, { action, clientId });
      const player = playerFor(current);
      if (!player) return unavailable;
      const revision = current.desembola.participants[player.id]?.survival?.revision;
      const sent = action.type === 'word' ? { ...action, boardRevision: action.boardRevision ?? revision } : action;
      const message = wrapDesembolaAction(current.desembola, sent, clientId, player.id);
      if (!message) return unavailable;
      const pending = readDesembolaPending(roomCode, clientId).filter((item) => item.roundId === message.roundId);
      if (pending.length >= 20) return unavailable;
      saveDesembolaPending(roomCode, clientId, [...pending, message]);
      return await new Promise<DesembolaReply>((resolve) => {
        replies.set(message.id, resolve);
        publish(player.id, message.envelope);
      });
    } catch {
      return unavailable;
    }
  };

  /** Entrega as respostas que já chegaram. Só o relógio reenvia o que ainda está pendente. */
  async function tick(resend = true) {
    if (disposed || running) return;
    running = true;
    try {
      const current = getRoom();
      if (host) {
        await updateDesembolaHost(current, update);
        return;
      }
      const state = current.desembola;
      const player = playerFor(current);
      if (!state || !player) return;
      const pending = readDesembolaPending(roomCode, clientId);
      const retry: DesembolaPending[] = [];
      for (const item of pending) {
        const reply = item.roundId === state.id ? openDesembolaReceipt(state, item) : closed;
        if (reply) {
          if (reply.ok && reply.word) saveDesembolaOwnWord(roomCode, clientId, state.id, reply.word);
          replies.get(item.id)?.(reply);
          replies.delete(item.id);
        } else {
          retry.push(item);
          if (resend) publish(player.id, item.envelope);
        }
      }
      if (retry.length !== pending.length) saveDesembolaPending(roomCode, clientId, retry);
      options.onOwnWords(readDesembolaOwnWords(roomCode, clientId, state.id));
    } catch (error) {
      console.error(error);
    } finally {
      running = false;
    }
  }

  const timer = setInterval(() => void tick(), host ? 250 : 1250);
  void tick();
  return {
    send,
    /** A sala mudou: o celular mostra a resposta na hora, sem esperar o próximo reenvio. */
    sync() {
      if (!host) void tick(false);
    },
    receive(payload: unknown) {
      if (disposed || !host) return;
      void dispatchDesembolaHost(getRoom(), update, { payload }).catch(console.error);
    },
    stop() {
      disposed = true;
      clearInterval(timer);
      for (const resolve of replies.values()) resolve(closed);
      replies.clear();
    },
  };
}
