import React, { useState } from 'react';
import type { GameRoom } from '../../types/game';
import { canControlTurn, currentTurnPlayerId, removeFromRound, skipTurn } from '../../app/turnControl';
import { ConfirmDialog } from '../rdb/ConfirmDialog';

/**
 * Nos jogos de vez, a TV sempre pode destravar a partida quando alguem sumiu:
 * "Pular a vez" (perde a vez, sem pontos) e "Tirar da rodada" (sai do jogo em andamento e volta na proxima).
 */
export const TurnControls: React.FC<{
  room: GameRoom;
  broadcastState: (updater: (prev: GameRoom) => GameRoom) => void;
}> = ({ room, broadcastState }) => {
  const [confirm, setConfirm] = useState<null | 'skip' | 'remove'>(null);
  if (!canControlTurn(room)) return null;
  const pid = currentTurnPlayerId(room);
  const player = room.players.find((p) => p.id === pid);
  if (!pid || !player) return null;
  const offline = player.connected === false;
  const close = () => setConfirm(null);
  const apply = () => {
    // so age se a vez ainda for da mesma pessoa (evita pular duas vezes)
    if (confirm === 'skip') broadcastState((prev) => (currentTurnPlayerId(prev) === pid ? skipTurn(prev) : prev));
    if (confirm === 'remove') broadcastState((prev) => removeFromRound(prev, pid));
    setConfirm(null);
  };
  return (
    <div className="shrink-0 flex flex-wrap items-center justify-end gap-2" data-testid="turn-controls">
      <span className="text-sm text-slate-300">
        Vez de <strong className="text-white">{player.name}</strong>
        {offline ? ' (sem sinal)' : ''}
      </span>
      <button type="button" className="rdb-btn rdb-btn--cream min-h-[44px] px-4" onClick={() => setConfirm('skip')} data-testid="turn-skip">
        Pular a vez
      </button>
      <button type="button" className="rdb-btn rdb-btn--cream min-h-[44px] px-4" onClick={() => setConfirm('remove')} data-testid="turn-remove">
        Tirar da rodada
      </button>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'skip' ? `Pular a vez de ${player.name}?` : `Tirar ${player.name} da rodada?`}
        message={
          confirm === 'skip'
            ? 'Perde a vez, sem pontos, e o jogo segue para o próximo.'
            : 'Sai do jogo em andamento (os pontos ficam) e volta na próxima rodada.'
        }
        confirmLabel={confirm === 'skip' ? 'Pular a vez' : 'Tirar da rodada'}
        onConfirm={apply}
        onCancel={close}
        testId="turn-confirm"
      />
    </div>
  );
};
