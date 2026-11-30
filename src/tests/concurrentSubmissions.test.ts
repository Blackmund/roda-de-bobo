import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeConcurrentSubmissions } from '../utils/concurrentSubmissions.ts';
import type { GameRoom } from '../types/game.ts';

const base = (extra: Partial<GameRoom>): GameRoom =>
  ({ roomId: 'SALA', hostId: 'h', screen: 'playing', roundNumber: 2, players: [], teams: {}, ...extra }) as unknown as GameRoom;

const limiteRoom = (limite: Record<string, unknown>) =>
  base({
    activeGame: 'limite',
    limite: {
      phase: 'SECRET_GUESS',
      roundData: { pergunta: 'Quantos?', valor_exato: 10, unidade: '', curiosidade_explicacao: '' },
      guesses: {},
      submittedPlayers: [],
      powerCardsPlayed: {},
      usedPowerCardsByPlayer: { p1: false, p2: false, bot: false },
      ...limite
    } as any
  });

test('Limite: dois celulares entregam juntos e o segundo estado nao apaga o palpite do primeiro', () => {
  // o host ja aplicou o palpite do p1; o estado do p2 foi montado antes e so traz o dele
  const host = limiteRoom({ guesses: { p1: 7 }, submittedPlayers: ['p1'] });
  const fromPhone2 = limiteRoom({ guesses: { p2: 12 }, submittedPlayers: ['p2'] });
  const merged = mergeConcurrentSubmissions(host, fromPhone2);
  assert.deepEqual(merged.limite!.guesses, { p1: 7, p2: 12 });
  assert.deepEqual([...merged.limite!.submittedPlayers].sort(), ['p1', 'p2']);
});

test('Limite: palpite de IA feito na TV sobrevive ao estado atrasado de um celular', () => {
  const host = limiteRoom({ guesses: { bot: 9 }, submittedPlayers: ['bot'], powerCardsPlayed: { bot: 'x2' }, usedPowerCardsByPlayer: { p1: false, bot: true } });
  const fromPhone = limiteRoom({ guesses: { p1: 3 }, submittedPlayers: ['p1'], usedPowerCardsByPlayer: { p1: false, bot: false } });
  const merged = mergeConcurrentSubmissions(host, fromPhone);
  assert.equal(merged.limite!.guesses.bot, 9);
  assert.equal(merged.limite!.guesses.p1, 3);
  assert.equal(merged.limite!.powerCardsPlayed.bot, 'x2');
  assert.equal(merged.limite!.usedPowerCardsByPlayer!.bot, true);
});

test('Limite: quem corrige o proprio palpite manda o valor novo, e ele vale', () => {
  const host = limiteRoom({ guesses: { p1: 7 }, submittedPlayers: ['p1'] });
  const fromPhone = limiteRoom({ guesses: { p1: 8 }, submittedPlayers: ['p1'] });
  const merged = mergeConcurrentSubmissions(host, fromPhone);
  assert.equal(merged, fromPhone);
  assert.equal(merged.limite!.guesses.p1, 8);
});

test('Limite: nao mistura rodadas nem mexe depois da revelacao', () => {
  const host = limiteRoom({ guesses: { p1: 7 }, submittedPlayers: ['p1'] });
  const otherQuestion = limiteRoom({ roundData: { pergunta: 'Outra', valor_exato: 1, unidade: '', curiosidade_explicacao: '' } });
  assert.equal(mergeConcurrentSubmissions(host, otherQuestion), otherQuestion);
  const nextRound = { ...limiteRoom({}), roundNumber: 3 } as GameRoom;
  assert.equal(mergeConcurrentSubmissions(host, nextRound), nextRound);
  const revealed = limiteRoom({ phase: 'REVEAL' });
  assert.equal(mergeConcurrentSubmissions(host, revealed), revealed);
  const lobby = { ...limiteRoom({}), screen: 'lobby' } as GameRoom;
  assert.equal(mergeConcurrentSubmissions(host, lobby), lobby);
});

test('Limite: entrega de celular com relogio atrasado (estado "mais velho") e aproveitada sem voltar o cronometro', () => {
  // TV ja transmitiu o tick seguinte (timer 41); o celular mandou o palpite sobre o tick anterior (timer 42)
  const host = limiteRoom({ timerSeconds: 41, guesses: { bot: 5 }, submittedPlayers: ['bot'] });
  const stalePhone = limiteRoom({ timerSeconds: 42, guesses: { p1: 3 }, submittedPlayers: ['p1'] });
  const rescued = mergeConcurrentSubmissions(stalePhone, host);
  assert.equal(rescued.limite!.timerSeconds, 41);
  assert.deepEqual(rescued.limite!.guesses, { bot: 5, p1: 3 });
  assert.deepEqual([...rescued.limite!.submittedPlayers].sort(), ['bot', 'p1']);
  // ja revelou: chegou tarde, nao entra
  const revealed = limiteRoom({ phase: 'REVEAL', guesses: { bot: 5 }, submittedPlayers: ['bot'] });
  assert.equal(mergeConcurrentSubmissions(stalePhone, revealed), revealed);
});

test('Repetente: palavras escritas ao mesmo tempo em dois celulares ficam as duas', () => {
  const rep = (answers: Record<string, string>) =>
    base({ activeGame: 'repetente', repetente: { phase: 'WRITING', theme: 'Frutas', category: 'c', groups: [], answers, timerSeconds: 0, timerActive: false, overrides: {} } });
  const merged = mergeConcurrentSubmissions(rep({ p1: 'banana' }), rep({ p2: 'maca' }));
  assert.deepEqual(merged.repetente!.answers, { p1: 'banana', p2: 'maca' });
});

test('Perguntas e Verdades: lances secretos simultaneos nao se apagam', () => {
  const pv = (currentBids: Record<string, number>, bidSubmitted: Record<string, boolean>) =>
    base({
      activeGame: 'perguntas-e-verdades',
      perguntasEVerdades: { phase: 'TOKEN_AUCTION', auctionRound: 2, matchRoundNumber: 1, currentBids, bidSubmitted } as any
    });
  const merged = mergeConcurrentSubmissions(pv({ p1: 3 }, { p1: true }), pv({ p2: 5 }, { p2: true }));
  assert.deepEqual(merged.perguntasEVerdades!.currentBids, { p1: 3, p2: 5 });
  assert.deepEqual(merged.perguntasEVerdades!.bidSubmitted, { p1: true, p2: true });
  // leilao seguinte: os lances antigos nao voltam
  const next = pv({}, {});
  (next.perguntasEVerdades as any).auctionRound = 3;
  assert.equal(mergeConcurrentSubmissions(pv({ p1: 3 }, { p1: true }), next), next);
});

test('Adedanha: pedidos de STOP (regra da maioria) feitos juntos contam os dois', () => {
  const ad = (stopVotes: Record<string, boolean>) =>
    base({ activeGame: 'adedanha', adedanha: { phase: 'WRITING', letter: 'B', stopVotes } as any });
  const merged = mergeConcurrentSubmissions(ad({ p1: true }), ad({ p2: true }));
  assert.deepEqual(merged.adedanha!.stopVotes, { p1: true, p2: true });
});
