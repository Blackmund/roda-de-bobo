import React, { useEffect, useRef } from 'react';

/**
 * Janela de confirmacao propria (no lugar do window.confirm, que trava a TV e fica estranho numa Smart TV).
 * Esc ou "Cancelar" fecham; o foco comeca no botao de confirmar.
 */
export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  testId?: string;
}> = ({ open, title, message, confirmLabel, cancelLabel = 'Cancelar', onConfirm, onCancel, testId = 'confirm-dialog' }) => {
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={testId}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md border-2 border-[#FFE600] bg-[#0c0a16] p-6 text-white space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-anton text-2xl uppercase tracking-wide">{title}</h2>
        {message && <p className="text-base leading-snug text-slate-200">{message}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className="rdb-btn rdb-btn--cream min-h-[48px] px-5" onClick={onCancel} data-testid={`${testId}-cancel`}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className="rdb-btn rdb-btn--amber min-h-[48px] px-5"
            onClick={onConfirm}
            data-testid={`${testId}-confirm`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
