import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNextRoundUpdater } from '../app/buildNextRoundUpdater';
import { updateActiveRound } from '../app/updateActiveRound';
import { contestDuvidoResult } from '../components/host/ScreenDuvido';
import { addDuvidoItem, failDuvidoChallenge, reconcileDuvidoScore, undoDuvidoItem } from '../utils/duvidoScoring';
import { createDefaultRoom } from '../utils/roomManager';
import type { DuvidoGameState, GameRoom } from '../types/game';

function execution(): GameRoom {
  const base = createDefaultRoom('TESTE1', 'host');
  return {
    ...base,
    activeGame: 'duvido',
    screen: 'playing',
    maxRounds: 9,
    duvido: {
      phase: 'EXECUTION',
      roundData: { categoria_secreta: 'Estados brasileiros', dica_arbitro: '', exemplos_validos: ['São Paulo', 'Bahia'], total_itens_possiveis: 26 },
      blindfoldedPlayers: { A: '', B: '' },
      negotiators: { A: '', B: '' },
      blindfoldConfirmed: { A: true, B: true },
      currentBid: 2,
      currentBidTeam: 'A',
      activeTurnTeam: 'B',
      timerSeconds: 60,
      timerActive: true,
      validCount: 0,
      challengedTeam: 'A',
      doubtingTeam: 'B',
      challengedPlayerId: null,
      resultWinnerTeam: null,
      resultReason: ''
    }
  };
}

const update = (room: GameRoom, updater: (state: DuvidoGameState) => DuvidoGameState, origin = room) =>
  reconcileDuvidoScore(room, updateActiveRound(room, origin, 'duvido', updater));
const advance = buildNextRoundUpdater({ setSuddenDeathBanner: () => {}, duvidoEndsEarly: false });

test('Duvido conta cada resposta uma vez e credita o ponto ao atingir o lance', () => {
  const start = execution();
  const first = update(start, (state) => addDuvidoItem(state, 'São Paulo'));
  assert.equal(first.duvido?.validCount, 1);
  assert.equal(first.teams.A.score, 0);
  assert.equal(update(first, (state) => addDuvidoItem(state, ' SAO-PAULO ')), first);
  assert.equal(update(first, (state) => addDuvidoItem(state, '?!')), first);

  const win = update(first, (state) => addDuvidoItem(state, 'Bahia'));
  assert.equal(win.duvido?.validCount, 2);
  assert.equal(win.duvido?.phase, 'RESULT');
  assert.equal(win.duvido?.timerActive, false);
  assert.equal(win.teams.A.score, 1);
  assert.equal(win.teams.B.score, 0);
  assert.equal(update(win, (state) => addDuvidoItem(state, 'Bahia')), win);

  const next = advance(win);
  assert.equal(next.teams.A.score, 1);
  assert.equal(next.roundNumber, win.roundNumber + 1);
  assert.equal(advance(next), next);
  assert.equal(update({ ...first, roundNumber: 2 }, addDuvidoItem, first).duvido, first.duvido);
});

test('Desfazer libera o item para nova checagem e retira o ponto da meta', () => {
  const first = update(execution(), (state) => addDuvidoItem(state, 'Bahia'));
  const win = update(first, (state) => addDuvidoItem(state, 'São Paulo'));
  const undone = update(win, undoDuvidoItem);
  assert.equal(undone.duvido?.phase, 'EXECUTION');
  assert.equal(undone.duvido?.validCount, 1);
  assert.equal(undone.teams.A.score, 0);
  assert.equal(update(undone, (state) => addDuvidoItem(state, 'SÃO PAULO')).teams.A.score, 1);
});

test('Perda credita a equipe que chamou Duvido e contestação remove esse ponto', () => {
  const start = execution();
  start.duvido!.doubtingTeam = 'C';
  start.teams.C = { ...start.teams.B, id: 'C' };
  const lose = update(start, (state) => failDuvidoChallenge(state, start, 'Tempo esgotado'));
  assert.equal(lose.teams.B.score, 0);
  assert.equal(lose.teams.C?.score, 1);
  const corrected = update(lose, (state) => ({ ...state, resultWinnerTeam: 'B' }));
  assert.equal(corrected.teams.B.score, 1);
  assert.equal(corrected.teams.C?.score, 0);
  assert.equal(update(corrected, contestDuvidoResult).teams.B.score, 0);
});

test('Quinto ponto encerra no modo programa e o resultado salvo antes da mudança pontua uma vez', () => {
  const start = execution();
  start.customConfig = { ...start.customConfig!, ruleset: 'show' };
  start.teams.A.score = 4;
  const first = update(start, addDuvidoItem);
  const win = update(first, addDuvidoItem);
  assert.equal(win.teams.A.score, 5);

  const final = advance(win);
  assert.equal(final.screen, 'game-over');
  assert.equal(final.sessionStats.history.at(-1)?.scoreA, 5);
  assert.equal(advance(final), final);

  const legacy = { ...win, duvido: { ...win.duvido!, creditedTeam: undefined }, teams: first.teams };
  assert.equal(advance(legacy).teams.A.score, 5);
});
