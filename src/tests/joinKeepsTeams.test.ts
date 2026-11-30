import test from 'node:test';
import assert from 'node:assert/strict';
import { claimOrRegisterPlayerInRoom } from '../utils/partyNetworkEngine.ts';
import { createDefaultRoom } from '../utils/roomManager.ts';
import type { GameRoom, Player, TeamId } from '../types/game.ts';

const P = (id: string, name: string, team: TeamId, score = 0): Player =>
  ({ id, name, avatar: '', color: '#fff', team, isVip: false, score, powerCards: {} as any, connected: true, lastActive: 0 }) as Player;

const fourTeams = (): GameRoom => {
  const r = createDefaultRoom('SALA', 'host');
  return {
    ...r,
    screen: 'playing',
    activeGame: 'tem-ou-nao-tem',
    teamCount: 4,
    customConfig: { ...r.customConfig!, teamCount: 4 } as GameRoom['customConfig'],
    players: [P('a', 'Ana', 'A'), P('b', 'Beto', 'B'), P('c', 'Caio', 'C', 7), P('d', 'Duda', 'D')],
    teams: {
      A: { id: 'A', name: 'Alfa', score: 3, members: ['a'] },
      B: { id: 'B', name: 'Bravo', score: 1, members: ['b'] },
      C: { id: 'C', name: 'Os Caios', score: 7, members: ['c'] },
      D: { id: 'D', name: 'Delta', score: 2, members: ['d'] }
    }
  };
};

test('Reconexao: celular que retoma a vaga no meio da partida nao apaga as equipes C e D', () => {
  const { nextRoom, wasExistingSeat } = claimOrRegisterPlayerInRoom(fourTeams(), {
    clientId: 'phone-caio',
    playerName: 'Caio',
    role: 'player',
    roomCode: 'SALA'
  } as any);
  assert.equal(wasExistingSeat, true);
  assert.equal(nextRoom.teams.C?.name, 'Os Caios');
  assert.equal(nextRoom.teams.C?.score, 7);
  assert.deepEqual(nextRoom.teams.C?.members, ['c']);
  assert.equal(nextRoom.teams.D?.score, 2);
  assert.equal(nextRoom.teams.A.score, 3);
});

test('Entrada: com 4 equipes o jogador novo vai para a equipe com menos gente', () => {
  const room = fourTeams();
  // 4 jogadores em A, A, B e C: a equipe D esta vazia
  room.players = [...room.players.filter((p) => p.id !== 'd'), P('a2', 'Alice', 'A')];
  const { nextRoom, claimedPlayer } = claimOrRegisterPlayerInRoom(room, {
    clientId: 'phone-novo',
    playerName: 'Novato',
    role: 'player',
    roomCode: 'SALA'
  } as any);
  assert.equal(claimedPlayer.team, 'D');
  assert.deepEqual(nextRoom.teams.D?.members, ['phone-novo']);
  assert.ok(nextRoom.teams.C);
});
