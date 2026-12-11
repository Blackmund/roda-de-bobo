import React from 'react';

interface JoinWaitingProps {
  roomCode: string;
  late: boolean;
  onRetry?: () => void;
  onCancel?: () => void;
}

/** O pedido para entrar saiu, mas quem conduz a sala ainda não confirmou. */
export const JoinWaiting: React.FC<JoinWaitingProps> = ({ roomCode, late, onRetry, onCancel }) => (
  <div
    data-testid="join-waiting"
    role="status"
    className="min-h-[calc(100dvh-60px)] bg-[#0a0b1e] text-[#f5f2eb] p-6 flex flex-col items-center justify-center text-center"
  >
    <div className="border-2 border-[#17b8b8] bg-[#10122b] p-6 max-w-sm w-full space-y-4">
      <h2 className="font-anton text-2xl uppercase tracking-wide m-0">
        {late ? `A sala ${roomCode} não respondeu` : `Entrando na sala ${roomCode}`}
      </h2>
      <p className="text-sm text-[#b9bdd4] m-0">
        {late
          ? 'Confira o código e veja se a sala continua aberta no aparelho de quem a criou.'
          : 'Esperando a sala confirmar o seu lugar.'}
      </p>
      {late && (
        <button
          type="button"
          data-testid="join-retry"
          onClick={onRetry}
          className="w-full min-h-[48px] bg-[#17b8b8] text-[#0a0b1e] text-sm font-extrabold uppercase tracking-wider cursor-pointer"
        >
          Tentar de novo
        </button>
      )}
      <button
        type="button"
        data-testid="join-cancel"
        onClick={onCancel}
        className="w-full min-h-[48px] border-2 border-[#17b8b8] bg-[#0a0b1e] text-[#f5f2eb] text-sm font-extrabold uppercase tracking-wider cursor-pointer"
      >
        Mudar o código
      </button>
    </div>
  </div>
);
