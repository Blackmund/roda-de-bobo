import assert from 'node:assert/strict';
import test from 'node:test';
import { AVATAR_ILLUSTRATIONS } from '../utils/avatarCatalog.ts';
import { acceptRemoteAvatarRequest, applyAvatarRequest, avatarChangeMessage, canChangeAvatarNow, freeAvatarForSeat, isBetweenRounds, pickStarterAvatar, withPlayerAvatar } from '../utils/avatarChoice.ts';
import { claimOrRegisterPlayerInRoom } from '../utils/partyNetworkEngine.ts';
import { JOIN_COPY } from '../components/joinCopy.ts';
import { createDefaultRoom } from '../utils/roomManager.ts';
import type { GameRoom, Player } from '../types/game.ts';

const ids = AVATAR_ILLUSTRATIONS.map((item) => item.id);

test('quem entra recebe o último avatar que usou, se ninguém da sala estiver com ele', () => {
  assert.equal(pickStarterAvatar([], { last: ids[3] }), ids[3]);
});

test('o último avatar usado é trocado por outro sorteado quando alguém da sala já está com ele', () => {
  const picked = pickStarterAvatar([{ avatar: ids[3] }], { last: ids[3], random: () => 0 });
  assert.notEqual(picked, ids[3]);
  assert.ok(ids.includes(picked));
});

test('o sorteio nunca entrega um avatar que já está na sala', () => {
  const players = ids.slice(0, ids.length - 1).map((avatar) => ({ avatar }));
  for (const r of [0, 0.4, 0.99]) {
    assert.equal(pickStarterAvatar(players, { last: '', random: () => r }), ids[ids.length - 1]);
  }
});

test('o sorteio ignora o último avatar quando ele não é uma ilustração (iniciais ou emoji antigo)', () => {
  assert.ok(ids.includes(pickStarterAvatar([], { last: 'initials', random: () => 0.5 })));
  assert.ok(ids.includes(pickStarterAvatar([], { last: '👾', random: () => 0.5 })));
});

test('com todos os avatares em uso, o sorteio ainda entrega uma ilustração', () => {
  const players = ids.map((avatar) => ({ avatar }));
  assert.ok(ids.includes(pickStarterAvatar(players, { last: '', random: () => 0.2 })));
});

test('trocar o avatar mexe só no jogador e só no avatar', () => {
  const room = createDefaultRoom('ABC123', 'host');
  const players = [
    { id: 'a', name: 'Ana', avatar: ids[0], team: 'A' },
    { id: 'b', name: 'Beto', avatar: ids[1], team: 'B' }
  ] as Player[];
  const next = withPlayerAvatar({ ...room, players }, 'b', ids[5]);
  assert.equal(next.players[0], players[0]);
  assert.equal(next.players[1].avatar, ids[5]);
  assert.equal(next.players[1].name, 'Beto');
  assert.equal(next.screen, room.screen);
});

test('só dá para trocar o avatar com o placar da rodada na tela, nunca com a rodada rolando', () => {
  const base = { ...createDefaultRoom('ABC123', 'host'), screen: 'playing' } as GameRoom;
  const des = (phase: string) => ({ ...base, activeGame: 'desembola', desembola: { phase } }) as unknown as GameRoom;
  assert.equal(isBetweenRounds(des('playing')), false);
  assert.equal(isBetweenRounds(des('judging')), false);
  assert.equal(isBetweenRounds(des('reveal')), true);

  const limite = (phase: string) => ({ ...base, activeGame: 'limite', limite: { phase } }) as unknown as GameRoom;
  assert.equal(isBetweenRounds(limite('SECRET_GUESS')), false);
  assert.equal(isBetweenRounds(limite('SCORING')), true);

  assert.equal(isBetweenRounds({ ...des('reveal'), screen: 'lobby' }), false);
  const outro = { ...base, activeGame: 'com-terra', comTerra: { phase: 'SUMMARY' } } as unknown as GameRoom;
  assert.equal(isBetweenRounds(outro), false, 'jogo sem fim de rodada mapeado não libera a troca');
});

test('o aviso da TV diz o nome do avatar novo', () => {
  const item = AVATAR_ILLUSTRATIONS[0];
  assert.equal(avatarChangeMessage('Beto', item.id), `Beto virou ${item.name}`);
  assert.equal(avatarChangeMessage('Beto', 'initials'), 'Beto trocou de avatar');
});

test('o pedido de troca do celular só vale para o lugar desse celular', () => {
  const room = {
    ...createDefaultRoom('ABC123', 'host'),
    players: [
      { id: 'a', name: 'Ana', avatar: ids[0], team: 'A', deviceClientId: 'cel-ana' },
      { id: 'b', name: 'Beto', avatar: ids[1], team: 'B', deviceClientId: 'cel-beto' }
    ] as Player[]
  };
  assert.equal(applyAvatarRequest(room, 'a', 'cel-ana', ids[7]).players[0].avatar, ids[7]);
  assert.equal(applyAvatarRequest(room, 'a', 'cel-beto', ids[7]), room, 'celular de outro jogador');
  assert.equal(applyAvatarRequest(room, 'z', 'cel-ana', ids[7]), room, 'jogador que não está na sala');
  assert.equal(applyAvatarRequest(room, 'a', 'cel-ana', ids[0]), room, 'mesmo avatar não republica a sala');
  assert.equal(applyAvatarRequest(room, 'b', undefined, ids[9]).players[1].avatar, ids[9], 'troca feita no próprio aparelho');
});

