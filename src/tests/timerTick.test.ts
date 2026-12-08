import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTimerPatch, applyTimerTickToState, sameRoomContent, timerOnlyPatch } from '../utils/timerTick.ts';
import type { GameRoom } from '../types/game.ts';

const base = {
  roomId: 'ABC234',
  lastUpdated: 1000,
  screen: 'playing',
  players: [{ id: 'a', name: 'Ana', score: 0 }],
  mimica: { phase: 'PLAYING', timerSeconds: 60, timerActive: true, words: ['x', 'y'] }
} as unknown as GameRoom;

const tickOf = (s: GameRoom, sec: number, ts: number) =>
  ({ ...s, lastUpdated: ts, mimica: { ...(s as any).mimica, timerSeconds: sec } }) as GameRoom;

test('timerOnlyPatch: so o cronometro mudou vira patch pequeno', () => {
  const next = tickOf(base, 59, 1001);
  assert.deepEqual(timerOnlyPatch(base, next), [[['mimica', 'timerSeconds'], 59]]);
  assert.ok(JSON.stringify(timerOnlyPatch(base, next)).length < 60);
});

test('timerOnlyPatch: qualquer outra mudanca publica a sala inteira', () => {
  const placar = { ...tickOf(base, 59, 1001), players: [{ id: 'a', name: 'Ana', score: 1 }] } as unknown as GameRoom;
  assert.equal(timerOnlyPatch(base, placar), null);
  const fim = { ...base, mimica: { ...(base as any).mimica, timerSeconds: 0, timerActive: false } } as unknown as GameRoom;
  assert.equal(timerOnlyPatch(base, fim), null, 'timerActive mudou: publica tudo');
  assert.equal(timerOnlyPatch(base, { ...base, lastUpdated: 2000 }), null, 'sem mudanca de cronometro nao ha patch');
});

test('applyTimerTickToState: aplica sobre a base, ignora atrasado e pede sync quando falta a base', () => {
  const t1 = applyTimerTickToState(base, { baseTs: 1000, lastUpdated: 1001, patch: [[['mimica', 'timerSeconds'], 59]] });
  assert.equal(t1.kind, 'applied');
  const s1 = (t1 as any).state as GameRoom;
  assert.equal((s1 as any).mimica.timerSeconds, 59);
  assert.equal(s1.lastUpdated, 1001);
  assert.deepEqual((s1 as any).mimica.words, ['x', 'y']);
  assert.equal((base as any).mimica.timerSeconds, 60, 'nao muta o estado de origem');
  // o seguinte encadeia sobre o tick anterior
  assert.equal(applyTimerTickToState(s1, { baseTs: 1001, lastUpdated: 1002, patch: [[['mimica', 'timerSeconds'], 58]] }).kind, 'applied');
  assert.equal(applyTimerTickToState(s1, { baseTs: 1000, lastUpdated: 1002, patch: [[['mimica', 'timerSeconds'], 58]] }).kind, 'needs-sync');
  // atrasado
  assert.equal(applyTimerTickToState(s1, { baseTs: 1000, lastUpdated: 1001, patch: [[['mimica', 'timerSeconds'], 59]] }).kind, 'stale');
  // o celular perdeu a sala completa mais nova
  assert.equal(applyTimerTickToState(base, { baseTs: 1500, lastUpdated: 1501, patch: [[['mimica', 'timerSeconds'], 10]] }).kind, 'needs-sync');
  // caminho que nao existe (outro jogo) ou campo que nao e de cronometro
  assert.equal(applyTimerPatch(base, [[['duvido', 'timerSeconds'], 3]]), null);
  assert.equal(applyTimerPatch(base, [[['players', '0', 'score'], 9]]), null);
});

import { limitRoomGrowth, MAX_HISTORY_ENTRIES, MAX_USED_SIGNATURES, MAX_PV_QUESTION_HISTORY } from '../utils/limitRoomGrowth.ts';

test('limitRoomGrowth: historico, assinaturas e perguntas do PV param de crescer, contadores ficam', () => {
  const history = Array.from({ length: 40 }, (_, i) => ({ id: `h${i}`, roundLog: [{ roundNumber: 1 }] }));
  const room = {
    ...base,
    sessionStats: { totalMatches: 40, victoriesA: 25, victoriesB: 15, totalPointsA: 1, totalPointsB: 2, history },
    usedRoundSignatures: Array.from({ length: 500 }, (_, i) => `s${i}`),
    perguntasEVerdades: { questionHistory: Array.from({ length: 200 }, (_, i) => ({ id: `q${199 - i}` })) }
  } as unknown as GameRoom;
  const out = limitRoomGrowth(room) as any;
  assert.equal(out.sessionStats.history.length, MAX_HISTORY_ENTRIES);
  assert.equal(out.sessionStats.history.at(-1).id, 'h39', 'fica a mais nova');
  assert.equal(out.sessionStats.totalMatches, 40);
  assert.equal(out.sessionStats.history.filter((h: any) => h.roundLog).length, 3, 'so as 3 ultimas guardam o registro das rodadas');
  assert.equal(out.usedRoundSignatures.length, MAX_USED_SIGNATURES);
  assert.equal(out.usedRoundSignatures.at(-1), 's499');
  assert.equal(out.perguntasEVerdades.questionHistory.length, MAX_PV_QUESTION_HISTORY);
  assert.equal(out.perguntasEVerdades.questionHistory[0].id, 'q199', 'a mais nova fica primeiro');
  assert.equal(limitRoomGrowth(base), base, 'sala pequena: mesma referencia (nada a publicar a mais)');
});

test('sameRoomContent: so carimbo novo nao conta como mudanca; qualquer campo conta', () => {
  assert.ok(sameRoomContent(base, { ...base, lastUpdated: 5000 } as GameRoom));
  assert.ok(sameRoomContent(base, { ...base, mimica: { ...(base as any).mimica } } as GameRoom), 'copia rasa igual');
  assert.ok(sameRoomContent(base, { ...base, extra: undefined } as unknown as GameRoom), 'campo undefined e o mesmo que ausente');
  assert.equal(sameRoomContent(base, tickOf(base, 59, 1001)), false, 'cronometro mudou');
  assert.equal(sameRoomContent(base, { ...base, players: [{ id: 'a', name: 'Ana', score: 1 }] } as unknown as GameRoom), false);
  assert.equal(sameRoomContent(base, { ...base, players: [] } as unknown as GameRoom), false);
});
