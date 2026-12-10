import type { DesembolaConfig } from '../types/desembola';
import { DESEMBOLA_FAMILY_BLOCKED, DESEMBOLA_MODERN, DESEMBOLA_NAMES } from '../data/desembolaVocabulary';

const VOWELS = 'AEIOU';
const LETTERS = 'AAAAAABCDEEEEFGHIIIJLLMMNNNOOOOPQRRRRSSSSTTTUUUVXZ';

export function normalizeDesembolaWord(word: string): string {
  return word.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
}

export function createDesembolaDictionary(words: Iterable<string>, common: Iterable<string> = []) {
  const sorted = [...new Set(Array.from(words, normalizeDesembolaWord).concat([...DESEMBOLA_MODERN]))].sort();
  const all = new Set(sorted);
  const commonWords = new Set(Array.from(common, normalizeDesembolaWord));
  const allows = (word: string, config: DesembolaConfig) =>
    !DESEMBOLA_NAMES.has(word) &&
    (config.modernSlang || !DESEMBOLA_MODERN.has(word)) &&
    (!config.familyFriendly || !DESEMBOLA_FAMILY_BLOCKED.has(word));
  return {
    has: (word: string, config: DesembolaConfig) => all.has(word) && allows(word, config),
    common: (word: string) => commonWords.has(word),
    hasPrefix(prefix: string) {
      let lo = 0;
      let hi = sorted.length;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (sorted[mid] < prefix) lo = mid + 1;
        else hi = mid;
      }
      return sorted[lo]?.startsWith(prefix) ?? false;
    },
  };
}

export type DesembolaDictionary = ReturnType<typeof createDesembolaDictionary>;

let dictionaryPromise: Promise<DesembolaDictionary> | undefined;
export function loadDesembolaDictionary(): Promise<DesembolaDictionary> {
  dictionaryPromise ??= Promise.all([
    fetch('/assets/desembola/palavras-pt.txt', { signal: AbortSignal.timeout(90000) }).then(checkText),
    fetch('/assets/desembola/comuns-pt.txt', { signal: AbortSignal.timeout(90000) }).then(checkText),
  ]).then(([words, common]) => createDesembolaDictionary(words.split(/\s+/).filter(Boolean), common.split(/\s+/)))
    .catch((error) => {
      dictionaryPromise = undefined;
      throw error;
    });
  return dictionaryPromise;
}

async function checkText(response: Response): Promise<string> {
  if (!response.ok) throw new Error('Não foi possível carregar o dicionário do Desembola.');
  return response.text();
}

export function desembolaRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function desembolaLetter(random: () => number, modernSlang: boolean, vowel = false): string {
  const letters = vowel ? VOWELS : LETTERS + (modernSlang ? 'KWY' : '');
  const letter = letters[Math.floor(random() * letters.length)];
  return letter === 'Q' ? 'QU' : letter;
}

export function solveDesembola(board: readonly (string | null)[], size: number, config: DesembolaConfig, dictionary: DesembolaDictionary) {
  const words = new Map<string, number[]>();
  const links = board.map((_, cell) => board.flatMap((letter, other) =>
    letter && other !== cell && Math.abs(cell % size - other % size) <= 1 &&
    Math.abs(Math.floor(cell / size) - Math.floor(other / size)) <= 1 ? [other] : []));
  const path: number[] = [];
  const used = new Set<number>();
  function visit(cell: number, prefix: string) {
    const word = prefix + board[cell];
    if (!dictionary.hasPrefix(word)) return;
    path.push(cell);
    used.add(cell);
    if (word.length >= config.minLength && !words.has(word) && dictionary.has(word, config)) words.set(word, [...path]);
    for (const next of links[cell]) if (!used.has(next)) visit(next, word);
    used.delete(cell);
    path.pop();
  }
  for (const [cell, letter] of board.entries()) if (letter) visit(cell, '');
  return words;
}

export function generateDesembolaBoard(config: DesembolaConfig, dictionary: DesembolaDictionary, seed: number): string[] {
  const random = desembolaRandom(seed);
  let best: string[] = [];
  let most = -1;
  const size = config.size;
  for (let attempt = 0; attempt < 18; attempt++) {
    const board = Array.from({ length: size ** 2 }, (_, cell) => desembolaLetter(random, config.modernSlang, cell < size * 2));
    for (let cell = board.length - 1; cell > 0; cell--) {
      const other = Math.floor(random() * (cell + 1));
      [board[cell], board[other]] = [board[other], board[cell]];
    }
    if ([...new Set(board)].some((letter) => board.filter((cell) => cell === letter).length > size - 1)) continue;
    const count = solveDesembola(board, size, config, dictionary).size;
    if (count >= (size === 4 ? 35 : size === 5 ? 75 : 130)) return board;
    if (count > most) {
      most = count;
      best = board;
    }
  }
  return best.length ? best : Array.from({ length: size ** 2 }, () => desembolaLetter(random, config.modernSlang));
}
