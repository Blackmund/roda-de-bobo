import type { GameId } from '../types/game';

/**
 * Fonte única dos metadados de cada jogo (UX-03 + regras).
 * Usado pelo catálogo (selo), pela configuração do jogo (aviso + bloqueio do botão Iniciar), pelo lobby,
 * pelo fim de partida (vencedor, histórico, troféus, desempate) e pelos testes de simulação.
 *
 * - min/max: intervalo aceito pelo jogo.
 * - recommended: número ideal (programa original = 4).
 * - teamsRequired: o jogo só existe em equipes/duplas (a pontuação é por equipe).
 * - participants: quando o jogo usa menos jogadores do que os presentes na sala (aviso, não bloqueio).
 * - scoring: 'individual' (cada um por si: vencedor é um jogador) ou 'team' (vencedor é uma equipe).
 * - hasDirector: o simulador de partidas (src/tests/matchSimulation.ts) sabe conduzir este jogo.
 * - turnBased: o jogo anda por vez de um jogador; a TV oferece "Pular a vez" e "Tirar da rodada".
 * - tiebreak: como se desempata quando a partida termina empatada (ver src/app/tiebreak.ts).
 */
export type GameScoring = 'individual' | 'team';

/**
 * - 'extra-round': mais uma rodada normal do jogo; só contam os pontos dos empatados.
 * - 'extra-lap': uma volta (uma rodada para cada equipe empatada), nos jogos em que cada rodada é a vez de uma equipe.
 * - 'short-match': versão curta da partida, só com os empatados (Com Terra).
 * - 'own-rule': o próprio jogo sempre define um vencedor (Perguntas e Verdades).
 */
export type TiebreakKind = 'extra-round' | 'extra-lap' | 'short-match' | 'own-rule';

export interface GameLimits {
  min: number;
  max: number;
  recommended: number;
  teamsRequired: boolean;
  participants?: number;
  note?: string;
  scoring: GameScoring;
  hasDirector: boolean;
  turnBased: boolean;
  tiebreak: TiebreakKind;
  /** como fica a rodada de desempate deste jogo (vai para a tela e para o relatório) */
  tiebreakNote: string;
}

const individual = { teamsRequired: false, scoring: 'individual' as const };
const team = { teamsRequired: true, scoring: 'team' as const };

