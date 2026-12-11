import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNextRoundUpdater } from '../app/buildNextRoundUpdater';
import { updateActiveRound } from '../app/updateActiveRound';
import { contestDuvidoResult } from '../components/host/ScreenDuvido';
import { addDuvidoItem, failDuvidoChallenge, invalidateLastDuvidoItem, reconcileDuvidoScore, undoDuvidoItem } from '../utils/duvidoScoring';
import { createDefaultRoom } from '../utils/roomManager';
import type { DuvidoGameState, GameRoom } from '../types/game';
import { buildVictoryModel } from '../app/victory/victoryModel';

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

test('Duvido credita cada item imediatamente e avançar conserva os pontos', () => {
  const start = execution();
  const first = update(start, (state) => addDuvidoItem(state, 'São Paulo'));
  assert.equal(first.duvido?.validCount, 1);
  assert.equal(first.teams.A.score, 1);
  assert.equal(update(first, (state) => addDuvidoItem(state, ' SAO-PAULO ')), first);
  assert.equal(update(first, (state) => addDuvidoItem(state, '?!')), first);

  const win = update(first, (state) => addDuvidoItem(state, 'Bahia'));
  assert.equal(win.duvido?.validCount, 2);
  assert.equal(win.duvido?.phase, 'RESULT');
  assert.equal(win.duvido?.timerActive, false);
  assert.equal(win.teams.A.score, 2);
  assert.equal(win.teams.B.score, 0);
  assert.equal(update(win, (state) => addDuvidoItem(state, 'Bahia')), win);

  const next = advance(win);
  assert.equal(next.teams.A.score, 2);
  assert.equal(next.roundLog?.at(-1)?.pointsA, 2);
  assert.equal(next.duvidoThemesWon?.A, 1);
  assert.equal(next.roundNumber, win.roundNumber + 1);
  assert.equal(advance(next), next);
  assert.equal(update({ ...first, roundNumber: 2 }, addDuvidoItem, first).duvido, first.duvido);
});

test('Desfazer libera o item para nova checagem e retira só o ponto correspondente', () => {
  const first = update(execution(), (state) => addDuvidoItem(state, 'Bahia'));
  const win = update(first, (state) => addDuvidoItem(state, 'São Paulo'));
  const undone = update(win, undoDuvidoItem);
  assert.equal(undone.duvido?.phase, 'EXECUTION');
  assert.equal(undone.duvido?.validCount, 1);
  assert.equal(undone.teams.A.score, 1);
  assert.equal(update(undone, (state) => addDuvidoItem(state, 'SÃO PAULO')).teams.A.score, 2);
  assert.equal(update(undone, undoDuvidoItem).teams.A.score, 0);
});

test('Perda credita a equipe que chamou Duvido e contestação remove esse ponto', () => {
  const start = update(execution(), (state) => addDuvidoItem(state, 'Bahia'));
  start.duvido!.doubtingTeam = 'C';
  start.teams.C = { ...start.teams.B, id: 'C' };
  const lose = update(start, (state) => failDuvidoChallenge(state, start, 'Tempo esgotado'));
  assert.equal(lose.teams.B.score, 0);
  assert.equal(lose.teams.A.score, 1);
  assert.equal(lose.teams.C?.score, 1);
  const corrected = update(lose, (state) => ({ ...state, resultWinnerTeam: 'B' }));
  assert.equal(corrected.teams.B.score, 1);
  assert.equal(corrected.teams.C?.score, 0);
  const contested = update(corrected, contestDuvidoResult);
  assert.equal(contested.teams.B.score, 0);
  assert.equal(contested.teams.A.score, 1);
});

test('Invalidar o último item retira somente aquele ponto e contestar mantém os demais créditos', () => {
  const initial = execution();
  initial.duvido!.currentBid = 3;
  const first = update(initial, (state) => addDuvidoItem(state, 'Bahia'));
  const second = update(first, (state) => addDuvidoItem(state, 'São Paulo'));
  const invalid = update(second, (state) => invalidateLastDuvidoItem(state, second, 'Item inválido'));
  assert.deepEqual(invalid.duvido?.acceptedItems, ['bahia']);
  assert.equal(invalid.teams.A.score, 1);
  assert.equal(invalid.teams.B.score, 1);

  const resumed = update(invalid, contestDuvidoResult);
  assert.equal(resumed.teams.A.score, 1);
  assert.equal(resumed.teams.B.score, 0);
  assert.equal(update(resumed, (state) => addDuvidoItem(state, 'São Paulo')).teams.A.score, 2);
  const next = advance(invalid);
  assert.equal(next.roundLog?.at(-1)?.winnerTeam, 'B');
  assert.equal(next.duvidoThemesWon?.B, 1);

  const winningItem = update(second, (state) => addDuvidoItem(state, 'Ceará'));
  const overturned = update(winningItem, (state) => invalidateLastDuvidoItem(state, winningItem, 'Item inválido'));
  assert.equal(overturned.teams.A.score, 2);
  assert.equal(overturned.teams.B.score, 1);
  assert.equal(overturned.duvido?.resultWinnerTeam, 'B');
});

test('O modo programa termina no quinto tema, mesmo quando os pontos favorecem a outra equipe', () => {
  const start = execution();
  start.customConfig = { ...start.customConfig!, ruleset: 'show' };
  start.teams.A.score = 9;
  start.teams.B.score = 18;
  start.duvidoThemesWon = { A: 4, B: 3, C: 0, D: 0 };
  const win = update(update(start, addDuvidoItem), addDuvidoItem);

  const final = advance(win);
  assert.equal(final.screen, 'game-over');
  assert.equal(final.duvidoThemesWon?.A, 5);
  assert.equal(final.sessionStats.history.at(-1)?.scoreA, 11);
  assert.equal(final.sessionStats.history.at(-1)?.winnerTeam, 'A');
  assert.equal(buildVictoryModel(final).ranking[0].teamId, 'A');
  assert.equal(advance(final), final);
});

test('Cinco pontos em um único tema não encerram a partida', () => {
  const start = execution();
  start.customConfig = { ...start.customConfig!, ruleset: 'show' };
  start.duvido!.currentBid = 5;
  const win = Array.from({ length: 5 }).reduce<GameRoom>((room) => update(room, addDuvidoItem), start);
  const next = advance(win);
  assert.equal(next.teams.A.score, 5);
  assert.equal(next.duvidoThemesWon?.A, 1);
  assert.equal(next.screen, 'playing');
});

test('Resultado legado completa o crédito sem duplicar o ponto antigo e mantém temas anteriores', () => {
  const legacy = execution();
  legacy.teams.A.score = 4;
  const result = addDuvidoItem(addDuvidoItem(legacy.duvido!));
  legacy.duvido = { ...result, creditedTeam: 'A' };
  const migrated = advance(legacy);
  assert.equal(migrated.teams.A.score, 5);
  assert.equal(migrated.duvidoThemesWon?.A, 4);

  const noCredit = { ...legacy, duvido: { ...result, creditedTeam: undefined } };
  assert.equal(advance(noCredit).teams.A.score, 6);
});
