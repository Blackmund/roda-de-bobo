import React from 'react';
import type { DesembolaConfig, DesembolaMode } from '../../types/desembola';
import { sounds } from '../../utils/soundEffects';
import { DES_MODES } from './desembolaUi';

type Key = keyof DesembolaConfig;
interface Row {
  id: Key;
  label: string;
  when?: (c: DesembolaConfig) => boolean;
  options: Array<[DesembolaConfig[Key], string, string?]>;
}

const festa = (c: DesembolaConfig) => c.mode === 'festa';
const dia = (atras: number) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(Date.now() - atras * 86400000);

const ROWS: Row[] = [
  { id: 'mode', label: 'Modo', options: (Object.keys(DES_MODES) as DesembolaMode[]).map((m) => [m, DES_MODES[m].label]) },
  { id: 'dailyOffset', label: 'Dia', when: (c) => c.mode === 'diario', options: [0, 1, 2, 3, 4, 5, 6].map((n) => [n, n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : dia(n)]) },
  { id: 'size', label: 'Tabuleiro', when: festa, options: [[4, '4×4'], [5, '5×5'], [6, '6×6']] },
  { id: 'seconds', label: 'Tempo por rodada', when: festa, options: [[30, '30 s'], [60, '1 min'], [90, '1 min 30'], [120, '2 min'], [180, '3 min'], [240, '4 min']] },
  { id: 'rounds', label: 'Rodadas', when: (c) => c.mode !== 'diario', options: [[1, '1'], [2, '2'], [3, '3'], [5, '5'], [10, '10'], [0, 'Sem fim', 'A partida segue até você encerrar']] },
  { id: 'minLength', label: 'Menor palavra', when: (c) => c.mode !== 'diario', options: [[3, '3 letras'], [4, '4 letras']] },
  {
    id: 'scoring', label: 'Pontuação', when: festa, options: [
      ['festa', 'Festa', '3 letras valem 1 ponto e cada letra a mais soma 1. Palavra que só você achou vale o dobro'],
      ['classica', 'Clássica', 'Palavras longas valem muito mais. Palavra repetida por outra pessoa não vale']
    ]
  },
  { id: 'challenges', label: 'Desafio de palavras', when: (c) => festa(c) && c.scoring === 'festa', options: [[true, 'Ligado', 'No fim da rodada, dá para duvidar de uma palavra rara que só outra pessoa achou'], [false, 'Desligado']] },
  { id: 'showDefinition', label: 'Definição na dúvida', when: (c) => c.challenges, options: [[true, 'Mostrar', 'Busca a palavra no Wikcionário'], [false, 'Esconder']] },
  { id: 'pranks', label: 'Pegadinhas', when: festa, options: [[true, 'Ligadas', 'Duas sorteadas por rodada para atrapalhar os outros: giro, gelo, neblina ou tinta'], [false, 'Desligadas']] },
  { id: 'familyFriendly', label: 'Modo família', options: [[true, 'Ligado', 'Tira palavrões e termos sexuais da lista'], [false, 'Desligado']] },
  { id: 'modernSlang', label: 'Gírias modernas', options: [[true, 'Valem'], [false, 'Não valem']] }
];

/** Linhas de configuração do Desembola, com os mesmos controles dos outros jogos. */
export const DesembolaSetup: React.FC<{
  config: DesembolaConfig;
  needsPhones?: boolean;
  /** Ajuste entre rodadas: o modo da partida não muda mais. */
  betweenRounds?: boolean;
  onChange: (patch: Partial<DesembolaConfig>) => void;
}> = ({ config, needsPhones, betweenRounds, onChange }) => (
  <>
    {needsPhones && (
      <p className="rdb-opt des-aviso" role="note" id="des-needs-phones" data-testid="des-needs-phones">
        O Desembola precisa de celulares: cada pessoa joga no seu. Para começar, volte e escolha TV + celulares ou só celulares.
      </p>
    )}
    {ROWS.filter((r) => (!r.when || r.when(config)) && !(betweenRounds && r.id === 'mode')).map((row) => (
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
                // Cada modo tem o seu número padrão de rodadas.
                onChange(row.id === 'mode' ? { mode: value as DesembolaMode, rounds: undefined } : { [row.id]: value });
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