export const GAME_LIMITS: Record<GameId, GameLimits> = {
  limite: { min: 2, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: false, tiebreak: 'extra-round', tiebreakNote: 'Mais uma pergunta; só os empatados pontuam.' },
  duvido: { min: 2, max: 8, recommended: 4, ...team, hasDirector: true, turnBased: false, tiebreak: 'extra-round', tiebreakNote: 'Mais um tema; só as equipes empatadas pontuam.' },
  proibido: { min: 2, max: 8, recommended: 4, ...team, hasDirector: true, turnBased: false, tiebreak: 'extra-lap', tiebreakNote: 'Uma vez para cada equipe empatada.' },
  nota: { min: 2, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: true, tiebreak: 'extra-round', tiebreakNote: 'Mais uma nota, contada por quem não está empatado (se houver); só os empatados pontuam.' },
  mimica: { min: 2, max: 8, recommended: 4, ...team, hasDirector: true, turnBased: false, tiebreak: 'extra-lap', tiebreakNote: 'Uma vez para cada equipe empatada, valendo o mesmo.' },
  'quem-sou-eu': { min: 3, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: true, tiebreak: 'extra-round', tiebreakNote: 'Mais uma rodada de identidades; só os empatados pontuam.' },
  'onde-estou': { min: 2, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: true, tiebreak: 'extra-round', tiebreakNote: 'Mais uma rodada de momentos; só os empatados pontuam.' },
  'mega-resenha': { min: 2, max: 8, recommended: 4, ...team, hasDirector: true, turnBased: false, tiebreak: 'extra-lap', tiebreakNote: 'Uma vez para cada equipe empatada.' },
  repetente: { min: 2, max: 8, recommended: 4, ...team, hasDirector: true, turnBased: false, tiebreak: 'extra-round', tiebreakNote: 'Mais um tema; só as equipes empatadas pontuam.' },
  'respostas-sem-perguntas': { min: 2, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: true, tiebreak: 'extra-round', tiebreakNote: 'Mais uma pergunta oculta; só os empatados pontuam.' },
  estadios: { min: 2, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: false, tiebreak: 'extra-round', tiebreakNote: 'Mais um lugar; só os empatados pontuam.' },
  pontinhos: { min: 2, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: true, tiebreak: 'extra-round', tiebreakNote: 'Mais uma resposta; só os empatados pontuam.' },
  'com-terra': { min: 2, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: true, tiebreak: 'short-match', tiebreakNote: 'Partida curta só com os empatados: 3 vezes para cada um (Arquiteto) ou 3 rodadas (Diabo e Fronteiras).' },
  'na-sua-faixa': { min: 2, max: 8, recommended: 4, ...individual, hasDirector: true, turnBased: true, tiebreak: 'extra-round', tiebreakNote: 'Mais uma carta; só os empatados pontuam.' },
  desembola: { min: 2, max: 8, recommended: 4, ...individual, hasDirector: false, turnBased: false, tiebreak: 'own-rule', tiebreakNote: 'Os pontos desempatarão quem tiver o mesmo número de estrelas.' },
  adedanha: { min: 2, max: 12, recommended: 5, ...individual, hasDirector: true, turnBased: false, tiebreak: 'extra-round', tiebreakNote: 'Mais uma letra, com no máximo 4 categorias; só os empatados pontuam.' },
  'como-eu-pinto': { min: 2, max: 8, recommended: 4, ...team, hasDirector: true, turnBased: false, tiebreak: 'extra-lap', tiebreakNote: 'Uma vez para cada equipe empatada.' },
  'tem-ou-nao-tem': { min: 2, max: 8, recommended: 4, ...team, hasDirector: true, turnBased: false, tiebreak: 'extra-round', tiebreakNote: 'Mais uma lista; só as equipes empatadas pontuam.' },
  'perguntas-e-verdades': {
    min: 2,
    max: 6,
    recommended: 2,
    ...individual,
    participants: 2,
    note: 'Jogam 2 por vez; os demais assistem.',
    hasDirector: true,
    turnBased: true,
    tiebreak: 'own-rule',
    tiebreakNote: 'Não empata: a partida só acaba quando alguém descobre as cartas do outro.'
  }
};

export type PlayerCountCheck =
  | { ok: true; warning?: string }
  | { ok: false; reason: 'too-few' | 'too-many'; message: string };

export function getGameLimits(gameId: GameId | null | undefined): GameLimits | null {
  return gameId ? GAME_LIMITS[gameId] ?? null : null;
}

/** Cada um joga por si (o vencedor é um jogador, não uma equipe). */
export function isIndividualGame(gameId: GameId | null | undefined): boolean {
  return getGameLimits(gameId)?.scoring === 'individual';
}

/** O jogo anda por vez de um jogador (TV mostra "Pular a vez" e "Tirar da rodada"). */
export function isTurnBasedGame(gameId: GameId | null | undefined): boolean {
  return !!getGameLimits(gameId)?.turnBased;
}

export const INDIVIDUAL_GAMES: GameId[] = (Object.keys(GAME_LIMITS) as GameId[]).filter((g) => GAME_LIMITS[g].scoring === 'individual');

/** Texto curto para o selo do catálogo (ex.: "2 a 8 jogadores"). */
export function formatLimitsLabel(gameId: GameId): string {
  const l = GAME_LIMITS[gameId];
  return l.min === l.max ? `${l.min} jogadores` : `${l.min} a ${l.max} jogadores`;
}

/** Valida a quantidade de jogadores da sala para o jogo. Bloqueia fora de [min, max]; avisa quando sobram jogadores. */
export function validatePlayerCount(gameId: GameId | null | undefined, count: number): PlayerCountCheck {
  const l = getGameLimits(gameId);
  if (!l) return { ok: true };
  if (count < l.min) {
    return { ok: false, reason: 'too-few', message: `Mínimo de ${l.min} jogadores para este jogo.` };
  }
  if (count > l.max) {
    return {
      ok: false,
      reason: 'too-many',
      message: `Este jogo aceita no máximo ${l.max} jogadores (há ${count} na sala). Remova ${count - l.max} para continuar.`
    };
  }
  if (l.participants && count > l.participants) {
    return { ok: true, warning: `${l.note ?? `Participam ${l.participants} jogadores.`}` };
  }
  return { ok: true };
}