test('entrada por código: a TV não deixa o lugar novo repetir o avatar de quem já está na sala', () => {
  const room = createDefaultRoom('ABC123', 'host');
  const ana = claimOrRegisterPlayerInRoom(room, { clientId: 'cel-ana', playerName: 'Ana', role: 'player', roomCode: 'ABC123', avatar: 'tapete-do-estadio' } as any).nextRoom;
  assert.equal(ana.players.find((p) => p.name === 'Ana')?.avatar, 'tapete-do-estadio');
  const bia = claimOrRegisterPlayerInRoom(ana, { clientId: 'cel-bia', playerName: 'Bia', role: 'player', roomCode: 'ABC123', avatar: 'tapete-do-estadio' } as any).nextRoom;
  const biaAvatar = bia.players.find((p) => p.name === 'Bia')?.avatar;
  assert.notEqual(biaAvatar, 'tapete-do-estadio');
  assert.ok(ids.includes(biaAvatar!), 'Bia continua com uma ilustração');
  // o celular repete o mesmo pedido de entrada: a Bia continua com a figura que a TV deu
  const repetido = claimOrRegisterPlayerInRoom(bia, { clientId: 'cel-bia', playerName: 'Bia', role: 'player', roomCode: 'ABC123', avatar: 'tapete-do-estadio' } as any).nextRoom;
  assert.equal(repetido.players.find((p) => p.name === 'Bia')?.avatar, biaAvatar);
  assert.equal(repetido.players.find((p) => p.name === 'Ana')?.avatar, 'tapete-do-estadio');
  // o mesmo celular voltando mantém a figura dele
  const volta = claimOrRegisterPlayerInRoom(bia, { clientId: 'cel-ana', playerName: 'Ana', role: 'player', roomCode: 'ABC123', avatar: 'tapete-do-estadio' } as any).nextRoom;
  assert.equal(volta.players.find((p) => p.name === 'Ana')?.avatar, 'tapete-do-estadio');
});

test('avatar livre e iniciais passam sem troca na entrada', () => {
  const ana = { id: 'a', avatar: ids[0] };
  assert.equal(freeAvatarForSeat([ana], undefined, ids[1]), ids[1]);
  assert.equal(freeAvatarForSeat([{ id: 'a', avatar: 'initials' }], undefined, 'initials'), 'initials');
  assert.notEqual(freeAvatarForSeat([ana], undefined, ids[0], () => 0), ids[0]);
  // o próprio lugar pedindo a figura que já tem não conta como repetida
  assert.equal(freeAvatarForSeat([ana], ana, ids[0]), ids[0]);
  // lugar que já tem figura livre fica com ela quando pede a de outra pessoa
  const bia = { id: 'b', avatar: ids[4] };
  assert.equal(freeAvatarForSeat([ana, bia], bia, ids[0]), ids[4]);
});

test('a TV recusa SET_AVATAR com a rodada rolando ou sem o aparelho do dono do lugar', () => {
  const players = [
    { id: 'a', name: 'Ana', avatar: ids[0], team: 'A', deviceClientId: 'cel-ana' },
    { id: 'b', name: 'Beto', avatar: ids[1], team: 'B', deviceClientId: 'cel-beto' }
  ] as Player[];
  const lobby = { ...createDefaultRoom('ABC123', 'host'), players } as GameRoom;
  const des = (phase: string) => ({ ...lobby, screen: 'playing', activeGame: 'desembola', desembola: { phase } }) as unknown as GameRoom;
  const fim = { ...lobby, screen: 'game-over' } as GameRoom;

  assert.equal(canChangeAvatarNow(lobby), true);
  assert.equal(canChangeAvatarNow(fim), true);
  assert.equal(canChangeAvatarNow(des('reveal')), true);
  assert.equal(canChangeAvatarNow(des('playing')), false);

  assert.equal(acceptRemoteAvatarRequest(lobby, 'a', 'cel-ana', ids[7]).players[0].avatar, ids[7], 'lobby');
  assert.equal(acceptRemoteAvatarRequest(des('reveal'), 'a', 'cel-ana', ids[7]).players[0].avatar, ids[7], 'entre rodadas');
  assert.equal(acceptRemoteAvatarRequest(fim, 'a', 'cel-ana', ids[7]).players[0].avatar, ids[7], 'fim da partida');
  const rolando = des('playing');
  assert.equal(acceptRemoteAvatarRequest(rolando, 'a', 'cel-ana', ids[7]), rolando, 'rodada rolando');
  assert.equal(acceptRemoteAvatarRequest(lobby, 'a', 'cel-beto', ids[7]), lobby, 'aparelho de outro jogador');
  assert.equal(acceptRemoteAvatarRequest(lobby, 'a', undefined, ids[7]), lobby, 'pedido sem aparelho');
});

test('o campo do nome tem uma dica curta, que cabe em 360 px ao lado da figura', () => {
  assert.ok(JOIN_COPY.namePlaceholder.length <= 16, JOIN_COPY.namePlaceholder);
});
