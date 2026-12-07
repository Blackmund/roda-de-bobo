import type { FaixaFace } from '../../data/naSuaFaixaBank';
import { faixaPercent, faixaWidth } from '../../utils/naSuaFaixaEngine';
import type { FaixaGuess } from '../../utils/naSuaFaixaEngine';

const COLORS = ['#54a5f5', '#ef527d', '#eac24f', '#96d752', '#b073df', '#ecabc9', '#f28b43', '#41cbbd'];

export const faixaColor = (ids: string[], id: string) => COLORS[Math.max(0, ids.indexOf(id)) % COLORS.length];

export function FaixaTrack({ guess, color, hit }: { guess?: FaixaGuess; color: string; hit?: boolean }) {
  return (
    <div className="relative h-5 rounded-sm border border-white/15 bg-[#0c1420]">
      {guess && <span className={'absolute inset-y-0 rounded-sm ' + (hit ? 'ring-2 ring-white z-[1]' : '')}
        style={{ left: faixaPercent(guess.start) + '%', width: faixaPercent(faixaWidth(guess.value)) + '%',
          backgroundColor: color }} />}
    </div>
  );
}

export function FaixaScale({ face }: { face: FaixaFace }) {
  return (
    <div className="rounded-sm border border-slate-200 bg-[#f5f2eb] text-[#182433]">
      <div aria-hidden="true" className="h-3 border-b border-slate-400"
        style={{ backgroundImage: 'repeating-linear-gradient(to right, #687a8a 0 1px, transparent 1px 5%)' }} />
      <ol aria-label="Respostas da carta" className="grid grid-cols-5 gap-1.5 px-1.5 pb-2 text-center text-[10px] font-bold leading-tight md:px-2 md:text-xs">
        {face.respostas.map((text) => <li key={text} className="min-w-0 break-words">
          <span aria-hidden="true" className="mx-auto mb-1 block h-2 w-px bg-slate-600" />{text}
        </li>)}
      </ol>
    </div>
  );
}

export function FaixaLine({ value }: { value: number }) {
  return <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_6px_#fff]"
    style={{ left: faixaPercent(value) + '%' }} />;
}
