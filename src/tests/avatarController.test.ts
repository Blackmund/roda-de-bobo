import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, useState } from 'react';
import { mount, player, resetDevice, roomWith, run } from './domHarness.ts';
import { ScreenMobileController } from '../components/controller/ScreenMobileController.tsx';
import { LeaderboardRanking } from '../components/LeaderboardRanking.tsx';

test('o controle troca apenas o próprio retrato e o ranking acompanha a seleção', async () => {
  resetDevice();
  function Lobby() {
    const [room, setRoom] = useState(() => roomWith({
      players: [player('Ana', { avatar: 'donan' }), player('Beto', { avatar: 'caze' })]
    }));
    return createElement('div', null,
      createElement(ScreenMobileController, {
        room, player: room.players[1], role: 'player',
        onChangeRole() {}, onSyncState() {}, onLeaveOrSwitchPlayer() {}, onBuzzReady() {},
        onUpdateRoom: setRoom
      }),
      createElement(LeaderboardRanking, { players: room.players })
    );
  }

  const { container, unmount } = await mount(createElement(Lobby), false);
  const button = (id: string) => {
    const element = container.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
    assert.ok(element, id);
    return element;
  };
  const ranking = container.querySelector('[data-testid="leaderboard-ranking-table"]')!;
  const profile = button('mobile-controller-avatar-btn');
  try {
    await run(() => profile.click());
    const chico = button('retro-avatar-picker-option-chico-moedas');
    await run(() => chico.click());
    assert.equal(chico.getAttribute('aria-pressed'), 'true');
    assert.ok(profile.querySelector('img[src="/avatars/chico-moedas.svg"]'));
    assert.equal(
      profile.querySelector('source[media="(prefers-reduced-motion: reduce)"]')?.getAttribute('srcset'),
      '/avatars/static/chico-moedas.webp'
    );
    await run(() => button('retro-avatar-picker-format-static').click());
    assert.equal(profile.querySelector('source'), null);
    assert.ok(ranking.querySelector('img[src="/avatars/static/chico-moedas.webp"]'));
    await run(() => button('retro-avatar-picker-option-igor-rodrigues').click());
    assert.equal(button('retro-avatar-picker-format-animated').textContent?.trim(), 'Animado');
    await run(() => button('retro-avatar-picker-format-animated').click());
    assert.ok(profile.querySelector('img[src="/avatars/igor-rodrigues.svg"]'));
    await run(() => button('retro-avatar-picker-tab-mascotes').click());
    const choice = button('retro-avatar-picker-option-capivara-da-sala');
    await run(() => choice.click());
    assert.equal(choice.getAttribute('aria-pressed'), 'true');
    assert.ok(profile.querySelector('img[src="/avatars/capivara-da-sala.svg"]'));
    assert.ok(ranking.querySelector('[data-avatar-id="capivara-da-sala"]'));
    assert.ok(ranking.querySelector('[data-avatar-id="donan"]'));
    await run(() => button('retro-avatar-picker-format-static').click());
    assert.equal(choice.getAttribute('aria-pressed'), 'true');
    assert.ok(profile.querySelector('img[src="/avatars/static/capivara-da-sala.webp"]'));
    assert.ok(ranking.querySelector('img[src="/avatars/static/capivara-da-sala.webp"]'));
    assert.ok(ranking.querySelector('img[src="/avatars/donan.svg"]'));
    await run(() => button('retro-avatar-picker-option-tatu-porteiro').click());
    assert.ok(profile.querySelector('img[src="/avatars/static/tatu-porteiro.webp"]'));
    await run(() => button('retro-avatar-picker-format-animated').click());
    assert.ok(ranking.querySelector('img[src="/avatars/tatu-porteiro.svg"]'));
    await run(() => button('retro-avatar-picker-option-initials').click());
    assert.equal(profile.textContent, 'BE');
    assert.equal(ranking.querySelector('[data-avatar-id="tatu-porteiro"]'), null);
    assert.ok(ranking.querySelector('[data-avatar-id="donan"]'));
  } finally {
    await unmount();
  }
});
