/**
 * Textos e listas leves dos jogos, sem os bancos de perguntas: quem so precisa disto (celular, telas)
 * nao baixa o gerador de rodadas inteiro. O aiGameGenerator reexporta tudo daqui.
 */
import type { GameId } from '../types/game';

/**
 * Enforces the Golden Rule of Writing across all games:
 * - Removes surrounding quotes ("...", '...', “...”)
 * - Removes fake template concatenations ("No universo de...", "Sobre...", "(Tema: Subtema)")
 * - For Jogo da Nota, removes any trailing "que represente a sua nota" / "de acordo com a sua nota"
 */
export function sanitizeCleanGameText(rawText: string, gameId?: GameId): string {
  let text = String(rawText || '').trim();
  if (!text) return '';

  text = text.replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim();

  text = text
    .replace(/^no\s+universo\s+de\s+[^:]+:\s*/i, '')
    .replace(/^sobre\s+[^:]+:\s*/i, '')
    .replace(/\([^)]*:\s*[^)]*\)\s*:?\s*/g, '')
    .trim();

  text = text.replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim();

  if (gameId === 'nota') {
    text = text
      .replace(
        /\s*(?:cujo\s+\w+\s+)?(?:que\s+represente|que\s+mere[cç]a|que\s+resume|correspondente\s+[aà]|de\s+acordo\s+com|com\s+essa|que\s+vale|representa(?:\s+exatamente)?(?:\s+o\s+n[ií]vel\s+d[ae])?)\s+(?:exatamente\s+)?(?:o\s+n[ií]vel\s+da\s+)?(?:a\s+)?(?:sua\s+|essa\s+)?nota(?:\s+que\s+voc[eê]\s+tirou)?(?:\s*\(?de\s*\d+\s*a\s*\d+\)?)?\??$/i,
        ''
      )
      .replace(/\s*:?\s*o\s+que\s+merece\s+exatamente\s+a\s+nota\s+que\s+voc[eê]\s+tirou\??$/i, '')
      .trim();

    if (/^cite\s+um(?:a)?\s+/i.test(text)) {
      text = text.replace(/^cite\s+um(?:a)?\s+/i, 'Qual ');
      if (!text.endsWith('?')) text += '?';
    }
  }

  text = text.replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim();
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Returns the total number of survey respondents (and total points sum) for a given Top count:
 * - Up to Top 5 (3, 4, 5): 100 respondents
 * - Top 6: 120 respondents
 * - Top 7: 140 respondents
 * - Top 8: 160 respondents
 * - Top 9: 180 respondents
 * - Top 10: 200 respondents
 */
export function getTemTotalRespondents(targetCount: number = 5): number {
  const count = Math.min(10, Math.max(3, Math.round(targetCount || 5)));
  if (count <= 5) return 100;
  return 100 + (count - 5) * 20;
}

/**
 * Detects which thematic macro-domain a central theme belongs to,
 * or returns 'custom' if it's a freeform user topic.
 */
export type ThemeCategory =
  | 'animais'
  | 'comida'
  | 'futebol'
  | 'cinema'
  | 'musica'
  | 'games'
  | 'ciencia'
  | 'cotidiano'
  | 'relacionamentos'
  | 'profissoes'
  | 'cultura_pop'
  | 'custom';

/**
 * Canonical unitary themes ordered from most popular/general to specific.
 * "Geral" is always the first theme and covers diverse topics across all categories.
 */
export const PRESET_THEMES: string[] = [
  'Geral',
  'Cotidiano',
  'Comidas',
  'Boteco',
  'Futebol',
  'Filmes',
  'Séries',
  'Música',
  'Relacionamentos',
  'Perrengues',
  'Memes & Internet',
  'Animais',
  'Celebridades & TV',
  'Novelas',
  'Anos 90 & 2000',
  'Doces & Sobremesas',
  'Churrasco',
  'Games',
  'Animes',
  'Super-Heróis',
  'Viagens',
  'Profissões',
  'Esportes',
  'Corpo Humano',
  'Ciência',
  'Espaço',
  'História',
  'Geografia'
];
