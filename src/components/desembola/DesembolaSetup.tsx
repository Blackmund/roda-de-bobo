import React from 'react';
import type { DesembolaConfig, DesembolaMode } from '../../types/desembola';
import { sounds } from '../../utils/soundEffects';
import { DES_MODES } from './desembolaUi';

type Row = { [K in keyof DesembolaConfig]: { id: K; label: string; only?: DesembolaMode[]; options: Array<[DesembolaConfig[K], string, string?]> } }[keyof DesembolaConfig];

const ROWS: Row[] = [
  { id: 'mode', label: 'Modo', options: (Object.keys(DES_MODES) as DesembolaMode[]).map((m) => [m, DES_MODES[m].label]) },
  { id: 'size', label: 'Tabuleiro', only: ['festa'], options: [[4, '4×4'], [5, '5×5'], [6, '6×6']] },
  { id: 'seconds', label: 'Tempo por rodada', only: ['festa'], options: [[60, '1 min'], [90, '1 min 30'], [120, '2 min'], [180, '3 min'], [240, '4 min']] },
  { id: 'rounds', label: 'Rodadas', only: ['festa'], options: [[1, '1'], [2, '2'], [3, '3'], [5, '5'], [10, '10'], [0, 'Sem fim', 'A partida segue até você encerrar']] },
  { id: 'minLength', label: 'Menor palavra', only: ['festa', 'sobrevivencia'], options: [[3, '3 letras'], [4, '4 letras']] },
  {
    id: 'scoring', label: 'Pontuação', only: ['festa'], options: [
      ['festa', 'Festa', '3 letras valem 1 ponto e cada letra a mais soma 1. Palavra que só você achou vale o dobro'],
      ['classica', 'Clássica', 'Palavras longas valem muito mais. Palavra repetida por outra pessoa não vale']
    ]
  },
  { id: 'challenges', label: 'Desafio de palavras', only: ['festa'], options: [[true, 'Ligado', 'No fim da rodada, dá para duvidar de uma palavra que só outra pessoa achou'], [false, 'Desligado']] },
  { id: 'pranks', label: 'Pegadinhas', only: ['festa'], options: [[true, 'Ligadas', 'Duas por rodada para atrapalhar os outros: giro, gelo, neblina e tinta'], [false, 'Desligadas']] },
  { id: 'familyFriendly', label: 'Modo família', options: [[true, 'Ligado', 'Tira palavrões e termos sexuais da lista'], [false, 'Desligado']] },
  { id: 'modernSlang', label: 'Gírias modernas', options: [[true, 'Valem'], [false, 'Não valem']] }
];

/** Linhas de configuração do Desembola, com os mesmos controles dos outros jogos. */
export const DesembolaSetup: React.FC<{ config: DesembolaConfig; needsPhones: boolean; onChange: (patch: Partial<DesembolaConfig>) => void }> = ({ config, needsPhones, onChange }) => (
  <>
    {needsPhones && (
      <p className="rdb-opt des-aviso" role="note" data-testid="des-needs-phones">
        Cada pessoa joga no próprio celular. Volte e escolha TV + celulares ou só celulares.
      </p>
    )}
    {ROWS.filter((r) => !r.only || r.only.includes(config.mode)).map((row) => (
      <div className="rdb-opt" key={row.id} data-testid={`des-setup-${row.id}`} role="group" aria-label={row.label}>
        <span className="rdb-opt-label">{row.label}</span>
        <div className="rdb-opt-choices">
          {row.options.map(([value, text, tip]) => (
            <button
              key={String(value)}
              type="button"
              className="rdb-seg"
              data-testid={`des-setup-${row.id}-${value}`}
              aria-pressed={config[row.id] === value}
              title={tip}
              onClick={() => {
                sounds.playTick();
                onChange({ [row.id]: value });
              }}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
    ))}
  </>
);
