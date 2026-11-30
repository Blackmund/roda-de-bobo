import assert from 'node:assert/strict';
import test from 'node:test';
import { botThink } from '../ai/botThink';
import { adedanhaFitsCategory, megaGuessesLocal, notaClueLocal, notaFromClue, proibidoCluesLocal, repetenteLocal, respostasCandidates, tabooClueAllowed } from '../ai/knowledge';
import { RESPOSTAS_QUESTIONS } from '../data/respostasSemPerguntas';
import { splitQuestion } from '../utils/respostasEngine';
import { ALL_ADAPTERS } from '../ai/registry';
import type { GameRoom, Player } from '../types/game';

test('bots usam conhecimento offline sem chamar a API por padrão', async () => {
  const fetch = globalThis.fetch;
  let requested = false;
  globalThis.fetch = async () => {
    requested = true;
    return Response.json({ items: ['Abacaxi'] });
  };
  try {
    assert.deepEqual(await botThink('mega-guess', { clues: ['Casca'] }), []);
    assert.equal(requested, false);
  } finally {
    globalThis.fetch = fetch;
  }
});

test('vocabulário dos bots respeita tema, categoria e radical', () => {
  assert.equal(repetenteLocal('Um clube do Rio de Janeiro', 'Futebol')[0], 'Flamengo');
  assert.equal(repetenteLocal('Um esporte que usa raquete', 'Esportes')[0], 'Tênis');
  assert.equal(adedanhaFitsCategory('Animal', 'Banana'), false);
  assert.equal(adedanhaFitsCategory('Animal', 'Bode'), true);
  assert.equal(adedanhaFitsCategory('Animal', 'Binturong'), true);
  assert.equal(tabooClueAllowed('Tem espinhos', ['Espinho']), false);
  const clues = proibidoCluesLocal('Abacaxi', ['Fruta', 'Coroa', 'Espinho', 'Amarelo', 'Bob Esponja']);
  assert.match(clues[0], /churrasqueira/);
  assert.equal(megaGuessesLocal(['Latido', 'Canil'])[0], 'Cachorro');
});

test('palpite de Respostas usa posições abertas e palpite da Nota lê a analogia', () => {
  const question = RESPOSTAS_QUESTIONS.find(({ pergunta }) => /presidente/i.test(pergunta))!;
  const tokens = splitQuestion(question.pergunta);
  const visible = tokens.map((token) => token.length > 4);
  const masked = tokens.map((token, index) => visible[index] ? token : '');
  assert.equal(respostasCandidates(masked, visible, question.categoria)[0], question.resposta);
  for (let score = 1; score <= 10; score++) {
    assert.equal(notaFromClue(notaClueLocal(score, 1, 10, 'Como foi o café?')[1], 1, 10), score);
  }
});

test('dupla de bots no Proibido passa uma carta difícil e consegue avançar com uma dica conhecida', () => {
  const speaker = { id: 'ia-dificil-1', team: 'A' } as Player;
  const guesser = { id: 'ia-dificil-2', team: 'A' } as Player;
  const start = {
    players: [speaker, guesser], screen: 'playing', activeGame: 'proibido',
    proibido: {
      phase: 'PLAYING', speakerPlayerId: speaker.id, guesserPlayerId: guesser.id, speakerTeam: 'A',
      currentCardIndex: 0, pendingQueue: [0, 1], roundScore: 0, cardOutcomes: ['pending', 'pending'],
      cards: [{ palavra_alvo: 'PalavraInventada', palavras_proibidas: [] }, { palavra_alvo: 'Abacaxi', palavras_proibidas: ['Fruta'] }]
    }
  } as unknown as GameRoom;
  const random = Math.random;
  Math.random = () => 0.1;
  try {
    const move = (room: GameRoom, bot: Player) => {
      const action = ALL_ADAPTERS.proibido(room, bot);
      assert.ok(action);
      return action.apply(room, []);
    };
    const skipped = move(move(start, speaker), guesser);
    assert.equal(skipped.proibido?.currentCardIndex, 1);
    assert.equal(skipped.proibido?.cardOutcomes[0], 'skipped');
    const solved = move(move(skipped, speaker), guesser);
    assert.equal(solved.proibido?.roundScore, 1);
    assert.deepEqual(solved.proibido?.cardOutcomes, ['skipped', 'correct']);
  } finally {
    Math.random = random;
  }
});
