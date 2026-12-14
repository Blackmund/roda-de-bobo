import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { RetroAvatarPicker } from './RetroAvatarPicker';
import { PlayerMark } from './rdb/PlayerMark';

interface AvatarFaceButtonProps {
  name?: string;
  avatar?: string;
  size?: 'lg' | 'md';
  onClick: () => void;
  testId?: string;
}

/** O avatar grande e tocável, com o selo TROCAR: é o único jeito de abrir a gaveta de avatares. */
export function AvatarFaceButton({ name, avatar, size = 'lg', onClick, testId }: AvatarFaceButtonProps) {
  const box = size === 'lg' ? 'h-[84px] w-[84px] text-3xl' : 'h-14 w-14 text-2xl';
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      aria-label={`Trocar avatar${name ? ` de ${name}` : ''}`}
      className={`rdb-avatar-face relative shrink-0 cursor-pointer border-[3px] border-[#f5f2eb] bg-[#10122b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc93c] ${box}`}
    >
      <PlayerMark p={{ name: name || '?', avatar }} className="!block !h-full !w-full [&>span]:grid [&>span]:h-full [&>span]:place-items-center" />
      <span
        aria-hidden="true"
        className={`absolute -bottom-2 -right-2 border-2 border-[#0a0b1e] bg-[#ffc93c] px-1.5 py-0.5 font-black uppercase leading-none text-[#0a0b1e] ${size === 'lg' ? 'text-[11px]' : 'text-[10px]'}`}
      >
        Trocar
      </span>
    </button>
  );
}

interface AvatarSheetProps {
  open: boolean;
  onClose: () => void;
  selectedAvatar?: string;
  playerName?: string;
  playerId?: string;
  fixedPlayerId?: string;
  remember?: boolean;
  onSelectAvatar: (avatar: string) => void;
}

/** Gaveta que sobe por baixo da tela com o picker inteiro. Abre por cima de tudo, sem empurrar a página. */
export function AvatarSheet({ open, onClose, onSelectAvatar, ...picker }: AvatarSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <dialog
      ref={dialog}
      aria-label="Escolha sua cara"
      data-testid="avatar-sheet"
      className="rdb-avatar-sheet fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[88dvh] w-full max-w-md overflow-y-auto border-0 border-t-[3px] border-[#17b8b8] bg-[#0a0b1e] p-0 text-[#f5f2eb] backdrop:bg-black/70"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#17b8b8]/40 bg-[#0a0b1e] px-3 py-2">
        <h3 className="font-anton text-xl uppercase tracking-wide">Escolha sua cara</h3>
        <button
          type="button"
          data-testid="avatar-sheet-done-btn"
          onClick={onClose}
          className="flex min-h-11 items-center gap-1.5 border-2 border-[#17b8b8] bg-[#17b8b8] px-4 text-sm font-black uppercase text-[#0a0b1e] cursor-pointer"
        >
          <Check size={16} aria-hidden="true" /> Pronto
        </button>
      </div>
      <div className="p-3">
        <RetroAvatarPicker {...picker} onSelectAvatar={onSelectAvatar} testIdPrefix="avatar-sheet-picker" />
      </div>
    </dialog>,
    document.body
  );
}
