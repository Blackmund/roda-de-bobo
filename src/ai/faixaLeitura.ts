/**
 * Na Sua Faixa: como a IA "lê" a carta e o líder da rodada.
 *
 * O manual não prevê dica falada: o líder lê a pergunta e as cinco respostas em voz alta, marca a linha em segredo
 * e as barras são colocadas em ordem. A informação pública é a carta, as linhas já reveladas do líder e as barras
 * colocadas antes. A IA usa só isso:
 *
 * 1. Leitura da carta (`faixaCardReading`): um banco de expressões em português classifica cada resposta como
 *    recusa/extremo baixo, moderada ou exagero/extremo alto. Respostas moderadas são as mais escolhidas por quem
 *    responde com sinceridade, e os exageros nas pontas aparecem menos. Daí sai o centro provável da faixa.
 * 2. Histórico do líder (`faixaLeaderTendency`): linhas reveladas do mesmo tema valem mais; as de outros temas
 *    mostram o jeito geral da pessoa (mais ousada ou mais cautelosa).
 * 3. Barras já colocadas: indicam onde os outros acham que está a linha (peso pequeno).
 *
 * Quando o líder é uma IA, ele responde com uma personalidade fixa por partida e por tema (`faixaBotLine`), que os
 * outros só conhecem pelas linhas reveladas.
 */
import type { FaixaFace, FaixaTema } from '../data/naSuaFaixaBank';
import { FAIXA_LENGTH, faixaWidth, type FaixaGuess, type FaixaPoints, type FaixaState } from '../utils/naSuaFaixaEngine';
import { gauss } from './bots';

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const POSITIONS = [0, 250, 500, 750, 1000];
/** Sem outra pista, as pessoas tendem ao meio da régua. */
const BASE = [0.8, 1, 1.12, 1, 0.8];

/** Recusa, adiamento, "só olho": pouca gente se assume aqui. */
const LOW = /\b(passo|prefiro|deixo|sigo|fico|mantenho|proponho outro|sugiro outro|espero o|peco comida|saio como|libero|so quero|so a plateia|so o destino|so quando|so pratico|so sinto|torco de longe|adio)\b/;
/** Exagero ou entrega total: também é raro. */
const HIGH = /\b(tudo|todos|todas|inteir|completo|ate o|ate a|ate as|ate os|ate amanhecer|ate sobre|antes ate|de cabeca|capitanear|puxo a fila|mesmo dia|ja estou|ja penso|ja imagino|so deles|borda do mapa|varias|mais que o filme)\b/;
/** Medidas comedidas: a escolha mais comum. */
const MODERATE = /\b(algum|alguns|algumas|basico|simples|se for|pontinha|um passo|uma cena|um minuto|poucos minutos|olho|confiro|reviso|separo|anoto|tento|testo|explico|combino|pergunto|entro numa|tiro uma foto|faco um comentario|so ajudo)\b/;

export interface FaixaReading {
  /** peso de cada uma das 5 respostas (soma 1) */
  weights: number[];
  /** centro provável da linha, de 0 a 1000 */
  center: number;
}

/** Lê a face da carta e devolve o peso de cada resposta e o centro provável. */
export function faixaCardReading(face: Pick<FaixaFace, 'respostas'> | undefined): FaixaReading {
  const raw = POSITIONS.map((_, i) => {
    const text = fold(face?.respostas[i] || '');
    let w = BASE[i];
    if (MODERATE.test(text)) w *= 1.3;
    if (LOW.test(text)) w *= i <= 1 ? 0.7 : 0.9;
    if (HIGH.test(text)) w *= i >= 3 ? 0.65 : 0.9;
    return w;
  });
  const total = raw.reduce((a, b) => a + b, 0);
  const weights = raw.map((w) => w / total);
  return { weights, center: weights.reduce((sum, w, i) => sum + w * POSITIONS[i], 0) };
}

/** Número estável de -1 a 1 para um texto (traço de personalidade de uma IA). */
function trait(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) / 0xffffffff) * 2 - 1;
}

/** Linha honesta de uma IA líder: o centro da carta mais o jeito dela, fixo na partida e por tema. */
export function faixaBotLine(s: FaixaState, botId: string, face: FaixaFace | undefined): number {
  const match = String(s.usedCards[0] ?? 0);
  const general = trait(`${botId}|${match}|geral`);
  const byTheme = trait(`${botId}|${match}|${face?.tema ?? ''}`);
  const value = faixaCardReading(face).center + byTheme * 150 + general * 210 + gauss() * 70;
  return Math.max(0, Math.min(FAIXA_LENGTH, Math.round(value)));
}

export interface LeaderTendency {
  /** deslocamento estimado em relação ao centro da carta */
  offset: number;
  /** quanto de evidência sustenta a estimativa (pesos somados) */
  evidence: number;
}

/**
 * Jeito do líder pelas linhas já reveladas. As do mesmo tema pesam 1 e as de outros temas 0,6; a estimativa
 * encolhe para 0 quando há pouca evidência (como alguém que ainda está conhecendo a pessoa).
 */
export function faixaLeaderTendency(s: FaixaState, tema: FaixaTema | undefined, sameThemeOnly = false): LeaderTendency {
  let weighted = 0;
  let evidence = 0;
  for (const o of s.observations) {
    if (o.playerId !== s.subjectId) continue;
    const w = o.tema === tema ? 1 : sameThemeOnly ? 0 : 0.6;
    weighted += w * (o.answer - FAIXA_LENGTH / 2);
    evidence += w;
  }
  return { offset: weighted / (evidence + 0.5), evidence };
}

const erf = (x: number) => {
  // Abramowitz-Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496735) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
};
const cdf = (x: number, mean: number, sd: number) => 0.5 * (1 + erf((x - mean) / (sd * Math.SQRT2)));

/** Barra de maior retorno esperado para uma linha ~ Normal(center, sd). */
export function bestFaixaBar(center: number, sd: number, values: readonly FaixaPoints[]): FaixaGuess {
  let best: FaixaGuess = { value: values[0], start: 0 };
  let bestEv = -1;
  for (const value of values) {
    const width = faixaWidth(value);
    const start = Math.max(0, Math.min(FAIXA_LENGTH - width, Math.round(center - width / 2)));
    const ev = value * (cdf(start + width, center, sd) - cdf(start, center, sd));
    if (ev > bestEv) {
      bestEv = ev;
      best = { value, start };
    }
  }
  return best;
}
