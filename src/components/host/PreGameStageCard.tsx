import React from 'react';
import { GameId, GameRoom, Player } from '../../types/game';
import { getActiveTeamIds, TEAM_META } from '../../utils/teamUtils';
import { GameCardArt } from '../art/GameCardArt';
import { PlayerMark } from '../rdb/PlayerMark';

interface PreGameStageCardProps {
  gameId: GameId;
  room: GameRoom;
  headline: string;
  description: string;
  actorLabel: string;
  actor?: Player;
  guesserLabel?: string;
  guesser?: Player;
  ctaLabel: string;
  ctaTestId?: string;
  onStart: () => void;
}

const ACCENT: Partial<Record<GameId, string>> = {
  mimica: '#F5B700',
  'mega-resenha': '#F97316',
  proibido: '#17B8B8',
  'como-eu-pinto': '#A855F7'
};

/** Tela pré-jogo com identidade própria, placar das equipes e destaque de quem faz e quem adivinha. */
export const PreGameStageCard: React.FC<PreGameStageCardProps> = ({
  gameId,
  room,
  headline,
  description,
  actorLabel,
  actor,
  guesserLabel = 'Adivinha',
  guesser,
  ctaLabel,
  ctaTestId,
  onStart
}) => {
  const accent = ACCENT[gameId] || '#17B8B8';
  const activeTeamIds = getActiveTeamIds(room);

  return (
    <section
      className="rdb-pro-ready !gap-4 !py-4"
      data-testid={`pregame-stage-${gameId}`}
    >
      <div className="flex flex-col md:flex-row items-center justify-center gap-6 w-full max-w-4xl">
        <div
          className="relative overflow-hidden w-28 h-28 md:w-36 md:h-36 shrink-0 border-2 bg-[#080d22] p-2 flex items-center justify-center shadow-[0_0_24px_rgba(0,0,0,0.5)] animate-pulse"
          style={{ borderColor: accent }}
        >
          <div className="relative w-full h-full flex items-center justify-center [&>*]:!static [&>*]:w-full [&>*]:h-full">
            <GameCardArt gameId={gameId} />
          </div>
        </div>

        <div className="flex-1 min-w-0 text-center md:text-left space-y-2">
          <h2 className="!m-0">{headline}</h2>
          <p className="!m-0 !max-w-xl">{description}</p>
        </div>
      </div>

      {/* Destaque de quem faz e quem adivinha */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
        <div
          className="flex items-center gap-3 px-4 py-2.5 border-2 bg-[#080d22]"
          style={{ borderColor: accent }}
        >
          {actor && <PlayerMark p={actor} />}
          <div className="min-w-0 text-left">
            <div className="font-mono-code text-xs uppercase font-bold" style={{ color: accent }}>
              {actorLabel}
            </div>
            <div className="font-anton text-xl text-white uppercase truncate">
              {actor?.name || '—'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 px-4 py-2.5 border-2 border-white/25 bg-[#080d22]">
          {guesser && <PlayerMark p={guesser} />}
          <div className="min-w-0 text-left">
            <div className="font-mono-code text-xs uppercase font-bold text-slate-300">
              {guesserLabel}
            </div>
            <div className="font-anton text-xl text-white uppercase truncate">
              {guesser?.name || '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Placar das equipes */}
      {activeTeamIds.length > 0 && (room.players || []).length > 2 && (
        <div className="flex flex-wrap items-center justify-center gap-3 w-full max-w-2xl">
          {activeTeamIds.map((tid) => {
            const team = room.teams[tid];
            const meta = TEAM_META[tid];
            return (
              <div
                key={tid}
                className="flex items-center gap-3 px-4 py-1.5 border bg-black/50"
                style={{ borderColor: meta.hex }}
              >
                <span className="font-anton text-sm uppercase" style={{ color: meta.hex }}>
                  {team?.name || meta.defaultName}
                </span>
                <span className="font-anton text-lg text-white">
                  {team?.score ?? 0} pts
                </span>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        data-testid={ctaTestId}
        className="rdb-btn rdb-setup-start"
        onClick={onStart}
      >
        {ctaLabel}
      </button>
    </section>
  );
};
