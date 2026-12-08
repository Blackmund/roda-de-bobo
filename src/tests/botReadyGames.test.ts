import test from 'node:test';
import assert from 'node:assert/strict';
import { BOT_READY_GAMES } from '../ai/registry.ts';
import { BOT_READY_GAME_IDS } from '../ai/botReadyGames.ts';

test('lista fixa de jogos com bot bate com os adaptadores registrados', () => {
  assert.deepEqual([...BOT_READY_GAME_IDS].sort(), [...BOT_READY_GAMES].sort());
});
