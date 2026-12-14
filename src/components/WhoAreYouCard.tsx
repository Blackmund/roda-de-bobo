import React, { useState } from 'react';
import type { QuickSelectSeatOption } from '../utils/partyNetworkEngine';
import { AvatarFaceButton, AvatarSheet } from './AvatarSheet';
import { PlayerMark } from './rdb/PlayerMark';
import { sounds } from '../utils/soundEffects';
import { JOIN_COPY } from './joinCopy';

interface WhoAreYouCardProps {
  /** Prefixo dos data-testid: cada tela de entrada mantém os seus. */
  testIdPrefix: 'mobile-join' | 'join-room';
  seatTestId: (seatId: string) => string;
  playerName: string;
  onNameChange: (name: string) => void;
  quickSelectOptions: QuickSelectSeatOption[];
  onSelectSeat: (seat: QuickSelectSeatOption) => void;
  selectedAvatar: string;
  onSelectAvatar: (avatar: string) => void;
  nameInputRef?: React.Ref<HTMLInputElement>;
}

/** "Quem é você?": a cara e o nome juntos, no mesmo cartão. Usado nas duas telas de entrada na sala. */
export function WhoAreYouCard({
  testIdPrefix,
  seatTestId,
  playerName,
  onNameChange,
  quickSelectOptions,
  onSelectSeat,
  selectedAvatar,
  onSelectAvatar,
  nameInputRef
}: WhoAreYouCardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const inputId = `${testIdPrefix}-player-name`;
  const shownName = playerName.trim() || 'Jogador';

  return (
    <div data-testid={`${testIdPrefix}-who-card`} className="space-y-3">
      <label htmlFor={inputId} className="block font-anton text-2xl uppercase tracking-wide text-[#f5f2eb]">
        Quem é você?
      </label>

      <div className="flex items-center gap-2 border-2 border-[#17b8b8] bg-[#10122b] p-2.5 min-[400px]:gap-3 min-[400px]:p-3">
        <AvatarFaceButton
          testId={`${testIdPrefix}-avatar-btn`}
          name={shownName}
          avatar={selectedAvatar}
          onClick={() => {
            sounds.playTick();
            setSheetOpen(true);
          }}
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <input
            ref={nameInputRef}
            id={inputId}
            data-testid={`${testIdPrefix}-name-input`}
            type="text"
            value={playerName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder={JOIN_COPY.namePlaceholder}
            maxLength={24}
            autoComplete="nickname"
            enterKeyHint="go"
            className="w-full min-w-0 border-2 border-[#17b8b8] bg-black px-2.5 py-2.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-[#ffc93c] focus:outline-none"
          />
          <p className="text-xs text-[#b9bdd4]">Toque na figura para trocar</p>
        </div>
      </div>

      {quickSelectOptions.length > 0 && (
        <div className="space-y-1.5">
          <div className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#9aa0c0]">
            Ou toque no seu nome
          </div>
          <div data-testid={`${testIdPrefix}-quick-seats`} className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
            {quickSelectOptions.map((seat) => {
              const isSelected = playerName.trim().toLowerCase() === seat.name.trim().toLowerCase();
              return (
                <button
                  key={seat.id}
                  type="button"
                  data-testid={seatTestId(seat.id)}
                  aria-pressed={isSelected}
                  onClick={() => onSelectSeat(seat)}
                  className={`flex min-h-11 items-center gap-1.5 border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    isSelected
                      ? 'border-[#17b8b8] bg-[#17b8b8] text-[#0a0b1e]'
                      : 'border-white/25 bg-black text-[#f5f2eb] hover:border-[#17b8b8]'
                  }`}
                >
                  <span className="text-sm leading-none"><PlayerMark p={seat} /></span>
                  <span>{seat.name}</span>
                  {seat.isAlreadyInRoomOnTv && !seat.isClaimedByAnotherPhone && (
                    <span className="bg-[#ffc93c]/20 px-1 font-mono-code text-[9px] uppercase text-[#ffc93c]">TV</span>
                  )}
                  {seat.isClaimedByAnotherPhone && <span className="font-mono-code text-[9px] text-emerald-400">●</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <AvatarSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        selectedAvatar={selectedAvatar}
        playerName={shownName}
        remember={false}
        onSelectAvatar={onSelectAvatar}
      />
    </div>
  );
}
