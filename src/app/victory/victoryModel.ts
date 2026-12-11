import type { GameId, GameRoom, Player, TeamId } from '../../types/game';
import { compareDesembolaPlayers } from '../../types/desembola';
import { GAME_NAMES } from '../gameNames';
import { TEAM_META, getActiveTeamIds } from '../../utils/teamUtils';
import { GAME_EXTRAS, teamOwner, type ExtraDef } from '../../utils/matchExtras';

import { isIndividualGame } from '../../config/gameLimits';

/** Jogos em que cada um joga por si (fonte única em config/gameLimits.ts). */
export { INDIVIDUAL_GAMES, isIndividualGame } from '../../config/gameLimits';

export interface VictoryEntry {
  /** id do jogador ou `team:X` */
  id: string;
  name: string;
  score: number;
  rank: number;
  isWinner: boolean;
  /** jogadores representados (1 no individual, a equipe inteira no modo equipe) */
  members: Player[];
  teamId?: TeamId;
  /** o que decide antes do placar (estrelas do Desembola) */
  note?: string;
  teamColor?: string;
}

export interface VictoryStat {
  key: string;
  label: string;
  value: string;
  /** numero proprio do jogo (os outros sao a base comum) */
  gameExtra?: boolean;
}

export interface VictoryMedal {
  id: 'destaque' | 'quase-la' | 'pipoca';
  title: string;
  name: string;
  detail: string;
}

export interface VictoryModel {
  gameId: GameId | null;
  gameName: string;
  mode: 'individual' | 'team';
  tie: boolean;
  /** quem esta no topo (mais de um quando empata) */
  champions: VictoryEntry[];
  /** todo mundo, do 1o ao ultimo */
  ranking: VictoryEntry[];
  kicker: string;
  watermark: string;
  /** frase curta do jogo sob o nome do campeao */
  line: string;
  stats: VictoryStat[];
  medals: VictoryMedal[];
  totalRounds: number;
  /** o que o placar mede: 'pts' ou, na Sobrevivência do Desembola, 's' */
  unit: string;
}

const pct = (won: number, played: number) => (played > 0 ? Math.round((won / played) * 100) : 0);

/** Texto curto de um extra ("3 cravadas", "acertou com 2 pistas"). */
export function formatExtraLine(def: ExtraDef, value: number): string {
  if (def.key === 'menosPistas') return value === 1 ? 'acertou com 1 pista' : `acertou com ${value} pistas`;
  if (def.key === 'menosPalavras') return value === 1 ? 'acertou vendo 1 palavra' : `acertou vendo ${value} palavras`;
  if (def.key === 'maiorJogada') return `maior jogada: +${value}`;
  if (def.key === 'maiorLance') return `maior lance: ${value}`;
  return `${value} ${def.label.toLowerCase()}`;
}

/** Pontuacao final por jogador ou equipe, ja ordenada e com posicao (empate divide a posicao). */
function rankEntries(
  list: Omit<VictoryEntry, 'rank' | 'isWinner'>[],
  rankingValue: (entry: Omit<VictoryEntry, 'rank' | 'isWinner'>) => number = (entry) => entry.score
): VictoryEntry[] {
  const sorted = [...list].sort((a, b) => rankingValue(b) - rankingValue(a) || a.name.localeCompare(b.name));
  const top = sorted[0] ? rankingValue(sorted[0]) : 0;
  let lastScore = Number.NaN;
  let lastRank = 0;
  return sorted.map((e, i) => {
    const value = rankingValue(e);
    const rank = value === lastScore ? lastRank : i + 1;
    lastScore = value;
    lastRank = rank;
    return { ...e, rank, isWinner: top > 0 && value === top };
  });
}

