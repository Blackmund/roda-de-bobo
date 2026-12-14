import type { GameRoom, Player } from '../types/game';
import { AVATAR_ILLUSTRATIONS, getAvatarIllustration } from './avatarCatalog';
import { loadLastSelectedAvatar } from './retroAvatars';

type Seated = Pick<Player, 'avatar'>;

/** Avatar ilustrado para quem ainda não escolheu: o último que a pessoa usou, se estiver livre; senão um sorteado que ninguém da sala usa. */
export function pickStarterAvatar(
  players: Seated[],
  options: { last?: string; random?: () => number } = {}
): string {
  const used = new Set(players.map((p) => getAvatarIllustration(p.avatar)?.id));
  const last = options.last ?? loadLastSelectedAvatar('');
  const lastIllustration = getAvatarIllustration(last);
  if (lastIllustration && !used.has(lastIllustration.id)) return last;
  const free = AVATAR_ILLUSTRATIONS.filter((item) => !used.has(item.id));
  const pool = free.length ? free : AVATAR_ILLUSTRATIONS;
  const random = options.random ?? Math.random;
  return pool[Math.floor(random() * pool.length)]?.id ?? last;
}

/** Troca o avatar de um jogador na sala sem mexer em mais nada do estado. */
export function withPlayerAvatar(room: GameRoom, playerId: string, avatar: string): GameRoom {
  return {
    ...room,
    players: room.players.map((seat) => (seat.id === playerId ? { ...seat, avatar, lastActive: Date.now() } : seat))
  };
}

/**
 * Pedido de troca de avatar. Vindo de outro aparelho (clientId), só vale para o lugar que esse aparelho ocupa:
 * um celular não troca a cara de outro jogador. Sem mudança, devolve a mesma sala.
 */
export function applyAvatarRequest(room: GameRoom, playerId: string, clientId: string | undefined, avatar: string): GameRoom {
  const seat = room.players.find((p) => p.id === playerId);
  if (!seat || seat.avatar === avatar) return room;
  if (clientId && seat.id !== clientId && seat.deviceClientId !== clientId) return room;
  return withPlayerAvatar(room, playerId, avatar);
}

/** Momentos em que dá para trocar o avatar: fora da partida (lobby, preparação, fim) ou no fim de uma rodada. */
export function canChangeAvatarNow(room: GameRoom): boolean {
  return room.screen !== 'playing' || isBetweenRounds(room);
}

/**
 * Pedido SET_AVATAR que chega à TV vindo de um celular. Sem aparelho identificado, ou com a rodada rolando,
 * a TV recusa e devolve a mesma sala.
 */
export function acceptRemoteAvatarRequest(room: GameRoom, playerId: string, clientId: string | undefined, avatar: string): GameRoom {
  if (!clientId || !canChangeAvatarNow(room)) return room;
  return applyAvatarRequest(room, playerId, clientId, avatar);
}

/**
 * Entrada que pede um avatar ilustrado já usado por outra pessoa da sala (o celular sorteou sem ver a sala,
 * como na entrada por código): fica a figura que o lugar já tinha, se estiver livre; senão a TV sorteia outra livre.
 * O celular repete o pedido de entrada, então o mesmo pedido de novo não pode mudar a figura outra vez.
 * Iniciais ficam como estão.
 */
export function freeAvatarForSeat(
  players: Array<Seated & Pick<Player, 'id'>>,
  seat: (Seated & Pick<Player, 'id'>) | undefined,
  avatar: string,
  random?: () => number
): string {
  if (!getAvatarIllustration(avatar)) return avatar;
  const others = seat ? players.filter((p) => p.id !== seat.id) : players;
  const taken = (value?: string) => {
    const id = getAvatarIllustration(value)?.id;
    return id !== undefined && others.some((p) => getAvatarIllustration(p.avatar)?.id === id);
  };
  if (!taken(avatar)) return avatar;
  if (seat?.avatar && !taken(seat.avatar)) return seat.avatar;
  return pickStarterAvatar(others, { last: '', random });
}

/**
 * Fim de rodada de cada jogo: o placar está na tela e ninguém está jogando, então dá para trocar o avatar
 * sem atrapalhar a partida. Jogo que não está aqui não deixa trocar durante a partida.
 */
export function isBetweenRounds(room: GameRoom): boolean {
  if (room.screen !== 'playing') return false;
  switch (room.activeGame) {
    case 'desembola': return room.desembola?.phase === 'reveal';
    case 'limite': return room.limite?.phase === 'SCORING';
    case 'duvido': return room.duvido?.phase === 'RESULT';
    case 'tem-ou-nao-tem': return room.temOuNaoTem?.phase === 'ROUND_END';
    case 'repetente': return room.repetente?.phase === 'REVEAL';
    case 'proibido': return room.proibido?.phase === 'SUMMARY';
    case 'mimica': return room.mimica?.phase === 'SUMMARY';
    case 'quem-sou-eu':
    case 'onde-estou': return room.quemSouEu?.phase === 'SUMMARY';
    case 'mega-resenha': return room.megaResenha?.phase === 'SUMMARY';
    case 'adedanha': return room.adedanha?.phase === 'SUMMARY';
    case 'respostas-sem-perguntas': return room.respostasSemPerguntas?.phase === 'SUMMARY';
    case 'pontinhos': return room.pontinhos?.phase === 'SUMMARY';
    case 'como-eu-pinto': return room.comoEuPinto?.phase === 'SUMMARY';
    default: return false;
  }
}

/** Texto curto que a TV mostra quando alguém troca de avatar. */
export function avatarChangeMessage(name: string, avatar?: string): string {
  const illustration = getAvatarIllustration(avatar);
  return illustration ? `${name} virou ${illustration.name}` : `${name} trocou de avatar`;
}
