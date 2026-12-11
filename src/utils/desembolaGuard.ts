import type { GameRoom } from '../types/game';

export const inDesembolaMatch = (room: GameRoom) =>
  room.activeGame === 'desembola' && (room.screen === 'playing' || room.screen === 'round-summary' || room.screen === 'game-over');

/**
 * O que o aparelho que conduz aceita de uma sala que veio de fora. Rodada, placar, chave e fim de partida só nascem
 * nele; de fora vem apenas a escolha de sair do jogo ou de trocar de jogo, feita por quem estava vendo esta rodada (um
 * estado velho da configuração ou do lobby não derruba a partida). Devolve undefined quando nada é aceito.
 */
export function acceptFromOutside(own: GameRoom, incoming: GameRoom): GameRoom | undefined {
  if (inDesembolaMatch(incoming)) return undefined;
  if (!inDesembolaMatch(own)) {
    return incoming.activeGame === 'desembola' ? { ...incoming, hostId: own.hostId, desembola: undefined } : incoming;
  }
  if (incoming.leftDesembola !== own.desembola?.id) return undefined;
  return { ...incoming, hostId: own.hostId, sessionStats: own.sessionStats, desembola: undefined };
}

/** Revisão que a TV precisa superar para que os celulares larguem um estado inventado desta mesma rodada. */
export function revisionToBeat(own: GameRoom, incoming: GameRoom): number {
  const mine = own.desembola?.revision ?? 0;
  const theirs = incoming.desembola;
  return theirs && theirs.id === own.desembola?.id && Number.isSafeInteger(theirs.revision) &&
    theirs.revision - mine <= MAX_REVISION_JUMP ? Math.max(mine, theirs.revision) : mine;
}

/** Pedido de entrada que usaria o id público de um lugar para tomá-lo do celular que joga ali. */
export function takesOccupiedSeat(room: GameRoom, clientId: string): boolean {
  return !room.players.some((player) => player.deviceClientId === clientId) &&
    room.players.some((player) => player.id === clientId && !!player.deviceClientId);
}

/** TV que volta de uma recarga: a partida é a dela, com quem entrou na sala enquanto ela estava fora. */
export function resumeOwnMatch(own: GameRoom, server: GameRoom): GameRoom {
  if (!inDesembolaMatch(own)) return acceptFromOutside(own, server) ?? own;
  const accepted = acceptFromOutside(own, server);
  if (accepted) return accepted;
  const late = server.players.filter((player) => player.deviceClientId && !own.players.some(({ id }) => id === player.id));
  return late.length ? {
    ...own, players: [...own.players, ...late.map((player) => ({ ...player, score: 0, waitingNextRound: true }))],
  } : own;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Uma rodada não chega perto disso: um salto maior é um estado inventado. */
const MAX_REVISION_JUMP = 10000;

/** Nem um relógio errado explica: aceitar essa data impediria a sala de voltar ao normal. */
export const isFarFuture = (room: GameRoom, now = Date.now()) => (room.lastUpdated || 0) > now + DAY_MS;

/** O que um celular descarta de cara: outra chave na mesma rodada e números que a TV não conseguiria alcançar. */
export function isImpossibleForPhone(own: GameRoom, incoming: GameRoom, now = Date.now()): boolean {
  if (incoming.activeGame !== 'desembola') return false;
  if (isFarFuture(incoming, now)) return true;
  const before = own.desembola;
  const after = incoming.desembola;
  if (!before || !after || before.id !== after.id) return false;
  return before.transportKey !== after.transportKey || !(after.revision - before.revision <= MAX_REVISION_JUMP);
}
