import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPVMatchWinner } from '../app/pvMatchWinner.ts';
import type { GameRoom, Player, TeamId } from '../types/game.ts';

const P = (id: string, team: TeamId): Player =>
  ({ id, name: id.toUpperCase(), avatar: '', color: '#fff', team, isVip: false, score: 0, powerCards: {} as any, connected: true, lastActive: 0 }) as Player;

const room = (): GameRoom =>
  ({
    roomId: 'X',
    hostId: 'h',
    screen: 'playing',
    activeGame: 'perguntas-e-verdades',
    teamCount: 4,
    customConfig: { teamCount: 4 },
    roundNumber: 1,
    maxRounds: 1,
    players: [P('a', 'A'), P('b', 'B'), P('c', 'C'), P('d', 'D')],
    teams: {
      A: { id: 'A', name: 'Alfa', score: 0, members: ['a'] },
      B: { id: 'B', name: 'Bravo', score: 0, members: ['b'] },
      C: { id: 'C', name: 'Charlie', score: 0, members: ['c'] },
      D: { id: 'D', name: 'Delta', score: 0, members: ['d'] }
    },
    sessionStats: {
      totalMatches: 2,
      victoriesA: 1,
      victoriesB: 0,
      victoriesC: 1,
      victoriesD: 0,
      totalPointsA: 100,
      totalPointsB: 0,
      totalPointsC: 100,
      totalPointsD: 0,
      history: []
    },
    perguntasEVerdades: { phase: 'TRUTH', auctionRound: 3, matchRoundNumber: 1, roundWinsByPlayer: {} } as any,
    roundLog: []
  }) as unknown as GameRoom;

test('Perguntas e Verdades: vencedor da equipe C leva os pontos; a vitoria e do jogador, nao da equipe', () => {
  const out = applyPVMatchWinner(room(), 'c', 'Verdade completa', 1000);
  assert.equal(out.screen, 'game-over');
  assert.equal(out.teams.C?.score, 100);
  assert.equal(out.teams.A.score, 0);
  const h = out.sessionStats.history.at(-1)!;
  assert.equal(h.winnerTeam, 'C');
  assert.equal(h.scoreC, 100);
  // jogo individual: a vitoria fica com o jogador (winnerPlayerIds) e nao soma vitoria de equipe
  assert.deepEqual(h.winnerPlayerIds, ['c']);
  assert.equal(h.scoring, 'individual');
  assert.equal(out.sessionStats.victoriesC, 1);
  assert.equal(out.players.find((p) => p.id === 'c')!.score, 100);
});

test('Perguntas e Verdades: o fim da partida mantem as equipes C e D e as estatisticas delas na sessao', () => {
  const out = applyPVMatchWinner(room(), 'a', 'Verdade completa', 1000);
  assert.ok(out.teams.C, 'equipe C sumiu');
  assert.ok(out.teams.D, 'equipe D sumiu');
  assert.equal(out.teams.C?.name, 'Charlie');
  assert.equal(out.sessionStats.victoriesA, 1);
  assert.equal(out.sessionStats.victoriesC, 1);
  assert.equal(out.sessionStats.totalPointsC, 100);
  assert.equal(out.sessionStats.totalMatches, 3);
  assert.equal(out.perguntasEVerdades?.phase, 'FINISHED');
  assert.equal(out.perguntasEVerdades?.winnerPlayerId, 'a');
});
