import type { BPState, ComTerraState, GameRoom, Player, TeamId } from '../types/game';
import { isTurnBasedGame } from '../config/gameLimits';
import { bpCurrent, bpRemovePlayer, bpScore, bpSkipTurn } from '../utils/bpEngine';
import { currentPlayerId as ctCurrentPlayerId, forceAdvance } from '../utils/comTerraEngine';
import { cancelFaixaRound, faixaTurn } from '../utils/naSuaFaixaEngine';
import { nextSearchingPlayer } from '../utils/quemSouEuEngine';
import { nextPlayerId } from '../utils/respostasEngine';

/**
 * Controle de vez pela TV, para quando um jogador some no meio de um jogo de vez:
 * - "Pular a vez": quem esta na vez perde a vez, sem pontos, e o jogo segue;
 * - "Tirar da rodada" / removePlayer: limpa o jogador do estado de cada jogo (ordem de vez, papeis, palpites).
 */

const without = <T,>(rec: Record<string, T> | undefined, id: string): Record<string, T> => {
  const out = { ...(rec || {}) };
  delete out[id];
  return out;
};

/** Com Terra (Arquiteto/Barenpark): aplica a acao e, se a partida acabou, grava os pontos e vai ao resumo. */
function withBP(ct: ComTerraState, fn: (bp: BPState) => BPState): ComTerraState {
  if (!ct.bp) return ct;
  const bp = fn(ct.bp);
  if (bp === ct.bp) return ct;
  if (!bp.finished) return { ...ct, bp };
  const pointsAwarded: Record<string, number> = {};
  bp.order.forEach((id) => (pointsAwarded[id] = bpScore(bp, id)));
  return { ...ct, bp, phase: 'SUMMARY', pointsAwarded };
}

/** Quem esta na vez agora (null quando o jogo nao e de vez ou ninguem esta na vez). */
export function currentTurnPlayerId(room: GameRoom): string | null {
  switch (room.activeGame) {
    case 'na-sua-faixa':
      return room.naSuaFaixa && room.naSuaFaixa.phase !== 'REVEAL' && room.naSuaFaixa.phase !== 'COVERED'
        ? faixaTurn(room.naSuaFaixa) ?? null
        : null;
    case 'quem-sou-eu':
    case 'onde-estou':
      return room.quemSouEu?.phase === 'PLAYING' ? room.quemSouEu.turnPlayerId || null : null;
    case 'respostas-sem-perguntas':
      return room.respostasSemPerguntas?.phase === 'PLAYING' ? room.respostasSemPerguntas.turnPlayerId || null : null;
    case 'pontinhos':
      return room.pontinhos?.phase === 'PLAYING' ? room.pontinhos.turnPlayerId || null : null;
    case 'nota':
      return room.nota && room.nota.phase !== 'STEP_4_REVEAL' && room.nota.phase !== 'REVEAL' ? room.nota.speakerPlayerId : null;
    case 'com-terra': {
      const ct = room.comTerra;
      if (!ct || ct.phase === 'SUMMARY') return null;
      return ct.bp ? bpCurrent(ct.bp) : ctCurrentPlayerId(ct);
    }
    case 'perguntas-e-verdades':
      return room.perguntasEVerdades?.phase === 'PLAYER_ACTION' ? room.perguntasEVerdades.activeTurnPlayerId || null : null;
    default:
      return null;
  }
}

/** A TV mostra "Pular a vez" / "Tirar da rodada"? */
export function canControlTurn(room: GameRoom): boolean {
  return room.screen === 'playing' && isTurnBasedGame(room.activeGame) && !!currentTurnPlayerId(room);
}

