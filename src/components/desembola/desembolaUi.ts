import { CloudFog, Droplets, RotateCw, Snowflake } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { desembolaDrain } from '../../types/desembola';
import type { DesembolaConfig, DesembolaMode, DesembolaPlayerResult, DesembolaPrank, DesembolaReply, DesembolaState } from '../../types/desembola';
import { useNow } from '../adedanha/useAdedanhaDriver';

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
    case 'device': return 'Este lugar está com outro celular. Peça para tirar você da sala e entre de novo';
    case 'path': return 'As letras precisam ser vizinhas';
    default: return 'Não chegou. Tente de novo';
  }
}

export const relogio = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const plural = (n: number, um: string, muitos: string) => `${n} ${n === 1 ? um : muitos}`;

export const isLastRound = (s: DesembolaState) => {
  const { rounds } = s.nextConfig ?? s.config;
  return rounds !== 0 && s.round >= rounds;
};
export const roundLabel = (s: DesembolaState) =>
  [s.config.mode === 'festa' ? '' : DES_MODES[s.config.mode].label,
    s.config.rounds === 1 && s.config.mode !== 'festa' ? '' : s.config.rounds ? `Rodada ${s.round} de ${s.config.rounds}` : `Rodada ${s.round}`
  ].filter(Boolean).join(' · ');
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
  // Na Sobrevivência, mesmo tempo em segundos desempata por palavras, como no motor.
  const acima = (a: DesembolaPlayerResult, b: DesembolaPlayerResult) =>
    b.points - a.points || (mode === 'sobrevivencia' ? b.words.length - a.words.length : 0);
  return [...results]
    .sort((a, b) => acima(a, b))
    .map((r) => ({ ...r, value: value(r), place: results.filter((o) => acima(o, r) < 0).length + 1 }));
}

/** Na Sobrevivência o gasto acelera: o desenho mostra a parte do fio que resta, e não os segundos. */
export const fioRestante = (now: number, expiresAt: number, startsAt: number) =>
  Math.max(0, Math.min(1, desembolaDrain(Math.max(now, startsAt), Math.max(expiresAt, startsAt), startsAt) / 100));

export const metaTexto = (g: DesembolaPlayerResult['goals'][number]) =>
  g.kind === 'total' ? `${g.target} palavras` : g.kind === 'exact' ? `${g.target} palavras de ${g.length} letras` : `${g.target} palavras com ${g.length} letras ou mais`;

/** A hora da TV. Os prazos da rodada vêm dela, e o relógio do celular pode estar adiantado ou atrasado. Atraso comum de rede não conta. */
export function useHoraDaTv(state: DesembolaState | undefined, ms: number): number {
  const now = useNow(true, ms);
  const visto = useRef<{ revision: string; diff?: number }>(undefined);
  const revision = `${state?.id}:${state?.revision}`;
  useEffect(() => {
    if (state?.sentAt === undefined || visto.current?.revision === revision) return;
    const diff = Date.now() - state.sentAt;
    // O primeiro estado pode ser antigo (celular recarregado): ele só prova atraso do relógio, nunca adianto.
    const vale = visto.current !== undefined || diff < 0 || Date.now() < state.startsAt;
    visto.current = { revision, diff: vale ? Math.min(visto.current?.diff ?? Infinity, diff) : undefined };
  }, [revision, state]);
  const diff = visto.current?.diff ?? 0;
  return Math.abs(diff) > 1500 ? now - diff : now;
}
