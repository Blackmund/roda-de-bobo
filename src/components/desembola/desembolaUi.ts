import { CloudFog, Droplets, RotateCw, Snowflake } from 'lucide-react';
import type { DesembolaConfig, DesembolaMode, DesembolaPlayerResult, DesembolaPrank, DesembolaReply, DesembolaState } from '../../types/desembola';

export const DES_MODES: Record<DesembolaMode, { label: string; notes: string[] }> = {
  festa: {
    label: 'Festa',
    notes: [
      'Todos puxam palavras do mesmo tabuleiro, cada um no seu celular',
      'Palavra que só você achou vale o dobro na pontuação Festa',
      'Quem faz mais pontos na rodada ganha uma estrela; no fim, vence quem tem mais estrelas'
    ]
  },
  diario: {
    label: 'Desafio diário',
    notes: [
      'O tabuleiro do dia é o mesmo em todas as salas e muda à meia-noite de Brasília',
      'Regras fixas: 4×4, 90 segundos, 3 letras ou mais e uma rodada',
      'Vence quem fizer mais pontos na sala'
    ]
  },
  sobrevivencia: {
    label: 'Sobrevivência',
    notes: [
      'Cada um tem o próprio tabuleiro e um fio que não para de encurtar',
      'Cada palavra devolve fio, e as maiores devolvem mais; o tabuleiro cresce até 6×6',
      'Vence quem ficar mais tempo sem o fio arrebentar'
    ]
  }
};

export const DES_PRANKS: Record<DesembolaPrank, { label: string; hit: string; Icon: typeof Snowflake }> = {
  giro: { label: 'Giro', hit: 'Seu tabuleiro virou', Icon: RotateCw },
  gelo: { label: 'Gelo', hit: 'Você congelou', Icon: Snowflake },
  neblina: { label: 'Neblina', hit: 'Neblina no tabuleiro', Icon: CloudFog },
  tinta: { label: 'Tinta', hit: 'Tinta no tabuleiro', Icon: Droplets }
};

export function replyText(reply: DesembolaReply, minLength: number): string {
  if (reply.ok) return 'Desembolou!';
  switch (reply.reason) {
    case 'short': return `Use ${minLength} letras ou mais`;
    case 'duplicate': return 'Você já achou essa';
    case 'dictionary': return 'Não está na lista';
    case 'closed': return 'O tempo acabou';
    case 'path': return 'As letras precisam ser vizinhas';
    default: return 'Não chegou. Tente de novo';
  }
}

export const relogio = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const plural = (n: number, um: string, muitos: string) => `${n} ${n === 1 ? um : muitos}`;

export const isLastRound = (s: DesembolaState) => s.config.rounds !== 0 && s.round >= s.config.rounds;
export const roundLabel = (s: DesembolaState) =>
  s.config.mode !== 'festa' ? DES_MODES[s.config.mode].label : s.config.rounds ? `Rodada ${s.round} de ${s.config.rounds}` : `Rodada ${s.round}`;
export const minLabel = (c: DesembolaConfig) => `${c.minLength} letras ou mais`;

/** Separa a palavra em peças: o "QU" ocupa uma casa só. */
export const pecas = (word: string) => word.toUpperCase().match(/QU|./gu) ?? [];

export interface Contagem { word: string; path: number[]; unique: boolean; by: Array<{ playerId: string; points: number }> }

/** Ordem da revelação na TV: primeiro as palavras em comum, depois as únicas; em cada grupo, da menor para a maior. */
export function contagem(results: readonly DesembolaPlayerResult[]): Contagem[] {
  const byWord = new Map<string, Contagem>();
  for (const r of results) {
    for (const w of r.words) {
      const item = byWord.get(w.word) ?? { word: w.word, path: w.path, unique: w.unique, by: [] };
      item.by.push({ playerId: r.playerId, points: w.points });
      byWord.set(w.word, item);
    }
  }
  return [...byWord.values()].sort((a, b) =>
    Number(a.by.length === 1) - Number(b.by.length === 1) || a.word.length - b.word.length || a.word.localeCompare(b.word));
}

/** Colocação da rodada, com empate dividindo o lugar (1º, 1º, 3º). */
export function colocacao(results: readonly DesembolaPlayerResult[], mode: DesembolaMode) {
  const value = (r: DesembolaPlayerResult) => (mode === 'sobrevivencia' ? r.survivedMs ?? 0 : r.points);
  return [...results]
    .sort((a, b) => value(b) - value(a))
    .map((r) => ({ ...r, value: value(r), place: results.filter((o) => value(o) > value(r)).length + 1 }));
}

/** Comprimento de um fio cheio na Sobrevivência; acima disso o desenho fica cheio e o número continua certo. */
export const VIDA_CHEIA_MS = 60000;
