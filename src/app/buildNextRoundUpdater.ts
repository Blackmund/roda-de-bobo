import { computeRoundTeamPoints, isCooperativeMatch } from '../utils/roundPoints';
import { FAIXA_TARGET } from '../utils/naSuaFaixaEngine';
import { compareDesembolaPlayers } from '../types/desembola';
import { GAME_NAMES } from './gameNames';
import type { GameRoom } from '../types/game';
import React from 'react';
import { GameHistoryEntry, TeamId } from '../types/game';
import { TEAM_META, getActiveTeamIds, syncTeamsRecordFromPlayers } from '../utils/teamUtils';
import { pintoRoundPoints } from '../utils/comoEuPintoEngine';
import { updateFixedPlayersAfterMatch } from '../utils/fixedPlayers';
import { isIndividualGame } from '../config/gameLimits';
import {
  MAX_TIEBREAK_ROUNDS,
  canTiebreak,
  filterTiebreakRound,
  findLeaders,
  startTiebreak,
  tiebreakBanner,
  tiebreakModeFor
} from './tiebreak';
import { applyRoundResults, mergeRoundExtras } from '../utils/matchExtras';
import { accumulateRoundPlayerScores, buildMatchMVPSnapshot, buildTeamCollectiveMVPSnapshot, buildRoundActivityEvent } from '../utils/sessionPersistence';
import { isDuvidoShowWon } from '../config/rulesets';
import { duvidoPublishedPoints, duvidoThemesWon, duvidoThemeWinner } from '../utils/duvidoScoring';

interface buildNextRoundUpdaterDeps {
  setSuddenDeathBanner: React.Dispatch<React.SetStateAction<string | null>>;
  duvidoEndsEarly: boolean;
}

