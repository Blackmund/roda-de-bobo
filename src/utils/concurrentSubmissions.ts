import type { GameRoom } from '../types/game';

/**
 * Cada celular manda a sala inteira, montada sobre a copia que ele tinha. Quando dois celulares (ou um celular e uma
 * IA, que joga na TV) entregam ao mesmo tempo, o estado que chega por ultimo nao traz a entrega do outro e, aplicado
 * como esta, a apagaria. Aqui o host devolve ao estado recebido as entregas por jogador que ele ja tinha e que
 * sumiram, mas so enquanto a mesma rodada ainda recebe entregas. Nunca troca um valor que veio no estado recebido.
 *
 * Retorna o proprio `incoming` quando nao ha nada a repor.
 */
export function mergeConcurrentSubmissions(local: GameRoom, incoming: GameRoom): GameRoom {
  if (!local || !incoming) return incoming;
  if (
    local.roomId !== incoming.roomId ||
    local.screen !== 'playing' ||
    incoming.screen !== 'playing' ||
    !incoming.activeGame ||
    local.activeGame !== incoming.activeGame ||
    local.roundNumber !== incoming.roundNumber
  ) {
    return incoming;
  }

  switch (incoming.activeGame) {
    case 'limite':
      return mergeLimite(local, incoming);
    case 'repetente':
      return mergeRepetente(local, incoming);
    case 'perguntas-e-verdades':
      return mergePerguntasEVerdades(local, incoming);
    case 'adedanha':
      return mergeAdedanhaStopVotes(local, incoming);
    case 'na-sua-faixa':
      return mergeFaixa(local, incoming);
    default:
      return incoming;
  }
}

/** Copia para `into` as chaves de `from` que faltam nele. Devolve o mesmo objeto quando nao falta nada. */
function fillMissing<T>(into: Record<string, T> | undefined, from: Record<string, T> | undefined): Record<string, T> | undefined {
  if (!from) return into;
  let out: Record<string, T> | undefined;
  for (const [k, v] of Object.entries(from)) {
    if (into && Object.prototype.hasOwnProperty.call(into, k)) continue;
    if (!out) out = { ...(into || {}) };
    out[k] = v;
  }
  return out || into;
}

/** Marcas que so vao de falso para verdadeiro dentro da rodada (ex.: carta de poder usada): verdadeiro vence. */
function keepTrue(into: Record<string, boolean> | undefined, from: Record<string, boolean> | undefined): Record<string, boolean> | undefined {
  if (!from) return into;
  let out: Record<string, boolean> | undefined;
  for (const [k, v] of Object.entries(from)) {
    if (!v || into?.[k]) continue;
    if (!out) out = { ...(into || {}) };
    out[k] = true;
  }
  return out || into;
}

const OPEN_LIMITE_PHASES = new Set(['QUESTION', 'SECRET_GUESS', 'CALL_TIMEOUT']);

function mergeLimite(local: GameRoom, incoming: GameRoom): GameRoom {
  const a = local.limite;
  const b = incoming.limite;
  if (!a || !b) return incoming;
  if (a.roundData?.pergunta !== b.roundData?.pergunta) return incoming;
  // depois da revelacao o resultado ja foi calculado com as entregas que havia: nao mexe
  if (!OPEN_LIMITE_PHASES.has(b.phase)) return incoming;

  const guesses = fillMissing(b.guesses, a.guesses) || {};
  const powerCardsPlayed = fillMissing(b.powerCardsPlayed, a.powerCardsPlayed) || {};
  const usedPowerCardsByPlayer = keepTrue(b.usedPowerCardsByPlayer, a.usedPowerCardsByPlayer);
  const submitted = b.submittedPlayers || [];
  const extraSubmitted = (a.submittedPlayers || []).filter((id) => !submitted.includes(id));

  if (
    guesses === b.guesses &&
    powerCardsPlayed === b.powerCardsPlayed &&
    usedPowerCardsByPlayer === b.usedPowerCardsByPlayer &&
    extraSubmitted.length === 0
  ) {
    return incoming;
  }
  return {
    ...incoming,
    limite: {
      ...b,
      guesses,
      powerCardsPlayed,
      usedPowerCardsByPlayer,
      submittedPlayers: extraSubmitted.length ? [...submitted, ...extraSubmitted] : submitted
    }
  };
}

function mergeRepetente(local: GameRoom, incoming: GameRoom): GameRoom {
  const a = local.repetente;
  const b = incoming.repetente;
  if (!a || !b || b.phase !== 'WRITING' || a.theme !== b.theme) return incoming;
  const answers = fillMissing(b.answers, a.answers);
  if (answers === b.answers) return incoming;
  return { ...incoming, repetente: { ...b, answers: answers || {} } };
}

function mergePerguntasEVerdades(local: GameRoom, incoming: GameRoom): GameRoom {
  const a = local.perguntasEVerdades;
  const b = incoming.perguntasEVerdades;
  if (!a || !b) return incoming;
  if (a.phase !== b.phase || a.auctionRound !== b.auctionRound || a.matchRoundNumber !== b.matchRoundNumber) return incoming;

  // so o leilao: os mapas de lance comecam vazios, entao chave ausente = lance que ainda nao chegou.
  // (Na montagem das maos as chaves ja existem desde o inicio e "desmarcar" e uma jogada valida.)
  if (b.phase === 'TOKEN_AUCTION') {
    const currentBids = fillMissing(b.currentBids, a.currentBids);
    const bidSubmitted = fillMissing(b.bidSubmitted, a.bidSubmitted);
    if (currentBids === b.currentBids && bidSubmitted === b.bidSubmitted) return incoming;
    return {
      ...incoming,
      perguntasEVerdades: { ...b, currentBids: currentBids || {}, bidSubmitted: bidSubmitted || {} }
    };
  }

  return incoming;
}

function mergeAdedanhaStopVotes(local: GameRoom, incoming: GameRoom): GameRoom {
  const a = local.adedanha;
  const b = incoming.adedanha;
  if (!a || !b || a.letter !== b.letter) return incoming;
  if (b.phase !== 'WRITING' && b.phase !== 'STOPPING') return incoming;
  const stopVotes = fillMissing(b.stopVotes, a.stopVotes);
  if (stopVotes === b.stopVotes) return incoming;
  return { ...incoming, adedanha: { ...b, stopVotes } };
}

function mergeFaixa(local: GameRoom, incoming: GameRoom): GameRoom {
  const a = local.naSuaFaixa;
  const b = incoming.naSuaFaixa;
  if (!a || !b || a.id !== b.id) return incoming;
  if (b.phase === 'REVEAL') return incoming;
  if (a.phase === 'REVEAL' || b.phase === 'ANSWER') {
    return a.phase === 'ANSWER' ? incoming : { ...incoming, naSuaFaixa: a };
  }
  const guesses = fillMissing(b.guesses, a.guesses);
  return guesses === b.guesses ? incoming : { ...incoming, naSuaFaixa: { ...b, guesses: guesses || {} } };
}
