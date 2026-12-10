import type { GameId, GameRoom } from '../types/game';
import { isOwnRoom } from '../utils/ownRooms';

export interface DesembolaDevice {
  clientId: string;
  /** Mostra a tela da TV agora. */
  hostView: boolean;
  /** Abriu pelo link de celular (?join): no modo com TV, esta aba nunca conduz. */
  phoneRoute: boolean;
}

/** Este aparelho pode rodar o Desembola nesta sala: foi ele que criou o código dela. */
export function ownsDesembola(room: GameRoom, device: DesembolaDevice): boolean {
  return (device.hostView || room.connectionMode === 'multi' || !device.phoneRoute) && isOwnRoom(room.roomId);
}

/**
 * Quem fala pela sala: guarda a versão que vale, responde a quem chega e põe gente na lista. No modo só celulares, em
 * qualquer jogo, é quem a abriu, mesmo depois de virar controle; no Desembola também. Com TV, é quem mostra a tela dela.
 */
export function actsAsRoomHost(room: GameRoom, device: DesembolaDevice): boolean {
  return room.connectionMode === 'multi' || room.activeGame === 'desembola' ? ownsDesembola(room, device) : device.hostView;
}

/** Só celulares: quem abriu a sala e recarrega o aparelho volta para o próprio controle, e não para a tela da TV. */
export function returnsToOwnBoard(room: GameRoom, device: DesembolaDevice): boolean {
  return device.hostView && room.screen === 'playing' && room.connectionMode === 'multi' &&
    ownsDesembola(room, device) &&
    room.players.some((player) => player.id === device.clientId || player.deviceClientId === device.clientId);
}

/**
 * O que fazer quando alguém manda começar o Desembola neste aparelho: começar aqui, pedir a quem abriu a sala, ou
 * abrir a configuração na TV.
 */
export function desembolaStartRoute(room: GameRoom, device: DesembolaDevice): 'here' | 'ask' | 'setup' {
  if (ownsDesembola(room, device)) return 'here';
  return device.hostView || room.connectionMode === 'multi' ? 'ask' : 'setup';
}

/** Um pedido de início nunca derruba uma partida de Desembola em andamento. */
export function acceptsDesembolaStart(room: GameRoom, device: DesembolaDevice): boolean {
  return ownsDesembola(room, device) && !needsPhones('desembola', room.connectionMode) &&
    !(room.activeGame === 'desembola' && room.screen === 'playing');
}

/** Jogos do botão de sorteio. O Desembola precisa de celulares e fica fora do sorteio em "Uma tela só". */
export function surpriseGames(connectionMode: GameRoom['connectionMode']): GameId[] {
  const games: GameId[] = [
    'limite', 'duvido', 'proibido', 'nota', 'tem-ou-nao-tem', 'perguntas-e-verdades', 'mimica', 'quem-sou-eu', 'mega-resenha',
    'repetente', 'respostas-sem-perguntas', 'estadios', 'pontinhos', 'como-eu-pinto', 'com-terra', 'adedanha', 'na-sua-faixa',
  ];
  return needsPhones('desembola', connectionMode) ? games : [...games, 'desembola'];
}

/** "Uma tela só" não tem onde cada pessoa traçar as palavras. */
export const needsPhones = (game: GameId | null | undefined, connectionMode: GameRoom['connectionMode']) =>
  game === 'desembola' && (connectionMode || 'local') === 'local';
