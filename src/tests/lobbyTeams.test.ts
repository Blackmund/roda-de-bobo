import test from 'node:test';
import assert from 'node:assert/strict';
import { shuffleRoomTeams, switchPlayerTeam } from '../utils/lobbyTeams.ts';
import { createDefaultRoom } from '../utils/roomManager.ts';
import type { GameRoom, Player, TeamId } from '../types/game.ts';

const P = (id: string, team: TeamId): Player =>
  ({ id, name: id, avatar: '', color: '#fff', team, isVip: false, score: 0, powerCards: {} as any, connected: true, lastActive: 0 }) as Player;

const lobby3 = (): GameRoom => {
  const r = createDefaultRoom('SALA', 'host');
  return {
    ...r,
    screen: 'lobby',
    teamCount: 3,
    customConfig: { ...r.customConfig!, teamCount: 3 } as GameRoom['customConfig'],
    players: [P('a', 'A'), P('b', 'B'), P('c', 'C'), P('d', 'A'), P('e', 'B'), P('f', 'C')],
    teams: { ...r.teams, C: { id: 'C', name: 'Os Cs', color: '#0f0', score: 0, members: ['c', 'f'] } }
  };
};

test('Celular no lobby: trocar de equipe com 3 equipes gira A -> B -> C -> A (antes: so A <-> B, e C sumia)', () => {
  let r = lobby3();
  r = switchPlayerTeam(r, 'b');
  assert.equal(r.players.find((p) => p.id === 'b')!.team, 'C');
  assert.deepEqual(r.teams.C?.members, ['b', 'c', 'f']);
  assert.equal(r.teams.C?.name, 'Os Cs');
  assert.equal(r.teams.C?.color, '#0f0');
  r = switchPlayerTeam(r, 'b');
  assert.equal(r.players.find((p) => p.id === 'b')!.team, 'A');
});

test('Celular no lobby: sortear equipes usa as 3 equipes e mantem a equipe C', () => {
  const r = shuffleRoomTeams(lobby3());
  const count = (t: TeamId) => r.players.filter((p) => p.team === t).length;
  assert.deepEqual([count('A'), count('B'), count('C'), count('D')], [2, 2, 2, 0]);
  assert.equal(r.teams.C?.name, 'Os Cs');
  assert.equal(r.teams.C?.members.length, 2);
});
