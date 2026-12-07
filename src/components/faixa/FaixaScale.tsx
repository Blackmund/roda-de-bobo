import type { FaixaFace } from '../../data/naSuaFaixaBank';
import { faixaPercent, faixaWidth } from '../../utils/naSuaFaixaEngine';
import type { FaixaGuess } from '../../utils/naSuaFaixaEngine';
import { RdbLogo } from '../rdb/RdbLogo';
import './faixa.css';

const PLAYER_COLORS = ['#5597ff', '#ff3b73', '#ffdc32', '#b5e044', '#c675ed', '#ffb5d6', '#ffa036', '#42d9cc'];
const RULER_COLORS = ['#ed851c', '#f3c725', '#a8c74b', '#359aa0', '#8468b3', '#dc529e'];
const RULER_TICKS = Array.from({ length: 50 }, (_, index) => (index + 0.5) * 2)
  .filter((position) => ![9, 11, 29, 31, 49, 51, 69, 71, 89, 91].includes(position));

function rulerTick(position: number) {
  const segment = Math.floor(position / 20);
  const mix = (position % 20) * 5;
  return {
    left: position + '%',
    backgroundColor: `color-mix(in srgb, ${RULER_COLORS[segment]}, ${RULER_COLORS[segment + 1]} ${mix}%)`,
  };
}

export const faixaColor = (ids: string[], id: string) => PLAYER_COLORS[Math.max(0, ids.indexOf(id)) % PLAYER_COLORS.length];

export function FaixaTrack({ guess, color, hit, preview }: {
  guess?: FaixaGuess;
  color: string;
  hit?: boolean;
  preview?: boolean;
}) {
  return (
    <div className="faixa-track" aria-hidden="true">
      {guess && <span className="faixa-bar" data-hit={hit} data-preview={preview}
        style={{
          left: faixaPercent(guess.start) + '%',
          width: faixaPercent(faixaWidth(guess.value)) + '%',
          backgroundColor: color,
        }} />}
    </div>
  );
}

export function FaixaScale({ face }: { face: FaixaFace }) {
  return (
    <div className="faixa-card">
      <div className="faixa-ticks" aria-hidden="true">
        {RULER_TICKS.map((position) => <span key={position} style={rulerTick(position)} />)}
        {face.respostas.map((_, index) => <span key={index} className="faixa-tick-major"
          style={rulerTick(10 + index * 20)} />)}
      </div>
      <ol aria-label="Respostas da carta" className="faixa-answers">
        {face.respostas.map((answer, index) => <li key={index}>{answer}</li>)}
      </ol>
      <div className="faixa-card-footer">
        <span>{face.pergunta}</span>
        <RdbLogo variant="inline" className="faixa-card-logo" />
      </div>
    </div>
  );
}

export function FaixaLine({ value }: { value: number }) {
  return (
    <div aria-hidden="true" className="faixa-line" style={{ left: faixaPercent(value) + '%' }}>
      <span className="faixa-line-handle" />
    </div>
  );
}
