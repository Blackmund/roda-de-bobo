import React, { useMemo } from 'react';
import { LogOut, RefreshCw, RotateCcw, Trophy, LayoutGrid } from 'lucide-react';
import type { GameRoom, Player } from '../../types/game';
import { buildVictoryModel } from '../../app/victory/victoryModel';
import { PlayerMark } from '../rdb/PlayerMark';
import { sounds } from '../../utils/soundEffects';

export interface MobileGameOverViewProps {
  room: GameRoom;
  player: Player;
  isMasterOrLeader: boolean;
  onSyncState: () => void;
  onLeaveOrSwitchPlayer: () => void;
  onRematch?: () => void;
  onReturnToLobby: () => void;
}

export const MobileGameOverView: React.FC<MobileGameOverViewProps> = ({
  room,
  player,
  isMasterOrLeader,
  onSyncState,
  onLeaveOrSwitchPlayer,
  onRematch,
  onReturnToLobby
}) => {
  const model = useMemo(() => buildVictoryModel(room), [room]);

  const myEntry = useMemo(() => {
    if (model.mode === 'individual') {
      return model.ranking.find((e) => e.id === player.id);
    }
    return model.ranking.find((e) => e.teamId === player.team);
  }, [model, player.id, player.team]);

  return (
    <div
      data-testid="mobile-game-over-view"
      className="bg-[#07080d] text-white flex flex-col max-w-md mx-auto p-3 sm:p-4 gap-2.5"
    >
      {/* Top Bar */}
      <header className="bg-slate-900 border border-slate-700 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="min-w-0">
            <div className="font-anton text-sm text-white uppercase tracking-wide truncate">
              {model.gameName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          <button
            type="button"
            data-testid="mobile-gameover-sync-btn"
            onClick={() => {
              sounds.playTick();
              onSyncState();
            }}
            className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl border border-cyan-500/50 bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-200 font-mono-code text-xs font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
            aria-label="Sincronizar"
            title="Sincronizar"
          >
            <RefreshCw size={14} />
          </button>

          <button
            type="button"
            data-testid="mobile-gameover-leave-btn"
            onClick={() => {
              sounds.playFlip();
              onLeaveOrSwitchPlayer();
            }}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-500/50 bg-rose-950/60 hover:bg-rose-900/60 text-rose-200 font-mono-code text-xs font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Champion Spotlight */}
      <main className="flex flex-col gap-2.5">
        <section
          data-testid="mobile-gameover-champion-card"
          className="bg-slate-900 border-2 border-amber-400/70 p-3 space-y-2"
        >
          <h1 className="flex items-center gap-2 text-amber-300 text-xs font-mono-code font-bold uppercase">
            <Trophy size={16} aria-hidden="true" />
            <span>{model.kicker}</span>
          </h1>

          <div className="grid gap-2">
            {model.champions.map((champ) => (
              <div
                key={champ.id}
                className="flex items-center gap-2 border-t border-amber-400/30 pt-2"
              >
                <div className="flex items-center -space-x-1">
                  {champ.members.slice(0, 3).map((m) => (
                    <span
                      key={m.id}
                      className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-sm"
                    >
                      <PlayerMark p={m} />
                    </span>
                  ))}
                </div>
                <div className="flex-1 min-w-0 flex flex-wrap items-baseline justify-between gap-x-2">
                  <div className="font-anton text-2xl text-white uppercase leading-tight break-words">
                    {champ.name}
                  </div>
                  <div className="font-mono-code text-sm font-bold text-amber-300">
                    {champ.score} {model.unit.toUpperCase()}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {model.line && (
            <p className="text-xs font-mono-code text-slate-300">{model.line}</p>
          )}
        </section>

        {/* My Placement */}
        {myEntry && (
          <section
            data-testid="mobile-gameover-my-placement"
            className="bg-cyan-950/40 border border-cyan-400/60 px-3 py-2 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-cyan-400 text-slate-950 font-anton text-lg flex items-center justify-center shrink-0">
                #{myEntry.rank}
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-mono-code text-cyan-300 font-bold uppercase">
                  SUA COLOCAÇÃO
                </div>
                <div className="font-anton text-base text-white uppercase truncate">
                  {myEntry.name}
                </div>
              </div>
            </div>
            <div className="font-anton text-xl text-amber-300 shrink-0">
              {myEntry.score} {model.unit.toUpperCase()}
            </div>
          </section>
        )}

        {/* Full Ranking */}
        <section
          data-testid="mobile-gameover-ranking"
          className="bg-slate-900 border border-slate-700 p-3 space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-mono-code text-slate-300 font-bold uppercase border-b border-slate-800 pb-2">
            <h2>Placar final</h2>
          </div>

          <ol className="space-y-1.5" aria-label="Classificação">
            {model.ranking.map((entry) => {
              const isMine = myEntry?.id === entry.id;
              return (
                <li
                  key={entry.id}
                  className={`px-2 py-1.5 border flex items-center justify-between gap-2 ${
                    entry.isWinner
                      ? 'border-amber-400/60 bg-amber-950/30'
                      : isMine
                      ? 'border-cyan-400/60 bg-cyan-950/30'
                      : 'border-slate-800 bg-slate-950/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-anton text-sm w-6 text-center shrink-0 ${
                        entry.rank === 1
                          ? 'text-amber-300'
                          : entry.rank === 2
                          ? 'text-slate-200'
                          : entry.rank === 3
                          ? 'text-amber-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {entry.rank}º
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-xs shrink-0">
                      <PlayerMark p={entry.members[0] || { name: entry.name }} />
                    </span>
                    <span className="font-anton text-sm text-white uppercase break-words min-w-0">
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-mono-code text-xs font-black text-amber-300 shrink-0">
                    {entry.note && `${entry.note} · `}{entry.score} {model.unit.toUpperCase()}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      {/* Bottom Actions */}
      <footer className="shrink-0 space-y-2">
        {isMasterOrLeader ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {onRematch && (
              <button
                type="button"
                data-testid="mobile-gameover-rematch-btn"
                onClick={() => {
                  sounds.playPowerup();
                  onRematch();
                }}
                className="min-h-[48px] w-full py-3 px-4 border border-rose-300 bg-rose-700 text-white font-anton text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-rose-600 cursor-pointer"
              >
                <RotateCcw size={16} />
                <span>Jogar de novo</span>
              </button>
            )}
            <button
              type="button"
              data-testid="mobile-gameover-lobby-btn"
              onClick={() => {
                sounds.playTick();
                onReturnToLobby();
              }}
              className="min-h-[48px] w-full py-3 px-4 rounded-xl border-2 border-amber-400/70 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-anton text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <LayoutGrid size={16} />
              <span>Escolher outro jogo</span>
            </button>
          </div>
        ) : (
          <div
            data-testid="mobile-gameover-waiting-host"
            role="status"
            className="border border-cyan-400/60 bg-cyan-950/30 p-3 space-y-1"
          >
            <div className="text-xs font-mono-code text-cyan-200 font-bold uppercase">
              <span>Aguardando o próximo jogo</span>
            </div>
            <p className="text-xs text-slate-300">
              O anfitrião escolhe. Você continua nesta sala.
            </p>
          </div>
        )}
      </footer>
    </div>
  );
};
