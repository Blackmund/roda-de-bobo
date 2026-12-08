import { useEffect, useRef } from 'react';
import type { GameRoom } from '../types/game';
import { createBotDriver } from './botDriverCore';

/**
 * Faz os jogadores IA jogarem. Roda na tela do jogo (TV/PC): a cada mudanca da sala, o driver pergunta ao adaptador
 * do jogo se alguma IA precisa agir e aplica a jogada pela mesma atualizacao de sala que o celular usaria. A jogada
 * so conta como feita quando a sala muda; se nao mudar, tenta de novo com espera crescente e avisa no console
 * (ver `createBotDriver`).
 */
export function useBotDriver(room: GameRoom, broadcastState: (updater: (prev: GameRoom) => GameRoom) => void) {
  const roomRef = useRef(room);
  roomRef.current = room;
  const broadcastRef = useRef(broadcastState);
  broadcastRef.current = broadcastState;
  const driver = useRef<ReturnType<typeof createBotDriver> | null>(null);
  if (!driver.current) {
    driver.current = createBotDriver({
      broadcast: (updater) => broadcastRef.current(updater),
      getRoom: () => roomRef.current,
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (id) => window.clearTimeout(id),
      warn: (...args) => console.warn(...args)
    });
  }

  useEffect(() => {
    driver.current?.sync(room);
  }, [room]);

  useEffect(() => () => driver.current?.reset(), []);
}
