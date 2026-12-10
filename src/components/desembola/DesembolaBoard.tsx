import React, { useEffect, useRef, useState } from 'react';
import { safeVibrate } from '../../utils/hapticFeedback';
import { sounds } from '../../utils/soundEffects';
import { arrastarTrecho, tocarEm } from './gesto';
import type { Casa, Ponto } from './gesto';
import './desembola.css';

export type FioTipo = 'puxando' | 'certa' | 'errada' | 'repetida';

export const letraNaTela = (cell: string | null) => (cell === 'QU' ? 'Qu' : cell ?? '');

/** O traço da palavra: um barbante que passa por baixo das letras, com nó no começo e argola no fim. */
export const Fio: React.FC<{ path: readonly number[]; size: number; tipo: FioTipo; animado?: boolean }> = ({ path, size, tipo, animado }) => {
  if (!path.length) return null;
  const pts = path.map((i) => [(i % size) + 0.5, Math.floor(i / size) + 0.5] as const);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  const end = pts[pts.length - 1];
  return (
    <svg className={`des-fio des-fio--${tipo}${animado ? ' is-animado' : ''}`} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <path className="des-fio-borda" d={d} pathLength={1} />
      <path className="des-fio-linha" d={d} pathLength={animado ? 1 : undefined} />
      {!animado && <path className="des-fio-torcao" d={d} />}
      {/* cada letra fica numa conta da cor do fio, para o barbante nunca passar por cima dela */}
      {pts.slice(0, -1).map(([x, y], i) => <circle key={i} className="des-fio-conta" style={{ ['--i' as string]: i / pts.length }} cx={x} cy={y} r={i ? 0.35 : 0.38} />)}
      <circle className={pts.length > 1 ? 'des-fio-argola' : 'des-fio-conta'} cx={end[0]} cy={end[1]} r={0.36} />
    </svg>
  );
};

/** O barbante embolado da preparação: some puxado quando a rodada começa. */
const NO = 'M-4 62C8 20 40 4 46 34S14 78 34 84S92 66 78 30S20 10 24 48S70 100 82 66S60 8 44 22S36 76 62 70S98 40 104 22';

/** Posição de cada peça no amontoado da preparação. Fixa por casa, para não pular a cada atualização. */
const embolado = (i: number, size: number): React.CSSProperties => {
  const a = Math.sin((i + 1) * 12.9898) * 43758.5453;
  const b = Math.sin((i + 1) * 78.233) * 12543.123;
  const ra = a - Math.floor(a), rb = b - Math.floor(b);
  const meio = (size - 1) / 2;
  return {
    ['--ex' as string]: `${(meio - (i % size)) * 42 + (ra - 0.5) * 80}%`,
    ['--ey' as string]: `${(meio - Math.floor(i / size)) * 42 + (rb - 0.5) * 80}%`,
    ['--er' as string]: `${Math.round((ra * 2 - 1) * 70)}deg`,
    ['--ed' as string]: `${((i * 7) % (size * size)) * 14}ms`
  };
};

export interface DesembolaBoardProps {
  board: readonly (string | null)[];
  size: number;
  /** Preparação: peças amontoadas e sem letra. */
  tangled?: boolean;
  /** Fio desenhado por quem chama (resposta no celular, revelação na TV). */
  fio?: { path: readonly number[]; tipo: FioTipo; animado?: boolean };
  /** Tabuleiro de cabeça para baixo (pegadinha do giro). */
  flipped?: boolean;
  interactive?: boolean;
  disabled?: boolean;
  onTrace?: (path: number[], tocando: boolean) => void;
  onWord?: (path: number[]) => void;
  /** Muda para apagar o que foi tocado (botão Limpar) ou depois de enviar. */
  clearKey?: number;
  children?: React.ReactNode;
}

