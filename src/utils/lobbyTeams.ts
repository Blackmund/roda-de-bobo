import type { GameRoom, Player, TeamId } from '../types/game';
import { balancePlayersIntoTeams } from './multiplayerRoomEngine';
import { cyclePlayerTeamId, getActiveTeamIds, getTeamCount } from './teamUtils';

/** Membros de cada equipe a partir dos jogadores, mantendo nome, cor e placar das equipes da sala (A a D). */
export function withTeamMembers(room: GameRoom, players: ReadonlyArray<Player>): GameRoom['teams'] {
  const next: GameRoom['teams'] = { ...room.teams };
  (['A', 'B', 'C', 'D'] as TeamId[]).forEach((tid) => {
    const existing = room.teams?.[tid];
    if (!existing) return;
    next[tid] = { ...existing, members: players.filter((p) => p.team === tid).map((p) => p.id) };
  });
  return next;
}

/** "Trocar de equipe" no celular: passa para a proxima equipe ativa (com 3 ou 4 equipes, gira por todas). */
export function switchPlayerTeam(room: GameRoom, playerId: string): GameRoom {
  const active = getActiveTeamIds(room);
  const players = room.players.map((p) => (p.id === playerId ? { ...p, team: cyclePlayerTeamId(p.team, active) } : p));
  return { ...room, players, teams: withTeamMembers(room, players) };
}

/** "Sortear equipes" no celular: embaralha entre todas as equipes ativas. */
export function shuffleRoomTeams(room: GameRoom): GameRoom {
  const players = balancePlayersIntoTeams(room.players, getTeamCount(room));
  return { ...room, players, teams: withTeamMembers(room, players) };
}
