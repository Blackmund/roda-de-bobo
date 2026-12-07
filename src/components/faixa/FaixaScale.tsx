import type { FaixaCard } from '../../data/naSuaFaixaBank';
import { POSITIONS } from '../../utils/naSuaFaixaEngine';

export function FaixaScale({ card, marked, onPick, enabled }: {
  card: FaixaCard;
  marked: (n: number) => boolean;
  onPick?: (n: number) => void;
  enabled?: (n: number) => boolean;
}) {
  const cell = (n: number) => 'grid place-items-center min-h-11 border font-mono font-bold ' +
    (marked(n) ? 'border-amber-200 bg-amber-200 text-slate-950' : 'border-slate-600 bg-slate-900 text-white');
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5" aria-label="Escala de 1 a 7">
        {POSITIONS.map((n) => onPick ? (
          <button key={n} type="button" className={cell(n) + ' cursor-pointer disabled:opacity-35'} disabled={enabled && !enabled(n)}
            aria-label={`Posição ${n}`} aria-pressed={marked(n)} onClick={() => onPick(n)}>{n}</button>
        ) : <span key={n} className={cell(n)}>{n}</span>)}
      </div>
      <div className="grid grid-cols-2 gap-4 pt-2 text-sm text-slate-200">
        <span>{card.extremos[0]}</span><span className="text-right">{card.extremos[1]}</span>
      </div>
    </div>
  );
}
