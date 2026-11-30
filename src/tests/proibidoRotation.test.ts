import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStartedRoundUpdater } from '../app/buildStartedRoundUpdater.ts';
import { getNextProibidoTurnInfo } from '../utils/proibidoRound.ts';
import { createDefaultRoom } from '../utils/roomManager.ts';
import type { GameRoom, Player, TeamId } from '../types/game.ts';

const P = (id: string, team: TeamId): Player =>
  ({ id, name: id.toUpperCase(), avatar: '', color: '#fff', team, isVip: false, score: 0, powerCards: {} as any, connected: true, lastActive: 0 }) as Player;

const cards = [{ palavra_alvo: 'SOL', palavras_proibidas: ['QUENTE', 'DIA', 'LUZ', 'CEU', 'ESTRELA'] }];

function startRound(room: GameRoom): GameRoom {
  return buildStartedRoundUpdater({
    customTimer: 0,
    customMaxRounds: 8,
    customConfigOverride: undefined,
    gameId: 'proibido',
    data: cards,
    currentUserId: 'host',
    effectiveTheme: 'Geral',
    generated: { data: cards, source: 'curated' } as any,
    customTheme: ''
  })(room);
}

const room8 = (): GameRoom => {
  const r = createDefaultRoom('SALA', 'host');
  const ids = ['a1', 'b1', 'a2', 'b2', 'a3', 'b3', 'a4', 'b4'];
  return {
    ...r,
    screen: 'game-setup',
    maxRounds: 8,
    players: ids.map((id) => P(id, id[0] === 'a' ? 'A' : 'B'))
  };
};

test('Proibido com 8 jogadores: em 8 rodadas todos da equipe falam e todos adivinham (antes: so o 1o colega adivinhava)', () => {
  let room = room8();
  const speakers: string[] = [];
  const guessers: string[] = [];
  for (let round = 1; round <= 8; round++) {
    room = startRound({ ...room, roundNumber: round });
    speakers.push(room.proibido!.speakerPlayerId);
    guessers.push(room.proibido!.guesserPlayerId!);
    const spk = room.players.find((p) => p.id === room.proibido!.speakerPlayerId)!;
    const gsr = room.players.find((p) => p.id === room.proibido!.guesserPlayerId)!;
    assert.notEqual(spk.id, gsr.id);
    assert.equal(spk.team, gsr.team, 'adivinhador e da equipe de quem fala');
  }
  assert.equal(new Set(speakers).size, 8);
  assert.equal(new Set(guessers).size, 8);
});

test('Proibido: a previa "proxima rodada" anuncia quem de fato fala na rodada seguinte', () => {
  let room = room8();
  for (let round = 1; round < 8; round++) {
    room = startRound({ ...room, roundNumber: round });
    const preview = getNextProibidoTurnInfo(room);
    const next = startRound({ ...room, roundNumber: round + 1 });
    const name = (id: string) => next.players.find((p) => p.id === id)!.name;
    assert.equal(preview.nextSpeakerName, name(next.proibido!.speakerPlayerId), `rodada ${round + 1}: orador`);
    assert.equal(preview.nextGuesserName, name(next.proibido!.guesserPlayerId!), `rodada ${round + 1}: adivinhador`);
  }
});