/** Quem esta na vez perde a vez (sem pontos) e o jogo segue para o proximo. */
export function skipTurn(room: GameRoom): GameRoom {
  const pid = currentTurnPlayerId(room);
  if (!pid) return room;
  const ids = room.players.map((p) => p.id);
  switch (room.activeGame) {
    case 'na-sua-faixa': {
      const s = room.naSuaFaixa!;
      // o dono da carta sumiu (escolher lado, marcar ou revelar a linha): a carta e anulada, sem pontos
      if (s.phase !== 'GUESS') return { ...room, naSuaFaixa: cancelFaixaRound(s) };
      const turnIndex = s.turnIndex + 1;
      return { ...room, naSuaFaixa: { ...s, turnIndex, phase: turnIndex >= s.playerIds.length ? 'COVERED' : 'GUESS' } };
    }
    case 'quem-sou-eu':
    case 'onde-estou': {
      const s = room.quemSouEu!;
      return { ...room, quemSouEu: { ...s, turnPlayerId: nextSearchingPlayer(s, pid) ?? s.turnPlayerId } };
    }
    case 'respostas-sem-perguntas': {
      const s = room.respostasSemPerguntas!;
      return { ...room, respostasSemPerguntas: { ...s, turnPlayerId: nextPlayerId(ids, pid), step: 'pick' } };
    }
    case 'pontinhos': {
      const s = room.pontinhos!;
      return { ...room, pontinhos: { ...s, turnPlayerId: nextPlayerId(ids, pid) } };
    }
    case 'nota': {
      // quem ia contar a nota sumiu: a vez passa para o proximo, que sorteia uma nota nova
      const s = room.nota!;
      return {
        ...room,
        nota: {
          ...s,
          speakerPlayerId: nextPlayerId(ids, pid),
          phase: 'STEP_1_DRAW',
          drawSubState: 'BLINDFOLD_WARNING',
          secretScore: undefined,
          votes: without(s.votes, pid)
        }
      };
    }
    case 'com-terra': {
      const ct = room.comTerra!;
      return { ...room, comTerra: ct.bp ? withBP(ct, bpSkipTurn) : forceAdvance(ct) };
    }
    case 'perguntas-e-verdades': {
      const s = room.perguntasEVerdades!;
      const table = ids.filter((id) => Object.hasOwn(s.tokens, id) && !room.players.find((p) => p.id === id)?.waitingNextRound);
      const next = nextPlayerId(table.length ? table : ids, pid);
      return {
        ...room,
        perguntasEVerdades: {
          ...s,
          phase: 'TOKEN_AUCTION',
          auctionRound: s.auctionRound + 1,
          activeTurnPlayerId: next,
          targetOpponentId: table.find((id) => id !== next) ?? s.targetOpponentId,
          currentBids: {},
          bidSubmitted: {},
          bettingPlayerIndex: 0,
          auctionWinnerId: null,
          auctionWinningBid: 0,
          auctionRevealPending: false,
          auctionOutcomeType: null,
          auctionTieMessage: null,
          timerSeconds: s.tokenTimerConfig,
          timerActive: s.tokenTimerConfig > 0
        }
      };
    }
    default:
      return room;
  }
}

/** Troca um papel de equipe (mimico, quem desenha...) por outro membro da mesma equipe que continua na sala. */
function replaceRole(players: Player[], team: TeamId | undefined, current: string | undefined, removed: string, avoid?: string) {
  if (current !== removed) return current;
  const mate = players.find((p) => p.id !== removed && p.id !== avoid && (!team || p.team === team));
  return mate?.id ?? current;
}

/**
 * Tira o jogador do estado do jogo em andamento (chamado por removePlayer e por "Tirar da rodada").
 * `players` e a lista ja sem o jogador.
 */
