/**
 * Limita o crescimento do estado da sala a cada partida. Sem isso, a sala ia de ~22 KB a ~57 KB em 17 partidas
 * e era republicada inteira a cada mudanca. Os contadores da sessao (vitorias, pontos, totalMatches) nao mudam;
 * so as listas sao aparadas, mantendo as entradas mais novas.
 */
import type { GameRoom } from '../types/game';

/** partidas guardadas no historico da sessao (ranking, trofeus e a tela de estatisticas usam estas) */
export const MAX_HISTORY_ENTRIES = 30;
/** so as partidas mais recentes guardam o registro rodada a rodada (o resto fica com placar e vencedores) */
export const MAX_HISTORY_WITH_ROUND_LOG = 3;
/** assinaturas de conteudo ja usado (evita repetir pergunta/tema); as mais antigas podem voltar */
export const MAX_USED_SIGNATURES = 300;
/** perguntas feitas no Perguntas e Verdades (a lista fica com a mais nova primeiro) */
export const MAX_PV_QUESTION_HISTORY = 120;

export function limitRoomGrowth(room: GameRoom): GameRoom {
  let out = room;

  const history = room.sessionStats?.history;
  if (Array.isArray(history)) {
    const keepLogFrom = history.length - MAX_HISTORY_WITH_ROUND_LOG;
    const needsTrim =
      history.length > MAX_HISTORY_ENTRIES || history.some((h, i) => i < keepLogFrom && h && h.roundLog && h.roundLog.length > 0);
    if (needsTrim) {
      const kept = history.slice(-MAX_HISTORY_ENTRIES);
      const logFrom = kept.length - MAX_HISTORY_WITH_ROUND_LOG;
      out = {
        ...out,
        sessionStats: {
          ...out.sessionStats,
          history: kept.map((h, i) => (i < logFrom && h?.roundLog?.length ? { ...h, roundLog: undefined } : h))
        }
      };
    }
  }

  const sigs = room.usedRoundSignatures;
  if (Array.isArray(sigs) && sigs.length > MAX_USED_SIGNATURES) {
    out = { ...out, usedRoundSignatures: sigs.slice(-MAX_USED_SIGNATURES) };
  }

  const pv = room.perguntasEVerdades;
  if (pv && Array.isArray(pv.questionHistory) && pv.questionHistory.length > MAX_PV_QUESTION_HISTORY) {
    out = { ...out, perguntasEVerdades: { ...pv, questionHistory: pv.questionHistory.slice(0, MAX_PV_QUESTION_HISTORY) } };
  }

  return out;
}
