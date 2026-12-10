import React from 'react';
import { RotateCw } from 'lucide-react';
import { DesembolaBoard } from './DesembolaBoard';

const PECAS = Array<string>(9).fill('A');

/** Espera do dicionário antes da primeira rodada, e a nova tentativa quando ele não chega. */
export const DesembolaCarga: React.FC<{ onRetry: (() => void) | null; onCancel: () => void }> = ({ onRetry, onCancel }) => (
  <section className="rdb-pro des-carga" data-testid="des-carga" role={onRetry ? 'alert' : 'status'}>
    <div aria-hidden="true"><DesembolaBoard board={PECAS} size={3} tangled /></div>
    {onRetry ? (
      <>
        <h2>O dicionário não chegou</h2>
        <p>Confira a internet deste aparelho e tente de novo.</p>
        <p>
          <button type="button" className="rdb-btn rdb-btn--cream" onClick={onCancel}>Voltar</button>
          <button type="button" autoFocus className="rdb-btn rdb-btn--amber" data-testid="des-tentar" onClick={onRetry}><RotateCw /> Tentar de novo</button>
        </p>
      </>
    ) : (
      <>
        <h2>Embolando as letras</h2>
        <p>Baixando o dicionário. Só a primeira rodada espera.</p>
      </>
    )}
  </section>
);
