import React from 'react';
import { Check, Equal, X } from 'lucide-react';
import type { FioTipo } from './DesembolaBoard';
import { relogio } from './desembolaUi';
import './desembola.css';

const ICON = { certa: Check, errada: X, repetida: Equal };

/** A palavra desembolada: as letras em fila sobre um fio reto. */
export const PalavraEsticada: React.FC<{ letras: readonly string[]; tipo: FioTipo; texto?: string; grande?: boolean }> = ({ letras, tipo, texto, grande }) => {
  const Icon = tipo === 'puxando' ? null : ICON[tipo];
  return (
    <div className={`des-esticada des-esticada--${tipo}${grande ? ' is-grande' : ''}`} style={{ ['--l' as string]: Math.max(letras.length, 4) }}>
      <div className="des-esticada-fio" aria-label={letras.join('') || undefined} role={letras.length ? 'img' : undefined}>
        {letras.map((l, i) => <b key={i} style={{ ['--i' as string]: i }}>{l === 'QU' ? 'Qu' : l}</b>)}
      </div>
      {texto !== undefined && (
        <span className="des-esticada-texto">
          {Icon && <Icon aria-hidden="true" strokeWidth={4} />}
          {texto}
        </span>
      )}
    </div>
  );
};

/** O tempo como um fio que encurta, com o novelo na ponta. */
export const FioTempo: React.FC<{ leftMs: number; totalMs: number; /** Parte do fio que resta, quando ela não acompanha os segundos. */ cheio?: number; hot?: boolean }> = ({ leftMs, totalMs, cheio, hot }) => {
  const pct = cheio ?? Math.max(0, Math.min(1, leftMs / Math.max(1, totalMs)));
  return (
    <div className={'des-tempo' + (hot ? ' is-hot' : '')} role="timer" aria-label={`Faltam ${relogio(leftMs)}`}>
      <span className="des-tempo-linha" aria-hidden="true">
        <i style={{ transform: `scaleX(${pct})` }} />
        <svg viewBox="0 0 24 24" style={{ left: `${pct * 100}%`, transform: `translate(-50%, -50%) rotate(${pct * 1440}deg)` }}>
          <circle cx="12" cy="12" r="10.5" />
          <path d="M4 8c5 1 11 5 13 12M3 13c5 0 9 3 10 9M8 3c6 2 11 6 13 12M14 2c4 2 6 4 8 8" />
        </svg>
      </span>
      <strong aria-hidden="true">{relogio(leftMs)}</strong>
    </div>
  );
};

/** Lista de palavras, com os pontos quando já foram contados. */
export const ListaPalavras: React.FC<{
  palavras: ReadonlyArray<{ word: string; points?: number; unique?: boolean; rejeitada?: boolean }>;
  vazio?: string;
}> = ({ palavras, vazio = 'Nenhuma palavra ainda' }) =>
  palavras.length ? (
    <ul className="des-lista">
      {palavras.map((p) => (
        <li key={p.word} className={p.rejeitada ? 'is-rejeitada' : p.unique ? 'is-unica' : ''}>
          <b>{p.word}</b>
          {p.points !== undefined && <span>+{p.points}</span>}
          {p.rejeitada ? <em>Rejeitada</em> : p.unique && <em>Só sua</em>}
        </li>
      ))}
    </ul>
  ) : <p className="des-nota">{vazio}</p>;
