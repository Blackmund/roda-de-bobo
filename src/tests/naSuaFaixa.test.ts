import assert from 'node:assert/strict';
import test from 'node:test';
import { FAIXA_CARDS, drawFaixaCard } from '../data/naSuaFaixaBank';
import type { GameRoom } from '../types/game';
import { mergeConcurrentSubmissions } from '../utils/concurrentSubmissions';
import {
  buildFaixaState, cancelFaixaRound, chooseFaixaSide, faixaScore, faixaTurn, guessFaixa,
  publicFaixaRoom, requestFaixaReveal, revealFaixa, updateFaixa
} from '../utils/naSuaFaixaEngine';
import { revealSavedFaixaLine, saveFaixaLine } from '../utils/naSuaFaixaSecret';
import { saveRoomStateToStorage } from '../utils/sessionRoomStorage';

const ids = ['alvo', 'a', 'b'];
const build = () => buildFaixaState(FAIXA_CARDS[0], ids, 1);
const roomWith = (round: ReturnType<typeof build>) => ({
  roomId: 'TEST', roundNumber: 1, screen: 'playing', activeGame: 'na-sua-faixa', naSuaFaixa: round
} as GameRoom);

test('as barras pontuam dentro e nos extremos da faixa contínua', () => {
  assert.equal(faixaScore(283, { start: 3, value: 1 }), 1);
  assert.equal(faixaScore(284, { start: 3, value: 1 }), 0);
  assert.equal(faixaScore(359, { start: 150, value: 2 }), 2);
  assert.equal(faixaScore(1000, { start: 860, value: 3 }), 3);
  assert.equal(faixaScore(1000, { start: 861, value: 3 }), 0);
  assert.equal(faixaScore(99, { start: 40.5, value: 3 }), 0);
});

test('escolha de lado, segredo, ordem horária, tela fechada e revelação', () => {
  const initial = build();
  assert.equal(chooseFaixaSide(initial, 'a', 0), initial);
  assert.equal(chooseFaixaSide(initial, 'alvo', 2), initial);
  const selected = chooseFaixaSide(initial, 'alvo', 1);
  assert.equal(saveFaixaLine(selected, 'alvo', 1001), selected);
  const covered = saveFaixaLine(selected, 'alvo', 613);
  assert.ok(!Object.hasOwn(covered, 'answer'));
  assert.equal(faixaTurn(covered), 'a');
  assert.equal(revealSavedFaixaLine(covered, 'alvo'), covered);
  assert.equal(guessFaixa(covered, 'b', { start: 525, value: 3 }), covered);
  const afterA = guessFaixa(covered, 'a', { start: 525, value: 3 });
  assert.equal(faixaTurn(afterA), 'b');
  assert.equal(requestFaixaReveal(afterA), afterA);
  const ready = guessFaixa(afterA, 'b', { start: 420, value: 2 });
  assert.equal(ready.phase, 'COVERED');
  const requested = requestFaixaReveal(ready);
  assert.ok(!JSON.stringify(requested).includes('"answer"'));
  assert.equal(revealSavedFaixaLine(requested, 'a'), requested);
  const result = revealSavedFaixaLine(requested, 'alvo');
  assert.equal(result.answer, 613);
  assert.deepEqual(result.pointsAwarded, { a: 3, b: 2 });
  assert.equal(revealFaixa(result, 'alvo', 750), result);
});

test('estado público, persistência e mensagens antigas não vazam nem reabrem a rodada', () => {
  const initial = build();
  const selected = chooseFaixaSide(initial, 'alvo', 0);
  const guessing = saveFaixaLine(selected, 'alvo', 780);
  const afterA = guessFaixa(guessing, 'a', { start: 600, value: 2 });
  const afterB = guessFaixa(afterA, 'b', { start: 400, value: 1 });
  const result = cancelFaixaRound(afterB);
  assert.equal(mergeConcurrentSubmissions(roomWith(afterA), roomWith(guessing)).naSuaFaixa, afterA);
  assert.equal(mergeConcurrentSubmissions(roomWith(result), roomWith(afterB)).naSuaFaixa, result);
  assert.equal(updateFaixa(roomWith(afterB), 'other-round', cancelFaixaRound).naSuaFaixa, afterB);
  const injected = roomWith({ ...guessing, answer: 780 });
  assert.ok(!Object.hasOwn(publicFaixaRoom(injected).naSuaFaixa!, 'answer'));
  let saved = '';
  saveRoomStateToStorage(injected, { setItem: (_key, raw) => { saved = raw; } });
  assert.ok(!Object.hasOwn(JSON.parse(saved).naSuaFaixa, 'answer'));
  const legacy = { ...injected, naSuaFaixa: { ...injected.naSuaFaixa!, rulesVersion: undefined } } as unknown as GameRoom;
  assert.equal(publicFaixaRoom(legacy).screen, 'lobby');
  assert.equal(publicFaixaRoom(legacy).naSuaFaixa, undefined);
});

test('o banco traz duas faces com cinco respostas e prioriza cartas inéditas', () => {
  for (const card of FAIXA_CARDS) {
    assert.equal(card.faces.length, 2);
    for (const face of card.faces) assert.equal(new Set(face.respostas).size, 5);
  }
  const used = FAIXA_CARDS.slice(0, -1).map((card) => card.id);
  const history = FAIXA_CARDS.map((card) => 'faixa:' + card.id);
  assert.equal(drawFaixaCard(history, used).id, FAIXA_CARDS.at(-1)!.id);
});