export function removePlayerFromGameState(room: GameRoom, pid: string, players: Player[] = room.players.filter((p) => p.id !== pid)): GameRoom {
  const ids = players.map((p) => p.id);
  let next: GameRoom = { ...room };
  if (room.naSuaFaixa) {
    const s = room.naSuaFaixa;
    if (s.playerIds.includes(pid)) {
      if (s.subjectId === pid) {
        next.naSuaFaixa = { ...cancelFaixaRound(s), playerIds: s.playerIds.filter((id) => id !== pid) };
      } else {
        const playerIds = s.playerIds.filter((id) => id !== pid);
        const guesses = without(s.guesses, pid);
        const pointsAwarded = without(s.pointsAwarded, pid);
        // a vez de palpite continua de quem ainda nao palpitou
        const turnIndex = s.phase === 'GUESS' ? Object.keys(guesses).length + 1 : Math.min(s.turnIndex, playerIds.length);
        const phase = s.phase === 'GUESS' && turnIndex >= playerIds.length ? 'COVERED' : s.phase;
        next.naSuaFaixa = { ...s, playerIds, guesses, pointsAwarded, turnIndex, phase };
      }
    }
  }
  if (room.quemSouEu) {
    const s = room.quemSouEu;
    const entries = s.entries.filter((e) => e.playerId !== pid);
    let turnPlayerId = s.turnPlayerId;
    if (turnPlayerId === pid) turnPlayerId = nextSearchingPlayer(s, pid) ?? '';
    const searching = entries.some((e) => e.status === 'searching');
    next.quemSouEu = {
      ...s,
      entries,
      turnPlayerId,
      pointsAwarded: without(s.pointsAwarded, pid),
      phase: s.phase === 'PLAYING' && !searching ? 'SUMMARY' : s.phase
    };
  }
  if (room.respostasSemPerguntas) {
    const s = room.respostasSemPerguntas;
    next.respostasSemPerguntas = {
      ...s,
      turnPlayerId: s.turnPlayerId === pid ? nextPlayerId([...ids, pid], pid) : s.turnPlayerId,
      pointsAwarded: without(s.pointsAwarded, pid)
    };
  }
  if (room.pontinhos) {
    const s = room.pontinhos;
    next.pontinhos = {
      ...s,
      turnPlayerId: s.turnPlayerId === pid ? nextPlayerId([...ids, pid], pid) : s.turnPlayerId,
      pointsAwarded: without(s.pointsAwarded, pid)
    };
  }
  if (room.geoguess) {
    const s = room.geoguess;
    next.geoguess = { ...s, guesses: without(s.guesses, pid), solvedAt: without(s.solvedAt, pid), pointsAwarded: without(s.pointsAwarded, pid) };
  }
  if (room.nota) {
    const s = room.nota;
    next.nota = {
      ...s,
      votes: without(s.votes, pid),
      pointsAwarded: without(s.pointsAwarded, pid),
      selectedCorrectPlayerIds: (s.selectedCorrectPlayerIds || []).filter((id) => id !== pid),
      correctVoters: (s.correctVoters || []).filter((id) => id !== pid)
    };
    if (s.speakerPlayerId === pid && ids.length > 0) {
      next.nota = { ...next.nota, speakerPlayerId: nextPlayerId([...ids, pid], pid), phase: 'STEP_1_DRAW', drawSubState: 'BLINDFOLD_WARNING', secretScore: undefined };
    }
  }
  if (room.limite) {
    const s = room.limite;
    next.limite = {
      ...s,
      guesses: without(s.guesses, pid),
      submittedPlayers: (s.submittedPlayers || []).filter((id) => id !== pid),
      pointsAwarded: without(s.pointsAwarded, pid)
    };
  }
  if (room.adedanha) {
    const s = room.adedanha;
    next.adedanha = {
      ...s,
      playerIds: s.playerIds.filter((id) => id !== pid),
      submitted: without(s.submitted, pid),
      stopVotes: without(s.stopVotes, pid),
      pointsAwarded: s.pointsAwarded ? without(s.pointsAwarded, pid) : s.pointsAwarded
    };
  }
  if (room.repetente) {
    const s = room.repetente;
    next.repetente = {
      ...s,
      groups: s.groups.map((g) => ({ ...g, playerIds: g.playerIds.filter((id) => id !== pid) })),
      answers: without(s.answers, pid)
    };
  }
  if (room.comTerra) {
    const ct = room.comTerra;
    if (ct.bp) {
      next.comTerra = withBP(ct, (bp) => bpRemovePlayer(bp, pid));
      if (next.comTerra.phase !== 'SUMMARY') next.comTerra = { ...next.comTerra, order: ct.order.filter((id) => id !== pid) };
    } else if (ct.order.includes(pid)) {
      const base = ctCurrentPlayerId(ct) === pid ? forceAdvance(ct) : ct;
      const hand = { ...(base.hand || {}) };
      delete hand[pid];
      const order = base.order.filter((id) => id !== pid);
      const queue = (base.queue || []).filter((id) => id !== pid);
      const curIdx = (base.queue || []).indexOf(pid);
      const turnIdx = curIdx >= 0 && curIdx < base.turnIdx ? base.turnIdx - 1 : Math.min(base.turnIdx, Math.max(0, queue.length - 1));
      next.comTerra = { ...base, order, queue, turnIdx, hand, pending: (base.pending || []).filter((p) => p.playerId !== pid) };
    }
  }
  if (room.perguntasEVerdades) {
    const s = room.perguntasEVerdades;
    if (Object.hasOwn(s.tokens, pid)) {
      const rest = players.filter((p) => !p.waitingNextRound && Object.hasOwn(s.tokens, p.id)).map((p) => p.id);
      const turn = s.activeTurnPlayerId === pid ? rest[0] ?? null : s.activeTurnPlayerId;
      const target = s.targetOpponentId;
      const submitted = without(s.bidSubmitted, pid);
      const nextBidder = rest.findIndex((id) => !submitted[id]);
      next.perguntasEVerdades = {
        ...s,
        currentBids: without(s.currentBids, pid),
        bidSubmitted: submitted,
        bettingPlayerIndex: nextBidder < 0 ? Math.max(0, rest.length - 1) : nextBidder,
        activeTurnPlayerId: turn,
        targetOpponentId: target && target !== turn && rest.includes(target) ? target : rest.find((id) => id !== turn) ?? null
      };
    }
  }
  const pl = players;
  if (room.mimica) {
    const s = room.mimica;
    const mime = replaceRole(pl, s.mimeTeam, s.mimePlayerId, pid);
    next.mimica = { ...s, mimePlayerId: mime || s.mimePlayerId, guesserPlayerId: replaceRole(pl, s.mimeTeam, s.guesserPlayerId, pid, mime) };
  }
  if (room.megaResenha) {
    const s = room.megaResenha;
    const giver = replaceRole(pl, s.team, s.giverPlayerId, pid);
    next.megaResenha = { ...s, giverPlayerId: giver || s.giverPlayerId, guesserPlayerId: replaceRole(pl, s.team, s.guesserPlayerId, pid, giver) };
  }
  if (room.comoEuPinto) {
    const s = room.comoEuPinto;
    const drawer = replaceRole(pl, s.drawTeam, s.drawerPlayerId, pid);
    next.comoEuPinto = { ...s, drawerPlayerId: drawer || s.drawerPlayerId, guesserPlayerId: replaceRole(pl, s.drawTeam, s.guesserPlayerId, pid, drawer) };
  }
  if (room.proibido) {
    const s = room.proibido;
    const speaker = replaceRole(pl, s.speakerTeam, s.speakerPlayerId, pid) || s.speakerPlayerId;
    next.proibido = {
      ...s,
      speakerPlayerId: speaker,
      guesserPlayerId: replaceRole(pl, s.speakerTeam, s.guesserPlayerId, pid, speaker) || s.guesserPlayerId,
      refereePlayerId: replaceRole(pl, s.refereeTeam, s.refereePlayerId, pid)
    };
  }
  if (room.duvido) {
    const s = room.duvido;
    const swap = (rec: Partial<Record<TeamId, string>>) =>
      Object.fromEntries(
        Object.entries(rec || {}).map(([t, id]) => [t, replaceRole(pl, t as TeamId, id as string, pid) ?? id])
      ) as typeof rec;
    next.duvido = { ...s, blindfoldedPlayers: swap(s.blindfoldedPlayers) as typeof s.blindfoldedPlayers, negotiators: swap(s.negotiators) as typeof s.negotiators };
  }
  if (room.tiebreak?.mode === 'player' && room.tiebreak.contenders.includes(pid)) {
    next.tiebreak = { ...room.tiebreak, contenders: room.tiebreak.contenders.filter((id) => id !== pid) };
  }
  return next;
}

/** "Tirar da rodada": o jogador sai do jogo em andamento, mas continua na sala (volta na proxima partida). */
export function removeFromRound(room: GameRoom, pid: string): GameRoom {
  const others = room.players.filter((p) => p.id !== pid);
  const cleaned = removePlayerFromGameState(room, pid, others);
  return {
    ...cleaned,
    players: room.players.map((p) => (p.id === pid ? { ...p, waitingNextRound: true } : p))
  };
}
