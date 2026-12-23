import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Shuffle, X } from 'lucide-react';
import {
  AVATAR_CATEGORIES,
  AVATAR_ILLUSTRATIONS,
  DEFAULT_AVATAR,
  getAvatarIllustration
} from '../utils/avatarCatalog';
import {
  saveLastSelectedAvatar,
  savePlayerAvatarPreference
} from '../utils/retroAvatars';
import { sounds } from '../utils/soundEffects';
import { PlayerMark, playerInitials } from './rdb/PlayerMark';
import { AvatarPortrait } from './rdb/AvatarPortrait';

interface RetroAvatarPickerProps {
  selectedAvatar?: string;
  onSelectAvatar?: (avatar: string) => void;
  onSelect?: (avatar: string) => void;
  playerKeyForStorage?: string | string[];
  playerId?: string;
  playerName?: string;
  fixedPlayerId?: string;
  compact?: boolean;
  remember?: boolean;
  accentColor?: 'cyan' | 'rose' | 'amber';
  testIdPrefix?: string;
}

export function RetroAvatarPicker({
  selectedAvatar,
  onSelectAvatar,
  onSelect,
  playerKeyForStorage,
  playerId,
  playerName,
  fixedPlayerId,
  compact = false,
  remember = true,
  accentColor = 'cyan',
  testIdPrefix = 'retro-avatar-picker'
}: RetroAvatarPickerProps) {
  const selected = getAvatarIllustration(selectedAvatar);
  const categories = AVATAR_CATEGORIES.filter((category) =>
    AVATAR_ILLUSTRATIONS.some((item) => item.category === category.id)
  );
  const [activeCategory, setActiveCategory] = useState(() => selected?.category ?? categories[0]?.id);
  const grid = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // A aba ativa pode nascer fora da faixa visível: centraliza sem rolar a página.
    // Espera um quadro porque a janela só tem tamanho depois do showModal.
    const frame = requestAnimationFrame(() => {
      const row = tabs.current;
      const tab = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (row && tab) row.scrollLeft = tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
    });
    return () => cancelAnimationFrame(frame);
  }, [activeCategory]);
  const items = AVATAR_ILLUSTRATIONS.filter((item) => item.category === activeCategory);
  const changedStyle = {
    cyan: 'border-[#17b8b8] bg-[#17b8b8] text-[#0a0b1e]',
    rose: 'border-[#e6194b] bg-[#e6194b] text-white',
    amber: 'border-[#ffc93c] bg-[#ffc93c] text-[#0a0b1e]'
  }[accentColor];

  function choose(avatar: string) {
    sounds.playTick();
    if (remember && playerKeyForStorage) savePlayerAvatarPreference(playerKeyForStorage, avatar);
    if (remember && (playerId || playerName || fixedPlayerId)) {
      savePlayerAvatarPreference({ playerId, playerName, fixedPlayerId, avatar });
    }
    if (remember) saveLastSelectedAvatar(avatar);
    onSelectAvatar?.(avatar);
    onSelect?.(avatar);
  }

  function chooseRandom() {
    const candidates = AVATAR_ILLUSTRATIONS.filter((item) => item.id !== selectedAvatar);
    const item = candidates[Math.floor(Math.random() * candidates.length)];
    if (!item) return;
    changeCategory(item.category);
    choose(item.id);
  }

  function changeCategory(category: NonNullable<typeof activeCategory>) {
    setActiveCategory(category);
    if (grid.current) grid.current.scrollTop = 0;
  }

  return (
    <div data-testid={testIdPrefix} className={`space-y-2 border-2 border-[#17b8b8]/45 bg-[#10122b] ${compact ? 'p-2' : 'p-3'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-xl">
          <PlayerMark p={{ name: playerName, avatar: selectedAvatar }} priority={3} />
          <p aria-live="polite" className="text-sm font-bold text-[#f5f2eb]">
            {selected?.name ?? 'Iniciais do jogador'}
          </p>
        </div>
        <button
          type="button"
          data-testid={`${testIdPrefix}-random-btn`}
          disabled={!AVATAR_ILLUSTRATIONS.length}
          onClick={chooseRandom}
          className="flex min-h-11 items-center gap-1.5 border border-[#ffc93c] px-2 text-xs font-bold text-[#ffc93c] hover:bg-[#ffc93c] hover:text-[#0a0b1e] disabled:opacity-50"
        >
          <Shuffle size={14} aria-hidden="true" /> Sortear
        </button>
      </div>

      <div ref={tabs} role="group" aria-label="Categorias de avatares" className="flex gap-1.5 overflow-x-auto pb-1">
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            data-testid={`${testIdPrefix}-tab-${category.id}`}
            aria-pressed={category.id === activeCategory}
            onClick={() => changeCategory(category.id)}
            className={`min-h-11 shrink-0 border px-2.5 text-xs font-bold ${category.id === activeCategory ? changedStyle : 'border-white/25 text-white hover:border-white'}`}
          >
            {category.name}
          </button>
        ))}
      </div>

      <div
        ref={grid}
        role="group"
        aria-label="Escolher avatar"
        data-testid={`${testIdPrefix}-grid`}
        className="grid max-h-[min(56dvh,20rem)] grid-cols-[repeat(auto-fit,minmax(60px,1fr))] content-start gap-1.5 overflow-y-auto overscroll-y-contain p-0.5"
      >
        {[{ id: DEFAULT_AVATAR, name: 'Iniciais' }, ...items].map((item) => {
          const illustration = getAvatarIllustration(item.id);
          const isSelected = (selected?.id ?? DEFAULT_AVATAR) === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              data-testid={`${testIdPrefix}-option-${item.id}`}
              onClick={() => choose(item.id)}
              className={`relative flex min-h-[74px] min-w-0 flex-col items-center justify-center gap-1 border p-1 text-center text-[11px] font-bold leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${isSelected ? changedStyle : 'border-white/25 text-white hover:border-white'}`}
            >
              {illustration ? (
                <span className="block size-12 shrink-0" aria-hidden="true">
                  <AvatarPortrait
                    avatar={(isSelected && selectedAvatar) || illustration.id}
                    fallback={playerInitials(illustration.name)}
                    priority={-1}
                  />
                </span>
              ) : (
                <span className="grid h-12 place-items-center text-xl"><PlayerMark p={{ name: playerName }} /></span>
              )}
              <span>{item.name}</span>
              {isSelected && <Check aria-hidden="true" size={15} className="absolute right-0.5 top-0.5 rounded-full bg-[#0a0b1e] p-0.5 text-white" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface RetroAvatarModalProps extends RetroAvatarPickerProps {
  isOpen?: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
}

export function RetroAvatarModal({
  isOpen = true,
  onClose,
  title = 'Escolher avatar',
  subtitle,
  ...pickerProps
}: RetroAvatarModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <dialog
      ref={dialog}
      aria-label={title}
      data-testid="retro-avatar-modal"
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(96vw,32rem)] overflow-y-auto border-2 border-[#17b8b8] bg-[#0a0b1e] p-0 text-[#f5f2eb] backdrop:bg-black/80"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#17b8b8]/50 bg-[#0a0b1e] px-3 py-1.5">
        <div>
          <h3 className="font-anton text-lg uppercase">{title}</h3>
          {subtitle && <p className="text-xs">{subtitle}</p>}
        </div>
        <button
          type="button"
          data-testid="retro-avatar-modal-close-btn"
          onClick={onClose}
          className="flex min-h-11 items-center gap-1.5 border border-[#e6194b] bg-[#e6194b] px-3 text-xs font-bold text-white"
        >
          <X size={16} aria-hidden="true" /> Fechar
        </button>
      </div>
      <div className="p-3">
        <RetroAvatarPicker {...pickerProps} testIdPrefix="modal-retro-avatar-picker" />
      </div>
    </dialog>,
    document.body
  );
}
