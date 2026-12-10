import React, { useId, useRef } from 'react';
import { Images, UserRound } from 'lucide-react';

type Panel = 'profile' | 'avatars';

interface AvatarProfileTabsProps {
  value: Panel;
  onChange: (value: Panel) => void;
  profile: React.ReactNode;
  avatars: React.ReactNode;
}

export function AvatarProfileTabs({ value, onChange, profile, avatars }: AvatarProfileTabsProps) {
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const options = [
    { key: 'profile', name: 'Perfil', Icon: UserRound },
    { key: 'avatars', name: 'Avatares', Icon: Images }
  ] as const;

  return (
    <div className="min-w-0 space-y-2">
      <div ref={tabs} role="tablist" aria-label="Perfil do jogador" className="grid grid-cols-2 gap-1.5">
        {options.map(({ key, name, Icon }) => (
          <button
            key={key}
            id={`${id}-${key}`}
            type="button"
            role="tab"
            aria-selected={value === key}
            aria-controls={`${id}-${key}-panel`}
            tabIndex={value === key ? 0 : -1}
            onClick={() => onChange(key)}
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const target = event.key === 'Home' ? 'profile' : event.key === 'End' ? 'avatars' :
                key === 'profile' ? 'avatars' : 'profile';
              onChange(target);
              tabs.current?.querySelector<HTMLButtonElement>(`[data-profile-tab="${target}"]`)?.focus();
            }}
            data-profile-tab={key}
            className={`flex min-h-11 items-center justify-center gap-1.5 border-2 px-2 text-xs font-black uppercase tracking-wide focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${value === key ? 'border-[#17b8b8] bg-[#17b8b8] text-[#0a0b1e]' : 'border-white/20 text-[#f5f2eb] hover:border-[#17b8b8]'}`}
          >
            <Icon size={15} aria-hidden="true" />
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-profile-panel`} aria-labelledby={`${id}-profile`} hidden={value !== 'profile'}>
        {profile}
      </div>
      <div role="tabpanel" id={`${id}-avatars-panel`} aria-labelledby={`${id}-avatars`} hidden={value !== 'avatars'}>
        {value === 'avatars' && avatars}
      </div>
    </div>
  );
}