export const DesembolaBoard: React.FC<DesembolaBoardProps> = ({
  board, size, tangled = false, fio, flipped = false, interactive = false, disabled = false, onTrace, onWord, clearKey = 0, children
}) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState<number[]>([]);
  const [focus, setFocus] = useState(0);
  const pathRef = useRef<number[]>([]);
  const drag = useRef<{ id: number; start: number; at: Ponto; base: number[]; moved: boolean } | null>(null);
  const boardKey = board.join(',');
  const oldBoard = useRef(board);

  const change = (next: number[], tocando: boolean) => {
    if (next === pathRef.current) return;
    if (next.length > pathRef.current.length) {
      safeVibrate(8);
      sounds.playTick();
    }
    pathRef.current = next;
    setPath(next);
    onTrace?.(next, tocando);
  };
  const cancel = () => {
    drag.current = null;
    change(pathRef.current.length ? [] : pathRef.current, false);
  };
  const latestCancel = useRef(cancel);
  latestCancel.current = cancel;

  useEffect(() => { latestCancel.current(); }, [clearKey]);
  useEffect(() => { if (disabled || tangled) latestCancel.current(); }, [disabled, tangled]);
  // Na Sobrevivência a grade muda no meio do traço: só cancela se mudou uma letra que está no fio.
  useEffect(() => {
    if (pathRef.current.some((i) => oldBoard.current[i] !== board[i])) latestCancel.current();
    oldBoard.current = board;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardKey]);

  // Só com touch-action, o Chromium toma o fim do arrasto por uma rolagem e engole o clique do botão tocado em seguida.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || !interactive) return;
    const parar = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    grid.addEventListener('touchmove', parar, { passive: false });
    return () => grid.removeEventListener('touchmove', parar);
  }, [interactive]);

  const live = interactive && !disabled && !tangled;
  const firstCell = board.findIndex(Boolean);
  const focusCell = board[focus] ? focus : firstCell;

  const casas = (): Casa[] =>
    Array.from(gridRef.current?.querySelectorAll<HTMLElement>('[data-cell]') ?? [], (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, lado: el.offsetWidth };
    });

  const follow = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const onde = casas();
    const native = e.nativeEvent as PointerEvent;
    let next = d.moved ? pathRef.current : d.base;
    for (const s of [...(native.getCoalescedEvents?.() ?? []), native]) {
      const to = { x: s.clientX, y: s.clientY };
      next = arrastarTrecho(d.at, to, onde, next, board, size);
      d.at = to;
    }
    if (!d.moved && next === d.base) return;
    d.moved = true;
    change(next, false);
  };

  const send = () => {
    const word = pathRef.current;
    if (!word.length) return;
    cancel();
    onWord?.(word);
  };

  const handlers: React.HTMLAttributes<HTMLDivElement> = interactive ? {
    onPointerDown: (e) => {
      if (!live || !e.isPrimary || e.button !== 0 || drag.current) return;
      const p = { x: e.clientX, y: e.clientY };
      // O primeiro toque vale na casa inteira; o alcance menor é só para o arrasto.
      const cell = casas().findIndex((c, i) => board[i] && Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) <= c.lado * 0.54);
      if (cell < 0) return;
      e.preventDefault();
      const tocado = pathRef.current;
      drag.current = { id: e.pointerId, start: cell, at: p, base: tocado[tocado.length - 1] === cell ? tocado : [cell], moved: false };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
    },
    onPointerMove: (e) => { if (drag.current?.id === e.pointerId) follow(e); },
    onPointerUp: (e) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      follow(e);
      drag.current = null;
      if (d.moved) send();
      else change(tocarEm(pathRef.current, d.start, board, size), true);
    },
    onPointerCancel: (e) => { if (drag.current?.id === e.pointerId) cancel(); },
    onContextMenu: (e) => e.preventDefault(),
    // Leitor de tela: o toque chega como clique sem ponteiro.
    onClick: (e) => {
      const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-cell]')?.dataset.cell;
      if (live && e.detail === 0 && cell) change(tocarEm(pathRef.current, Number(cell), board, size), true);
    },
    onKeyDown: (e) => {
      if (!live || e.altKey || e.ctrlKey || e.metaKey) return;
      const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [0, 0];
      if (dx || dy) {
        e.preventDefault();
        let x = (focusCell % size) + dx, y = Math.floor(focusCell / size) + dy;
        for (; x >= 0 && x < size && y >= 0 && y < size; x += dx, y += dy) {
          if (!board[y * size + x]) continue;
          setFocus(y * size + x);
          gridRef.current?.querySelector<HTMLElement>(`[data-cell="${y * size + x}"]`)?.focus();
          break;
        }
        return;
      }
      if (![' ', 'Enter', 'Backspace', 'Escape'].includes(e.key)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === ' ') change(tocarEm(pathRef.current, focusCell, board, size), true);
      else if (e.key === 'Enter') send();
      else if (e.key === 'Escape') cancel();
      else if (pathRef.current.length) change(pathRef.current.slice(0, -1), true);
    }
  } : {};

  const shown = path.length ? { path, tipo: 'puxando' as const, animado: false } : fio;
  const Tile = interactive ? 'button' : 'div';
  return (
    <div className={'des-board' + (tangled ? ' is-embolado' : '') + (flipped ? ' is-virado' : '') + (live ? ' is-live' : '')} style={{ ['--n' as string]: size }}>
      <div
        ref={gridRef}
        className="des-grid"
        data-testid="des-grid"
        role="group"
        aria-label={interactive ? 'Tabuleiro de letras. Setas para andar, espaço para escolher, Enter para enviar, Backspace para desfazer.' : 'Tabuleiro de letras'}
        {...handlers}
      >
        {board.map((cell, i) => {
          const on = !!shown?.path.includes(i);
          return (
            <Tile
              key={i}
              {...(interactive ? {
                type: 'button' as const,
                disabled: !cell,
                tabIndex: i === focusCell ? 0 : -1,
                'aria-pressed': path.includes(i),
                'aria-label': cell ? `${letraNaTela(cell)}, linha ${Math.floor(i / size) + 1}, coluna ${(i % size) + 1}` : undefined,
                onFocus: () => setFocus(i)
              } : {})}
              data-cell={i}
              className={'des-tile' + (cell ? '' : ' is-vazia') + (on ? ` is-on is-${shown!.tipo}` : '') + (cell === 'QU' ? ' is-qu' : '') + (cell && 'MWNZ'.includes(cell) ? ' is-dupla' : '')}
              style={embolado(i, size)}
            >
              <span key={cell ?? ''}>{tangled ? '' : letraNaTela(cell)}</span>
            </Tile>
          );
        })}
        <svg className="des-no" viewBox="0 0 100 100" aria-hidden="true"><path d={NO} pathLength={1} /><path d={NO} pathLength={1} /></svg>
        {shown && !tangled && <Fio key={shown.animado ? shown.path.join() : 'fio'} {...shown} size={size} />}
      </div>
      {children}
    </div>
  );
};
