import React, { useEffect, useState } from 'react';
import { onSeatNotice, seatNotice } from '../utils/seatNotice';

/** Faixa no alto da tela do celular, por cima do cabeçalho e não dos controles. O aviso de versão some sozinho. */
const HIDE_AFTER_MS = 15000;

export const SeatNoticeBar: React.FC = () => {
  const [notice, setNotice] = useState(seatNotice);
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => onSeatNotice(setNotice), []);
  useEffect(() => {
    if (!notice.oldHost) return;
    const timer = window.setTimeout(() => setHidden(true), HIDE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [notice.oldHost]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const offline = notice.pending && !online;
  const text = offline
    ? 'Sem internet: você ainda não entrou na sala. Assim que a conexão voltar, o pedido sai de novo.'
    : notice.oldHost && !hidden
      ? notice.phonesOnly
        ? 'Quem abriu a sala está com uma versão anterior do site. Peça para recarregar a página quando der.'
        : 'A TV está com uma versão anterior do site. Peça para recarregar a página dela quando der.'
      : null;
  if (!text) return null;
  return (
    <div
      data-testid={offline ? 'seat-notice-offline' : 'seat-notice-old-host'}
      role="status"
      className="fixed inset-x-0 top-0 z-[9999] flex items-center gap-3 border-b-2 border-[#f5b301] bg-[#10122b] px-4 py-2 text-sm text-[#f5f2eb]"
    >
      <span className="flex-1">{text}</span>
      {!offline && (
        <button
          type="button"
          data-testid="seat-notice-close"
          onClick={() => setHidden(true)}
          className="min-h-[44px] min-w-[44px] border border-[#f5b301] px-3 font-bold uppercase cursor-pointer"
        >
          Ok
        </button>
      )}
    </div>
  );
};
