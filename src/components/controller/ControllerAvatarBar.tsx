import React, { useState } from 'react';
import type { GameRoom, Player } from '../../types/game';
import { AvatarFaceButton, AvatarSheet } from '../AvatarSheet';
import { withPlayerAvatar } from '../../utils/avatarChoice';
import { loadLastPartySession, saveLastPartySession } from '../../utils/partyNetworkEngine';
import { sounds } from '../../utils/soundEffects';

interface ControllerAvatarBarProps {
  room: GameRoom;
  player: Player;
  /** Texto curto do momento: "Rodada encerrada" ou "Fim de partida". */
  moment: string;
  onUpdateRoom: (updater: (prev: GameRoom) => GameRoom) => void;
  onChangeAvatar?: (playerId: string, avatar: string) => void;
}

/** Faixa do topo do celular entre rodadas e no fim da partida: a cara grande, tocável, para trocar sem sair do jogo. */
export function ControllerAvatarBar({ room, player, moment, onUpdateRoom, onChangeAvatar }: ControllerAvatarBarProps) {
  const [open, setOpen] = useState(false);

  function changeAvatar(avatar: string) {
    const saved = loadLastPartySession();
    if (saved?.roomCode === room.roomId && saved.playerId === player.id) {
      saveLastPartySession({ ...saved, avatar, updatedAt: Date.now() });
    }
    if (onChangeAvatar) onChangeAvatar(player.id, avatar);
    else onUpdateRoom((prev) => withPlayerAvatar(prev, player.id, avatar));
  }

  return (
    <div
      data-testid="controller-avatar-bar"
      className="mx-auto flex w-full max-w-md items-center gap-3 border-b-2 border-[#17b8b8]/40 bg-[#10122b] px-3 py-2.5 text-[#f5f2eb]"
    >
      <AvatarFaceButton
        size="md"
        testId="controller-avatar-bar-btn"
        name={player.name}
        avatar={player.avatar}
        onClick={() => {
          sounds.playTick();
          setOpen(true);
        }}
      />
      <div className="min-w-0 flex-1">
        <div className="truncate font-anton text-lg uppercase leading-tight">{player.name}</div>
        <div className="font-mono-code text-[11px] font-bold uppercase text-[#17b8b8]">{moment} · dá para trocar sua cara</div>
      </div>
      <AvatarSheet
        open={open}
        onClose={() => setOpen(false)}
        selectedAvatar={player.avatar}
        playerName={player.name}
        playerId={player.id}
        fixedPlayerId={player.fixedPlayerId}
        onSelectAvatar={changeAvatar}
      />
    </div>
  );
}
