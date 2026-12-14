import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AVATAR_CATEGORIES, AVATAR_ILLUSTRATIONS, DEFAULT_AVATAR, avatarImageUrl, avatarValue, getAvatarIllustration } from '../utils/avatarCatalog.ts';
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
    assert.match(file.pathname, /\.svg$/);
    const svg = readFileSync(file, 'utf8');
    assert.match(svg, /<svg .*viewBox="0 0 200 200"/);
    assert.doesNotMatch(svg, /<image|<script|data:image/);
    assert.match(svg, /class="head"/);
    const staticKey = avatarValue(avatar.id, 'static');
    const still = getAvatarIllustration(staticKey);
    assert.equal(validPlayerAvatar(staticKey), staticKey);
    assert.equal(still?.id, avatar.id);
    assert.ok(still && still.format === 'static');
    const webp = readFileSync(new URL(`../../public${avatarImageUrl(still)}`, import.meta.url));
    assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
    assert.ok(!webp.includes('ANMF'));
    assert.match(svg, /class="(eyes|accent)"/);
    assert.match(svg, /prefers-reduced-motion:\s*no-preference/);
    // Além do movimento do corpo, pelo menos um detalhe tem seu próprio ciclo.
    const movements = new Set(Array.from(svg.matchAll(/animation:\s*([\w-]+)/g), match => match[1]));
    movements.delete('none');
    for (const movement of ['breathe', 'act', 'parallax']) {
      assert.ok(movements.has(movement), avatar.id + ' / ' + movement);
    }
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, avatar.id);
    for (const [, ref] of svg.matchAll(/(?:url\(#|xlink:href="#)([\w-]+)/g)) {
      assert.ok(ids.includes(ref), avatar.id + ' / #' + ref);
    }
    if (avatar.category === 'bancada') {
      const details: Record<string, string[]> = {
        caze: ['leftPalm', 'rightPalm', 'jaw'],
        donan: ['point'],
        lff: ['mic', 'jaw'],
        'igor-rodrigues': ['visor'],
        beltrao: ['card', 'jaw'],
        'chico-moedas': ['flick', 'toss']
      };
      for (const layer of details[avatar.id] ?? []) {
        assert.ok(movements.has(layer), avatar.id + ' / ' + layer);
        assert.ok(svg.includes('class="' + (layer === 'toss' ? 'accent' : layer) + '"'));
      }
    }
    if (avatar.id === 'chico-moedas') {
      assert.match(svg, /class="coin"/);
      assert.match(svg, /@keyframes toss/);
      assert.match(svg, /@keyframes flip/);
    } else if (avatar.category === 'bancada') {
      assert.match(svg, /class="wink"/);
      assert.match(svg, /class="pupil"/);
      assert.ok(movements.has('wink') && movements.has('glance'), avatar.id);
    }
    assert.match(svg, /@keyframes breathe/);
    assert.match(svg, /#still:target/);
  }
});

test('reentrada e reconexão mantêm o avatar da vaga quando não há uma nova escolha válida', () => {
  const room = createDefaultRoom('SALA', 'host');
  const request = { clientId: 'celular-ana', playerName: 'Ana', roomCode: room.roomId, role: 'player' as const };
  const avatar = avatarValue(AVATAR_ILLUSTRATIONS[0].id, 'static');
  const { nextRoom, claimedPlayer } = claimOrRegisterPlayerInRoom(room, { ...request, avatar });
  assert.equal(claimedPlayer.avatar, avatar);
  const reconnect = reconnectPlayerInRoom(nextRoom, request.clientId, claimedPlayer.id);
  assert.equal(reconnect.player?.avatar, avatar);
  for (const requested of [undefined, 'avatar-inexistente', 'static:initials', 'static:../fora', 'static:static:caze', 'https://example.test/foto.webp']) {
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
