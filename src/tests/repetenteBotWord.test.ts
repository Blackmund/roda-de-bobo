import test from 'node:test';
import assert from 'node:assert/strict';
import { repetenteLocal, repetenteWord } from '../ai/knowledge';
import { REPETENTE_THEMES } from '../data/repetenteThemes';

const FILLER = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das', 'e']);

test('Repetente offline: a IA nunca escreve artigo ou preposicao (antes "Um super-heroi" virava "O")', () => {
  for (const t of REPETENTE_THEMES) {
    for (const candidate of repetenteLocal(t.tema, t.categoria)) {
      const word = repetenteWord(candidate);
      assert.ok(word.length > 1 && !FILLER.has(word.toLowerCase()), `${t.tema}: "${candidate}" -> "${word}"`);
    }
  }
});

test('Repetente offline: temas de Cultura Pop sugerem respostas do proprio tema', () => {
  assert.equal(repetenteLocal('Um super-herói', 'Cultura Pop')[0], 'Batman');
  assert.equal(repetenteLocal('Um vilão de cinema', 'Cultura Pop')[0], 'Coringa');
  assert.equal(repetenteWord('O Mágico de Oz'), 'Mágico');
  assert.equal(repetenteWord('Pelé'), 'Pelé');
});
