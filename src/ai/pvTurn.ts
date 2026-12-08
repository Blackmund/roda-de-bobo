/**
 * Perguntas e Verdades: as mesmas transições dos botões da TV ("Iniciar turno", "Concluir turno" e a vitória por
 * declarar a verdade), como funções puras, para a IA fechar a própria vez sem depender de alguém na TV.
 */
import type { GameRoom, Player } from '../types/game';
import { applyPVMatchWinner } from '../app/pvMatchWinner';
import { applyRoundEndTokenRecharge, checkMatchSeriesWin } from '../utils/perguntasEVerdadesEngine';
import { updateFixedPlayersAfterMatch } from '../utils/fixedPlayers';

type PVState = NonNullable<GameRoom['perguntasEVerdades']>;

/** Jogadores da partida na ordem da sala (a mesma ordem que a TV usa para a vez e o desempate). */
export function pvMatchPlayers(room: GameRoom): Player[] {
  const max = Math.min(6, Math.max(2, room.customConfig?.pvMaxPlayers || 6));
  return room.players.slice(0, max);
}

/** "Iniciar turno" depois da revelação do leilão. */
export function startPVTurn(room: GameRoom): GameRoom {
  const pv = room.perguntasEVerdades;
  if (!pv) return room;
  return {
    ...room,
    perguntasEVerdades: {
      ...pv,
      phase: 'PLAYER_ACTION',
      auctionRevealPending: false,
      auctionOutcomeType: null,
      timerSeconds: pv.turnTimerConfig,
      timerActive: pv.turnTimerConfig > 0
    }
  };
}

/** "Concluir turno (+2 fichas)": recarga, vez para o próximo da mesa e novo leilão. */
export function advancePVTurn(room: GameRoom): GameRoom {
  const pv = room.perguntasEVerdades;
  if (!pv) return room;
  const players = pvMatchPlayers(room);
  const recharged = applyRoundEndTokenRecharge(pv.tokens, pv.tokenAlertLight, 2);
  const current = players.findIndex((p) => p.id === pv.activeTurnPlayerId);
  const next = players[(current + 1) % Math.max(1, players.length)]?.id || players[0]?.id || null;
  const opponent = players.find((p) => p.id !== next)?.id || players[0]?.id || null;
  return {
    ...room,
    perguntasEVerdades: {
      ...pv,
      auctionRound: pv.auctionRound + 1,
      tokens: recharged.updatedTokens,
      tokenAlertLight: recharged.updatedAlertLights,
      currentBids: {},
      bidSubmitted: {},
      bettingPlayerIndex: 0,
      auctionWinnerId: null,
      auctionWinningBid: 0,
      auctionRevealPending: false,
      auctionOutcomeType: null,
      auctionTieMessage: null,
      activeTurnPlayerId: next,
      targetOpponentId: opponent,
      phase: 'TOKEN_AUCTION',
      timerSeconds: pv.tokenTimerConfig,
      timerActive: pv.tokenTimerConfig > 0
    }
  };
}

/** Vitória da rodada por declarar a verdade; se a série acabou, fecha a partida como a TV faz. */
export function awardPVRoundWin(room: GameRoom, winnerId: string, message: string): GameRoom {
  const pv = room.perguntasEVerdades;
  if (!pv) return room;
  const players = pvMatchPlayers(room);
  const totalMatchRounds = pv.totalMatchRounds || room.maxRounds || 1;
  const matchRoundNumber = pv.matchRoundNumber || 1;
  const wins = { ...(pv.roundWinsByPlayer || {}), [winnerId]: (pv.roundWinsByPlayer?.[winnerId] || 0) + 1 };
  const series = checkMatchSeriesWin(wins, totalMatchRounds, matchRoundNumber);
  const winner = players.find((p) => p.id === winnerId);
  if (series.matchFinished) {
    const finalId = series.matchWinnerPlayerId || winnerId;
    const finalName = players.find((p) => p.id === finalId)?.name || 'Jogador';
    const reason = totalMatchRounds > 1 ? `${finalName} descobriu as 8 cartas ${wins[finalId] || 1}x (Melhor de ${totalMatchRounds}) e venceu a partida!` : message;
    const finished = applyPVMatchWinner(room, finalId, reason);
    try {
      updateFixedPlayersAfterMatch(finished);
    } catch {
      // sem armazenamento local (simulador): as estatísticas dos jogadores fixos ficam como estão
    }
    return finished;
  }
  const required = Math.floor(Math.max(1, totalMatchRounds) / 2) + 1;
  return {
    ...room,
    perguntasEVerdades: {
      ...pv,
      phase: 'VICTORY',
      revealedCards: Object.fromEntries(players.map((p) => [p.id, new Array(8).fill(true)])),
      roundWinsByPlayer: wins,
      winnerPlayerId: winnerId,
      roundWinBannerMessage: `${winner?.name || 'Jogador'} DESCOBRIU AS 8 CARTAS E VENCEU A RODADA ${matchRoundNumber} DE ${totalMatchRounds}! (${wins[winnerId]}/${required} vitórias)`
    }
  };
}
