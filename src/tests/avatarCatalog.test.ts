import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import test from 'node:test';
import { AVATAR_CATEGORIES, AVATAR_ILLUSTRATIONS, DEFAULT_AVATAR, avatarImageUrl } from '../utils/avatarCatalog.ts';
import { normalizeRoomState } from '../utils/normalizeRoomState.ts';
import { claimOrRegisterPlayerInRoom, reconnectPlayerInRoom } from '../utils/partyNetworkEngine.ts';
import { validPlayerAvatar } from '../utils/retroAvatars.ts';
import { createDefaultRoom } from '../utils/roomManager.ts';

test('cada ilustração do catálogo tem um ID exclusivo e um arquivo próprio', () => {
  const ids = AVATAR_ILLUSTRATIONS.map(({ id }) => id);
  assert.ok(ids.length >= 56);
  assert.equal(new Set(ids).size, ids.length);
  for (const avatar of AVATAR_ILLUSTRATIONS) {
    assert.match(avatar.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(avatar.name.trim());
    assert.ok(AVATAR_CATEGORIES.some(({ id }) => id === avatar.category));
    assert.equal(validPlayerAvatar(avatar.id), avatar.id);
    const file = new URL(`../../public${avatarImageUrl(avatar)}`, import.meta.url);
    assert.ok(statSync(file).size > 0);
  }
});

test('reentrada e reconexão mantêm o avatar da vaga quando não há uma nova escolha válida', () => {
  const room = createDefaultRoom('SALA', 'host');
  const request = { clientId: 'celular-ana', playerName: 'Ana', roomCode: room.roomId, role: 'player' as const };
  const avatar = AVATAR_ILLUSTRATIONS[0].id;
  const { nextRoom, claimedPlayer } = claimOrRegisterPlayerInRoom(room, { ...request, avatar });
  assert.equal(claimedPlayer.avatar, avatar);
  const reconnect = reconnectPlayerInRoom(nextRoom, request.clientId, claimedPlayer.id);
  assert.equal(reconnect.player?.avatar, avatar);
  for (const requested of [undefined, 'avatar-inexistente', 'https://example.test/foto.webp']) {
    const joined = claimOrRegisterPlayerInRoom(reconnect.nextRoom, { ...request, avatar: requested });
    assert.equal(joined.claimedPlayer.avatar, avatar);
    assert.equal(joined.claimedPlayer.id, claimedPlayer.id);
    assert.equal(joined.claimedPlayer.team, claimedPlayer.team);
    assert.equal(joined.nextRoom.players.length, 1);
  }
  const reset = claimOrRegisterPlayerInRoom(nextRoom, { ...request, avatar: DEFAULT_AVATAR });
  assert.equal(reset.claimedPlayer.avatar, DEFAULT_AVATAR);
});

test('salas antigas usam as iniciais e aceitam valores históricos do catálogo', () => {
  const room = normalizeRoomState({
    roomId: 'SALA',
    players: [
      { id: 'a', name: 'Ana' },
      { id: 'b', name: 'Beto', avatar: '../fora-do-catalogo' },
      { id: 'c', name: 'Caio', avatar: '🦊' }
    ]
  });
  assert.deepEqual(room?.players.map(({ avatar }) => avatar), [DEFAULT_AVATAR, DEFAULT_AVATAR, '🦊']);
});
