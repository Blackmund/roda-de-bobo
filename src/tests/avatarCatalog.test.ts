import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AVATAR_CATEGORIES, AVATAR_ILLUSTRATIONS, DEFAULT_AVATAR, avatarImageUrl, getAvatarIllustration } from '../utils/avatarCatalog.ts';
import { freeAvatarForSeat, pickStarterAvatar } from '../utils/avatarChoice.ts';
import { normalizeRoomState } from '../utils/normalizeRoomState.ts';
import { claimOrRegisterPlayerInRoom, reconnectPlayerInRoom } from '../utils/partyNetworkEngine.ts';
import { validPlayerAvatar } from '../utils/retroAvatars.ts';
import { createDefaultRoom } from '../utils/roomManager.ts';

test('cada ilustração do catálogo tem um ID exclusivo e um arquivo próprio', () => {
  const ids = AVATAR_ILLUSTRATIONS.map(({ id }) => id);
  assert.equal(ids.length, 170);
  assert.equal(new Set(ids).size, ids.length);
  for (const avatar of AVATAR_ILLUSTRATIONS) {
    assert.match(avatar.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(avatar.name.trim());
    assert.ok(AVATAR_CATEGORIES.some(({ id }) => id === avatar.category));
    assert.equal(validPlayerAvatar(avatar.id), avatar.id);
    assert.equal(validPlayerAvatar(`static:${avatar.id}`), `static:${avatar.id}`);
    assert.equal(getAvatarIllustration(`static:${avatar.id}`)?.id, avatar.id);
    const svg = new URL(`../../public${avatarImageUrl(avatar)}`, import.meta.url);
    assert.match(readFileSync(svg, 'utf8'), /@keyframes/);
    const webp = new URL(`../../public${avatarImageUrl(avatar, 'static')}`, import.meta.url);
    assert.equal(readFileSync(webp).subarray(8, 12).toString(), 'WEBP');
  }
});

test('os bonecos somam à galeria sem tirar ninguém da coleção original', () => {
  const bonecos = AVATAR_ILLUSTRATIONS.filter(({ id }) => id.startsWith('boneco-'));
  assert.equal(bonecos.length, 106);
  assert.equal(AVATAR_ILLUSTRATIONS.length - bonecos.length, 64);
  assert.equal(new Set(AVATAR_ILLUSTRATIONS.map(({ name }) => name.toLowerCase())).size, AVATAR_ILLUSTRATIONS.length);
  for (const { id } of AVATAR_CATEGORIES) assert.ok(AVATAR_ILLUSTRATIONS.some(({ category }) => category === id), id);
  for (const boneco of bonecos) {
    assert.match(boneco.category, /^bonecos-/);
    const svg = readFileSync(new URL(`../../public${avatarImageUrl(boneco)}`, import.meta.url), 'utf8');
    // sem movimento para quem pede menos movimento, e sem nada buscado fora do arquivo
    assert.match(svg, /@media \(prefers-reduced-motion:no-preference\)/);
    assert.doesNotMatch(svg, /href=|url\((?!#)|<script/);
    const nomes = [...svg.matchAll(/animation:([\w-]+) /g)].map((m) => m[1]);
    assert.ok(nomes.length >= 2, boneco.id);
    for (const nome of nomes) assert.ok(svg.includes(`@keyframes ${nome}{`), `${boneco.id}: ${nome}`);
  }
});

test('o sorteio trata os formatos estático e animado como o mesmo personagem', () => {
  const [first, second] = AVATAR_ILLUSTRATIONS;
  const players = [{ id: 'ana', avatar: `static:${first.id}` }];
  assert.equal(pickStarterAvatar(players, { last: first.id, random: () => 0 }), second.id);
  assert.equal(freeAvatarForSeat(players, undefined, first.id, () => 0), second.id);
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
