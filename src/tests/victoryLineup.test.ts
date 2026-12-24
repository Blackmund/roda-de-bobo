import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { bodyUrl, lineupOrder, poseFor } from '../app/victory/lineup.ts';
import { AVATAR_ILLUSTRATIONS } from '../utils/avatarCatalog.ts';

test('escalacao: o 1º fica no meio e os outros abrem para os lados', () => {
  assert.deepEqual(lineupOrder([1, 2, 3, 4, 5]), [4, 2, 1, 3, 5]);
  assert.deepEqual(lineupOrder([1, 2]), [2, 1]);
  assert.deepEqual(lineupOrder([1]), [1]);
});

test('escalacao: campeao comemora, ultimo da de ombros, o resto aplaude', () => {
  const e = (rank: number, isWinner = false) => ({ rank, isWinner }) as never;
  assert.equal(poseFor(e(1, true), 4, 4), 'vitoria');
  assert.equal(poseFor(e(2), 4, 4), 'palma');
  assert.equal(poseFor(e(4), 4, 4), 'ombro');
  assert.equal(poseFor(e(2), 2, 2), 'palma', 'com dois, o 2º nao e "o ultimo"');
});

test('escalacao: todo boneco do kit tem corpo inteiro; a colecao original usa o corpo do programa', () => {
  const bonecos = AVATAR_ILLUSTRATIONS.filter((a) => a.id.startsWith('boneco-'));
  assert.equal(bonecos.length, 106);
  for (const b of bonecos) {
    assert.equal(bodyUrl(b.id), `/avatars/corpo/${b.id}.svg`);
    assert.equal(bodyUrl(`static:${b.id}`), `/avatars/corpo/${b.id}.svg`);
    assert.ok(existsSync(`public/avatars/corpo/${b.id}.svg`), b.id);
  }
  assert.equal(bodyUrl('caze'), null);
  assert.equal(bodyUrl(''), null);
  assert.ok(existsSync('public/avatars/corpo/_corpo.svg'));
});