export function buildVictoryModel(room: GameRoom): VictoryModel {
  const gameId = room.activeGame;
  const gameName = gameId ? GAME_NAMES[gameId] : 'PARTIDA';
  const individual = isIndividualGame(gameId);
  const extras = room.matchExtras || {};
  const defs = gameId ? GAME_EXTRAS[gameId] || [] : [];
  const players = room.players || [];
  const themes = gameId === 'duvido' ? room.duvidoThemesWon : undefined;

  let ranking: VictoryEntry[];
  if (individual) {
    ranking = rankEntries(
      players.map((p) => ({ id: p.id, name: p.name, score: p.score || 0, members: [p] }))
    );
  } else {
    const teamIds = getActiveTeamIds(room);
    ranking = rankEntries(
      teamIds.map((t) => {
        const members = players.filter((p) => p.team === t);
        const teamName = room.teams[t]?.name || TEAM_META[t].defaultName;
        return {
          id: teamOwner(t),
          // equipe de uma pessoa so: mostra a pessoa
          name: members.length === 1 ? members[0].name : teamName,
          score: room.teams[t]?.score || 0,
          members,
          teamId: t,
          teamColor: TEAM_META[t].hex,
          note: themes ? `${themes[t]} ${themes[t] === 1 ? 'tema' : 'temas'}` : undefined
        };
      }),
      themes ? (entry) => entry.teamId ? themes[entry.teamId] : 0 : undefined
    );
  }

  // Os campeoes saem do registro da partida (buildNextRoundUpdater), que ja aplicou o desempate: no empate final
  // (inclusive 0 a 0) todos os empatados aparecem, e nao so o primeiro da lista.
  const lastMatch = room.sessionStats?.history?.at(-1);
  const recorded = lastMatch && lastMatch.gameId === gameId ? (individual ? lastMatch.winnerPlayerIds : lastMatch.winnerTeams) : undefined;
  if (gameId === 'desembola' && room.desembola) {
    const state = room.desembola;
    ranking = ranking.filter((entry) => Object.hasOwn(state.totals, entry.id))
      .sort((a, b) => compareDesembolaPlayers(state, b.id, a.id));
    ranking = ranking.map((entry) => ({
      ...entry,
      note: state.round > 1 ? `★ ${state.totals[entry.id].stars}` : undefined,
      rank: ranking.findIndex((other) => compareDesembolaPlayers(state, other.id, entry.id) === 0) + 1,
    }));
  }
  if (Array.isArray(recorded) && recorded.length > 0) {
    ranking = ranking.map((e) => ({ ...e, isWinner: recorded.includes(individual ? e.id : (e.teamId as string)) }));
  }
  const desembola = gameId === 'desembola' ? room.desembola : undefined;
  const unit = desembola?.config.mode === 'sobrevivencia' ? 's' : 'pts';
  const champions = ranking.filter((e) => e.isWinner);
  const tie = champions.length !== 1;
  const champ = champions[0] || ranking[0];
  const champSize = champ?.members.length || 0;

  const kicker = champions.length === 0
    ? 'Partida encerrada'
    : tie
    ? 'Empate no topo'
    : individual || champSize <= 1
    ? 'Campeão da partida'
    : champSize === 2
    ? 'Dupla campeã'
    : 'Equipe campeã';
  const watermark = champions.length === 0 ? 'FIM' : tie ? 'EMPATE' : individual || champSize <= 1 ? 'CAMPEÃO' : 'CAMPEÕES';

  // Numeros: do campeao (ou do primeiro, no empate)
  const rec = (champ && extras[champ.id]) || {};
  const champPlayer = individual ? champ?.members[0] : undefined;
  const played = individual
    ? champPlayer?.roundsPlayed || rec._played || 0
    : rec._played || room.roundLog?.length || 0;
  const won = individual ? champPlayer?.roundsWon ?? rec._won ?? 0 : rec._won ?? 0;

  const stats: VictoryStat[] = [
    { key: 'pontos', label: unit === 's' ? 'Segundos' : 'Pontos', value: String(champ?.score ?? 0) },
    { key: 'rodadas', label: individual ? 'Rodadas pontuando' : 'Rodadas vencidas', value: `${won}/${played}` },
    { key: 'aproveitamento', label: 'Aproveitamento', value: `${pct(won, played)}%` },
    { key: 'sequencia', label: 'Maior sequência', value: String(rec._maxSeq ?? 0) }
  ];
  const shownDefs = defs.slice(0, 2);
  shownDefs.forEach((d) => {
    const v = rec[d.key];
    stats.push({ key: d.key, label: d.label, value: v === undefined ? '0' : String(v), gameExtra: true });
  });

  const primary = shownDefs[0];
  const primaryVal = primary ? rec[primary.key] : undefined;
  const stars = (id?: string) => (id && desembola?.totals[id]?.stars) || 0;
  const starText = (n: number) => `${n} ${n === 1 ? 'estrela' : 'estrelas'}`;
  const line = !tie && desembola && desembola.round > 1
    ? starText(stars(champ?.id))
    : !tie && primary && primaryVal !== undefined && primaryVal > 0 ? formatExtraLine(primary, primaryVal) : '';

  // Medalhas da resenha
  const medals: VictoryMedal[] = [];
  if (primary) {
    const candidates = ranking
      .map((e) => ({ e, v: extras[e.id]?.[primary.key] }))
      .filter((x): x is { e: VictoryEntry; v: number } => typeof x.v === 'number' && x.v > 0);
    if (candidates.length > 0) {
      const best = candidates.sort((a, b) => (primary.agg === 'min' ? a.v - b.v : b.v - a.v))[0];
      medals.push({
        id: 'destaque',
        title: 'Destaque',
        name: best.e.name,
        detail: formatExtraLine(primary, best.v)
      });
    }
  }
  if (!tie) {
    const second = ranking.find((e) => !e.isWinner);
    if (second && champ) {
      const gap = champ.score - second.score;
      medals.push({
        id: 'quase-la',
        title: 'Quase lá',
        name: second.name,
        // No Desembola as estrelas decidem antes dos pontos.
        detail: desembola && stars(champ.id) !== stars(second.id) && desembola.round > 1
          ? `ficou a ${starText(stars(champ.id) - stars(second.id))}`
          : desembola && gap === 0 ? 'perdeu no desempate'
          : unit === 's' ? `ficou a ${gap} s`
          : gap === 1 ? 'ficou a 1 ponto' : `ficou a ${gap} pontos`
      });
    }
  }
  const last = ranking[ranking.length - 1];
  if (ranking.length >= 3 && last && !last.isWinner && last.rank > (ranking[1]?.rank ?? 1)) {
    medals.push({ id: 'pipoca', title: 'Troféu pipoca', name: last.name, detail: 'assistiu de camarote' });
  }

  return {
    gameId,
    gameName,
    mode: individual ? 'individual' : 'team',
    tie,
    champions,
    ranking,
    kicker,
    watermark,
    line,
    stats,
    medals,
    totalRounds: played,
    unit
  };
}