export const buildNextRoundUpdater = ({
  setSuddenDeathBanner,
  duvidoEndsEarly
}: buildNextRoundUpdaterDeps): ((prev: GameRoom) => GameRoom) =>
(prev) => {
      const desembola = prev.activeGame === 'desembola' ? prev.desembola : undefined;
      if (desembola && (prev.screen !== 'playing' || desembola.phase !== 'reveal')) return prev;
      if (prev.activeGame === 'na-sua-faixa' && (prev.screen !== 'playing' ||
          prev.naSuaFaixa?.phase !== 'REVEAL' || prev.naSuaFaixa.usedCards.length !== prev.roundNumber)) return prev;
      const isDuvido = prev.activeGame === 'duvido';
      if (isDuvido && (prev.screen !== 'playing' || prev.duvido?.phase !== 'RESULT')) return prev;
      // Pontos da rodada por equipe (regra de cada jogo em utils/roundPoints.ts); no desempate so os empatados pontuam
      const filtered = filterTiebreakRound(prev, computeRoundTeamPoints(prev), accumulateRoundPlayerScores(prev));
      const roundPts = filtered.roundPts;

      const roundPointsA = roundPts.A;
      const roundPointsB = roundPts.B;
      const teamScore = (team: TeamId) => (prev.teams[team]?.score || 0) + roundPts[team] -
        (isDuvido ? duvidoPublishedPoints(prev, team) : 0);
      const newScoreA = teamScore('A');
      const newScoreB = teamScore('B');
      const newScoreC = teamScore('C');
      const newScoreD = teamScore('D');
      const updatedPlayers = filtered.players;
      const themeWinner = isDuvido ? duvidoThemeWinner(prev) : null;
      const themeWins = isDuvido ? { ...duvidoThemesWon(prev) } : undefined;
      if (themeWins && themeWinner) themeWins[themeWinner]++;

      const updatedTeams = {
        ...syncTeamsRecordFromPlayers(updatedPlayers, prev.teams),
        A: {
          ...prev.teams.A,
          members: updatedPlayers.filter((p) => p.team === 'A').map((p) => p.id),
          score: newScoreA
        },
        B: {
          ...prev.teams.B,
          members: updatedPlayers.filter((p) => p.team === 'B').map((p) => p.id),
          score: newScoreB
        },
        C: {
          id: 'C' as const,
          name: prev.teams.C?.name || TEAM_META.C.defaultName,
          color: prev.teams.C?.color || TEAM_META.C.hex,
          members: updatedPlayers.filter((p) => p.team === 'C').map((p) => p.id),
          score: newScoreC
        },
        D: {
          id: 'D' as const,
          name: prev.teams.D?.name || TEAM_META.D.defaultName,
          color: prev.teams.D?.color || TEAM_META.D.hex,
          members: updatedPlayers.filter((p) => p.team === 'D').map((p) => p.id),
          score: newScoreD
        }
      };

      const roundEvent = buildRoundActivityEvent(
        prev,
        roundPointsA,
        roundPointsB,
        newScoreA,
        newScoreB,
        prev.activeGame ? GAME_NAMES[prev.activeGame] : 'PARTIDA',
        isDuvido ? themeWinner ?? 'EMPATE' : undefined
      );
      const updatedRoundLog = [...(prev.roundLog || []), roundEvent];
      const roundTeamIds = getActiveTeamIds(prev);
      const matchExtras = applyRoundResults(
        mergeRoundExtras(prev),
        Object.fromEntries(
          updatedPlayers.map((p) => [p.id, (p.score || 0) - (prev.players.find((x) => x.id === p.id)?.score || 0)])
        ),
        Object.fromEntries(roundTeamIds.map((t) => [t, isDuvido ? Number(themeWinner === t) : roundPts[t] || 0]))
      );

      const nextRoundNum = prev.roundNumber + 1;
      const individual = isIndividualGame(prev.activeGame);
      const mode = tiebreakModeFor(prev.activeGame);

      const sortedPlayers = [...updatedPlayers].sort((a, b) => (b.score || 0) - (a.score || 0));
      const topScore = sortedPlayers[0]?.score || 0;

      const activeTeamIds = getActiveTeamIds(prev);
      const teamScores = Object.fromEntries(activeTeamIds.map((t) => [t, updatedTeams[t]?.score || 0])) as Record<TeamId, number>;
      const maxTeamScore = Math.max(...activeTeamIds.map((t) => teamScores[t]), 0);
      const rankingScores = themeWins ?? teamScores;
      const duvidoShowWon = isDuvido && isDuvidoShowWon(prev.customConfig, Math.max(...activeTeamIds.map((t) => rankingScores[t]), 0));

      // Quem esta no topo: no desempate, so entre os empatados.
      const leaders = desembola
        ? Object.keys(desembola.totals).filter((id) => updatedPlayers.some((p) => p.id === id)).filter((id, _, ids) => !ids.some((other) => compareDesembolaPlayers(desembola, other, id) > 0))
        : findLeaders(mode, updatedPlayers, rankingScores, activeTeamIds, prev.tiebreak?.contenders);

      const isFaixa = prev.activeGame === 'na-sua-faixa';
      const desembolaRounds = (desembola?.nextConfig ?? desembola?.config)?.rounds ?? 0;
      const reachedEnd = desembola
        ? duvidoEndsEarly || (desembolaRounds !== 0 && desembola.round >= desembolaRounds)
        : prev.tiebreak
        ? nextRoundNum > prev.maxRounds || duvidoEndsEarly || duvidoShowWon
        : isFaixa
        ? topScore >= FAIXA_TARGET
        : nextRoundNum > prev.maxRounds || duvidoEndsEarly || duvidoShowWon;

      // Empate no topo (inclusive 0 a 0): rodada extra so entre os empatados, no maximo 3 vezes.
      if (reachedEnd && leaders.length > 1 && canTiebreak(prev) && (prev.tiebreak?.round || 0) < MAX_TIEBREAK_ROUNDS) {
        const tiebreak = startTiebreak(prev, leaders, nextRoundNum);
        const names = leaders.map((id) =>
          mode === 'player'
            ? updatedPlayers.find((p) => p.id === id)?.name || id
            : updatedTeams[id as TeamId]?.name || TEAM_META[id as TeamId]?.defaultName || id
        );
        setSuddenDeathBanner(tiebreakBanner(tiebreak, names));
        return {
          ...prev,
          roundNumber: nextRoundNum,
          maxRounds: prev.roundNumber + tiebreak.rounds,
          tiebreak,
          players: updatedPlayers,
          roundLog: updatedRoundLog,
          matchExtras,
          duvido: isDuvido ? undefined : prev.duvido,
          duvidoThemesWon: themeWins,
          temOuNaoTem: prev.temOuNaoTem ? { ...prev.temOuNaoTem, roundScore: { A: 0, B: 0, C: 0, D: 0 } } : undefined,
          proibido: prev.proibido ? { ...prev.proibido, roundScore: 0 } : undefined,
          teams: updatedTeams
        };
      }

      setSuddenDeathBanner(null);
      const isGameOver = reachedEnd;

      const clearedTemOuNaoTem = prev.temOuNaoTem
        ? { ...prev.temOuNaoTem, roundScore: { A: 0, B: 0, C: 0, D: 0 } }
        : undefined;
      const clearedProibido = prev.proibido
        ? { ...prev.proibido, roundScore: 0 }
        : undefined;

      if (isGameOver) {
        // Vencedor: nos jogos individuais e um jogador (a equipe dele nao leva a vitoria junto); nos de equipe,
        // a equipe. Empate depois das 3 rodadas extras: todos os empatados dividem a vitoria.
        const sharedVictory = leaders.length > 1;
        const winnerPlayerIds =
          mode === 'player'
            ? leaders
            : updatedPlayers.filter((p) => leaders.includes(p.team)).map((p) => p.id);
        const winnerTeams = mode === 'team' ? (leaders as TeamId[]) : [];
        const winnerTeam: TeamId | 'EMPATE' =
          sharedVictory || leaders.length === 0
            ? 'EMPATE'
            : mode === 'team'
            ? (leaders[0] as TeamId)
            : updatedPlayers.find((p) => p.id === leaders[0])?.team || 'EMPATE';
        const roundsPlayed = duvidoEndsEarly || duvidoShowWon || isFaixa || prev.tiebreak || desembola ? prev.roundNumber : prev.maxRounds;

        const historyItem: GameHistoryEntry = {
          id: 'match_' + Date.now(),
          gameId: prev.activeGame || 'limite',
          gameName: prev.activeGame ? GAME_NAMES[prev.activeGame] : 'JOGO',
          timestamp: Date.now(),
          winnerTeam,
          scoring: individual ? 'individual' : 'team',
          winnerPlayerIds,
          winnerTeams,
          sharedVictory,
          tiebreakRounds: prev.tiebreak?.round || 0,
          scoreA: newScoreA,
          scoreB: newScoreB,
          scoreC: newScoreC,
          scoreD: newScoreD,
          roundsPlayed,
          theme: prev.theme,
          playerScores: updatedPlayers.map((p) => ({
            id: p.id,
            name: p.name,
            avatar: p.avatar,
            team: p.team,
            score: p.score,
            roundsPlayed: p.roundsPlayed,
            roundsWon: p.roundsWon,
            accuracy: p.accuracy
          })),
          mvp: individual
            ? buildMatchMVPSnapshot(
                updatedPlayers,
                newScoreA,
                newScoreB,
                roundsPlayed,
                prev.teams.A.name,
                prev.teams.B.name
              )
            : buildTeamCollectiveMVPSnapshot(
                updatedPlayers,
                winnerTeam,
                isDuvido && winnerTeam !== 'EMPATE' ? teamScores[winnerTeam] : maxTeamScore,
                roundsPlayed,
                updatedTeams
              ),
          roundLog: updatedRoundLog
        };

        // Vitoria de equipe so nos jogos de equipe; empate final divide (cada equipe empatada leva a vitoria).
        const teamWin = (t: TeamId) => (winnerTeams.includes(t) ? 1 : 0);
        const updatedStats = {
          totalMatches: prev.sessionStats.totalMatches + 1,
          victoriesA: prev.sessionStats.victoriesA + teamWin('A'),
          victoriesB: prev.sessionStats.victoriesB + teamWin('B'),
          victoriesC: (prev.sessionStats.victoriesC || 0) + teamWin('C'),
          victoriesD: (prev.sessionStats.victoriesD || 0) + teamWin('D'),
          totalPointsA: prev.sessionStats.totalPointsA + newScoreA,
          totalPointsB: prev.sessionStats.totalPointsB + newScoreB,
          totalPointsC: (prev.sessionStats.totalPointsC || 0) + newScoreC,
          totalPointsD: (prev.sessionStats.totalPointsD || 0) + newScoreD,
          history: [...prev.sessionStats.history, historyItem]
        };

        const updatedMatchRoom = {
          ...prev,
          screen: 'game-over' as const,
          maxRounds: isFaixa || desembola ? roundsPlayed : prev.maxRounds,
          tiebreak: null,
          players: updatedPlayers,
          roundLog: updatedRoundLog,
          matchExtras,
          duvidoThemesWon: themeWins,
          temOuNaoTem: clearedTemOuNaoTem,
          proibido: clearedProibido,
          teams: updatedTeams,
          sessionStats: updatedStats
        };

        // Persist lifetime career statistics for Fixed Players in this match
        updateFixedPlayersAfterMatch(updatedMatchRoom);

        return updatedMatchRoom;
      }

      return {
        ...prev,
        roundNumber: nextRoundNum,
        players: updatedPlayers,
        roundLog: updatedRoundLog,
        matchExtras,
        duvido: isDuvido ? undefined : prev.duvido,
        duvidoThemesWon: themeWins,
        temOuNaoTem: clearedTemOuNaoTem,
        proibido: clearedProibido,
        teams: updatedTeams
      };
    };
