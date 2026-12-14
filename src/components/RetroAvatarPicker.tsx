import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Clapperboard, Image, Shuffle, X } from 'lucide-react';
import {
  AVATAR_CATEGORIES,
  AVATAR_ILLUSTRATIONS,
  DEFAULT_AVATAR,
  type AvatarFormat,
  avatarValue,
  getAvatarIllustration
} from '../utils/avatarCatalog';
import {
  saveLastSelectedAvatar,
  savePlayerAvatarPreference
} from '../utils/retroAvatars';
import { sounds } from '../utils/soundEffects';
import { PlayerMark } from './rdb/PlayerMark';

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
  const [preferredFormat, setPreferredFormat] = useState<AvatarFormat>(selected?.format ?? 'animated');
  const format = selected?.format ?? preferredFormat;
  const categories = AVATAR_CATEGORIES.filter((category) =>
    AVATAR_ILLUSTRATIONS.some((item) => item.category === category.id)
  );
  const [activeCategory, setActiveCategory] = useState(() => selected?.category ?? categories[0]?.id);
  const grid = useRef<HTMLDivElement>(null);
  const items = AVATAR_ILLUSTRATIONS.filter((item) => item.category === activeCategory);
  const changedStyle = {
    cyan: 'border-[#17b8b8] bg-[#17b8b8] text-[#0a0b1e]',
    rose: 'border-[#e6194b] bg-[#e6194b] text-white',
    amber: 'border-[#ffc93c] bg-[#ffc93c] text-[#0a0b1e]'
  }[accentColor];

  // Ao sortear ou reabrir a galeria, revele a escolha sem deslocar a página do celular.
  useEffect(() => {
    const panel = grid.current;
    const active = panel?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!panel || !active) return;
    const top = active.offsetTop;
    if (top < panel.scrollTop || top + active.offsetHeight > panel.scrollTop + panel.clientHeight) {
      panel.scrollTop = top - (panel.clientHeight - active.offsetHeight) / 2;
    }
  }, [activeCategory, selectedAvatar]);

  function choose(id: string, nextFormat = format) {
    const avatar = avatarValue(id, nextFormat);
    setPreferredFormat(nextFormat);
    sounds.playTick();
    if (remember && playerKeyForStorage) savePlayerAvatarPreference(playerKeyForStorage, avatar);
    if (remember && (playerId || playerName || fixedPlayerId)) {
      savePlayerAvatarPreference({ playerId, playerName, fixedPlayerId, avatar });
    }
    if (remember) saveLastSelectedAvatar(avatar);
    onSelectAvatar?.(avatar);
    onSelect?.(avatar);
  }

  function changeFormat(next: AvatarFormat) {
    if (format === next) return;
    if (selected) choose(selected.id, next);
    else setPreferredFormat(next);
  }

  function chooseRandom() {
    const candidates = AVATAR_ILLUSTRATIONS.filter((item) => item.id !== selected?.id);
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
    <div data-testid={testIdPrefix} className={`@container space-y-2 border-2 border-[#17b8b8]/45 bg-[#10122b] ${compact ? 'p-2' : 'p-3'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-[38px] @[268px]:text-[44px]">
          <span key={selected?.value ?? DEFAULT_AVATAR} className="avatar-preview relative grid shrink-0">
            <PlayerMark p={{ name: playerName, avatar: selectedAvatar }} />
          </span>
          <div className="min-w-0 text-sm font-bold leading-tight text-[#f5f2eb]">
            <span className="block text-[10px] uppercase tracking-widest text-white/70">Seu avatar</span>
            <p aria-live="polite" className="[overflow-wrap:anywhere]">{selected?.name ?? 'Iniciais'}</p>
          </div>
        </div>
        <button
          type="button"
          data-testid={`${testIdPrefix}-random-btn`}
          disabled={!AVATAR_ILLUSTRATIONS.length}
          onClick={chooseRandom}
          aria-label="Sortear avatar"
          className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 border border-[#ffc93c] px-2 text-xs font-bold text-[#ffc93c] hover:bg-[#ffc93c] hover:text-[#0a0b1e] disabled:opacity-50"
        >
          <Shuffle size={16} aria-hidden="true" /> <span className="hidden @[250px]:inline">Sortear</span>
        </button>
      </div>

      <div role="group" aria-label="Estilo do avatar" className="grid grid-cols-2 gap-1 bg-black/30 p-1">
        {([
          ['animated', 'Animado', Clapperboard],
          ['static', 'Estático', Image]
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            data-testid={`${testIdPrefix}-format-${key}`}
            aria-pressed={format === key}
            onClick={() => changeFormat(key)}
            className={`flex min-h-11 items-center justify-center gap-1.5 border text-xs font-bold ${format === key ? 'border-[#ffc93c] bg-[#ffc93c] text-[#0a0b1e]' : 'border-transparent text-white hover:border-white/60'}`}
          >
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Categorias de avatares" className="flex flex-wrap gap-1">
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            data-testid={`${testIdPrefix}-tab-${category.id}`}
            aria-pressed={category.id === activeCategory}
            onClick={() => changeCategory(category.id)}
            className={`min-h-11 grow border px-1 text-[11px] @[250px]:px-2 @[250px]:text-xs font-bold ${category.id === activeCategory ? changedStyle : 'border-white/25 text-white hover:border-white'}`}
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
        className="relative grid max-h-[clamp(12rem,46dvh,21rem)] grid-cols-3 @[348px]:grid-cols-[repeat(auto-fit,minmax(80px,1fr))] content-start gap-1.5 overflow-y-auto p-0.5"
      >
        {[{ id: DEFAULT_AVATAR, name: 'Iniciais' }, ...items].map((item) => {
          const isSelected = (selected?.id ?? DEFAULT_AVATAR) === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              data-testid={`${testIdPrefix}-option-${item.id}`}
              onClick={() => choose(item.id)}
              aria-label={item.name}
              className={`avatar-choice relative flex min-h-[102px] min-w-0 flex-col items-center gap-1 border-2 px-0.5 py-1 text-center text-[11px] font-bold leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${isSelected ? changedStyle : 'border-transparent bg-white/5 text-white hover:border-white/60'}`}
            >
              <span className="avatar-thumbnail grid h-16 place-items-center text-[36px] @[268px]:text-[39px]">
                <PlayerMark p={{ name: playerName, avatar: avatarValue(item.id, format) }} />
              </span>
              <span className="my-auto [overflow-wrap:anywhere]">{item.name}</span>
              {isSelected && <Check aria-hidden="true" size={18} strokeWidth={3} className="absolute right-0 top-0 rounded-full bg-[#0a0b1e] p-0.5 text-white" />}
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
          aria-label="Fechar"
          className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 border border-[#e6194b] bg-[#e6194b] px-3 text-xs font-bold text-white"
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
