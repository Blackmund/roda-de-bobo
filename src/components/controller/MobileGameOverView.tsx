import React, { useMemo } from 'react';
import { Crown, LogOut, RefreshCw, RotateCcw, Sparkles, Trophy, LayoutGrid } from 'lucide-react';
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
      className="min-h-[100dvh] bg-[#07080d] text-white flex flex-col justify-between max-w-md mx-auto p-3 sm:p-4 gap-3.5 select-none"
    >
      {/* Top Bar */}
      <header className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 shadow-lg shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-1 rounded-lg bg-amber-400 text-slate-950 font-mono-code text-xs font-black uppercase shrink-0">
            #{room.roomId}
          </span>
          <div className="min-w-0">
            <div className="font-anton text-sm text-white uppercase tracking-wide truncate">
              {model.gameName}
            </div>
            <div className="text-[11px] font-mono-code text-amber-300 font-bold uppercase">
              Fim de Jogo · Placar Final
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
      <main className="flex-1 flex flex-col gap-3.5">
        <section
          data-testid="mobile-gameover-champion-card"
          className="bg-slate-900/95 border-2 border-amber-400/70 rounded-2xl p-4 text-center space-y-3 shadow-[0_0_25px_rgba(251,191,36,0.2)]"
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/50 text-amber-300 text-xs font-mono-code font-black uppercase tracking-wider">
            <Trophy size={14} />
            <span>{model.kicker}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {model.champions.map((champ) => (
              <div
                key={champ.id}
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-amber-400/40"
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
                <div className="text-left">
                  <div className="font-anton text-lg text-white uppercase leading-tight">
                    {champ.name}
                  </div>
                  <div className="font-mono-code text-xs font-bold text-amber-300">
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
            className="bg-cyan-950/40 border border-cyan-400/60 rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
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
          className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2 flex-1"
        >
          <div className="flex items-center justify-between text-xs font-mono-code text-slate-300 font-bold uppercase border-b border-slate-800 pb-2">
            <span className="flex items-center gap-1.5">
              <Sparkles size={13} className="text-cyan-400" />
              <span>PLACAR GERAL</span>
            </span>
            <span>{model.ranking.length} {model.mode === 'team' ? 'equipes' : 'jogadores'}</span>
          </div>

          <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
            {model.ranking.map((entry) => {
              const isMine = myEntry?.id === entry.id;
              return (
                <div
                  key={entry.id}
                  className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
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
                    <span className="font-anton text-sm text-white uppercase truncate">
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-mono-code text-xs font-black text-amber-300 shrink-0">
                    {entry.note && `${entry.note} · `}{entry.score} {model.unit.toUpperCase()}
                  </span>
                </div>
              );
            })}
          </div>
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
                className="min-h-[48px] w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-rose-500 text-white font-anton text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(6,182,212,0.35)] hover:brightness-110 cursor-pointer"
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
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 text-center space-y-1"
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-mono-code text-amber-300 font-bold uppercase">
              <Crown size={14} />
              <span>Aguardando o anfitrião</span>
            </div>
            <p className="text-xs text-slate-300">
              Olhe para a TV! Assim que o Host escolher o próximo jogo, seu controle será atualizado.
            </p>
          </div>
        )}
      </footer>
    </div>
  );
};
