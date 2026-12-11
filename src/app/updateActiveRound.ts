import type { GameRoom } from '../types/game';

type RoundStateKey = 'limite' | 'temOuNaoTem' | 'duvido';

function roundPrompt(state: NonNullable<GameRoom[RoundStateKey]> | undefined) {
  const data = state?.roundData;
  return data && ('categoria_secreta' in data ? data.categoria_secreta : data.pergunta);
}

/** Descarta respostas e timers de uma tela que já saiu da rodada. */
export function updateActiveRound<Key extends RoundStateKey>(
  room: GameRoom,
  origin: GameRoom,
  key: Key,
  update: (state: NonNullable<GameRoom[Key]>) => NonNullable<GameRoom[Key]>
): GameRoom {
  const state = room[key];
  if (
    !state ||
    room.screen !== 'playing' ||
    room.roomId !== origin.roomId ||
    room.activeGame !== origin.activeGame ||
    room.roundNumber !== origin.roundNumber ||
    roundPrompt(state) !== roundPrompt(origin[key])
  ) return room;

  const updated = update(state);
  return updated === state ? room : { ...room, [key]: updated };
}
