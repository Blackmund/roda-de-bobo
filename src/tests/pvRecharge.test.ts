import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRoundEndTokenRecharge } from '../utils/perguntasEVerdadesEngine.ts';

test('PV: recarga de +2 so para quem esta na partida', () => {
  const tokens = { a: 3, b: 10, espectador: 4 };
  const r = applyRoundEndTokenRecharge(tokens, { a: true, b: false, espectador: true }, 2, ['a', 'b']);
  assert.deepEqual(r.updatedTokens, { a: 5, b: 12, espectador: 4 });
  assert.equal(r.updatedAlertLights.espectador, true, 'luz do espectador nao muda');
  // sem lista: comportamento antigo (todos)
  assert.deepEqual(applyRoundEndTokenRecharge(tokens, {}, 2).updatedTokens, { a: 5, b: 12, espectador: 6 });
});
