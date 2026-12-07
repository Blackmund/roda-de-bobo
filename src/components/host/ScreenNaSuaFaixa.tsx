import { useEffect, useState } from 'react';
import type { GameRoom } from '../../types/game';
import { isBot } from '../../ai/bots';
import { cancelFaixaRound, faixaFace, FAIXA_TARGET, faixaTurn, requestFaixaReveal, updateFaixa } from '../../utils/naSuaFaixaEngine';
import { revealSavedFaixaLine } from '../../utils/naSuaFaixaSecret';
import { faixaColor, FaixaLine, FaixaScale, FaixaTrack } from '../faixa/FaixaScale';
import { NaSuaFaixaController } from '../controller/games/NaSuaFaixaController';

export function ScreenNaSuaFaixa({ room, onUpdateRoom, onNextRound }: {
  room: GameRoom;
  onUpdateRoom: (updater: (prev: GameRoom) => GameRoom) => void;
  onNextRound: () => void;
}) {
  const [handoff, setHandoff] = useState<{ round: string; player: string }>();
  const round = room.naSuaFaixa;
  const roundId = round?.id;
  const subjectId = round?.subjectId;
  const phase = round?.phase;
  useEffect(() => {
    if (room.connectionMode === 'local' && roundId && subjectId && phase === 'UNCOVER') {
      onUpdateRoom((prev) => updateFaixa(prev, roundId, (s) => revealSavedFaixaLine(s, subjectId)));
    }
  }, [room.connectionMode, roundId, subjectId, phase, onUpdateRoom]);

  if (!round || round.usedCards.length !== room.roundNumber) return null;
  const face = faixaFace(round);
  const revealed = phase === 'REVEAL';
  const players = round.playerIds.flatMap((id) => room.players.filter((p) => p.id === id));
  const subject = players.find((p) => p.id === subjectId);
  const current = players.find((p) => p.id === faixaTurn(round));
  const localPlayer = handoff?.round === round.id && players.find((p) => p.id === handoff.player);
  const canPlayLocal = room.connectionMode === 'local' && current && !isBot(current) &&
    (phase === 'CARD' || phase === 'ANSWER' || phase === 'GUESS');
  const endsMatch = players.some((p) => (p.score || 0) + (round.pointsAwarded[p.id] ?? 0) >= FAIXA_TARGET);
  const hasHit = Object.values(round.pointsAwarded).some((points) => points > 0);

  return (
    <main data-testid="faixa-tv" data-phase={phase} className="h-full overflow-auto border border-slate-600 bg-[#172432] text-[#f5f2eb]">
      <div className="mx-auto max-w-7xl px-4 py-4 md:px-7">
        <header className="flex items-center justify-between gap-4 border-b border-slate-500/60 pb-3">
          <h1 className="font-anton text-2xl uppercase tracking-wide text-amber-200">Na Sua Faixa</h1>
          <span className="font-mono text-sm">Rodada {room.roundNumber} · Meta {FAIXA_TARGET} pts</span>
        </header>

        <div className="grid gap-6 py-5 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]">
          <section>
            <p className="font-mono text-sm font-bold text-teal-200">{subject?.name ?? 'Jogador da vez'} na mira</p>
            <h2 className="my-4 font-anton text-4xl leading-tight lg:text-6xl">{face?.pergunta ?? 'Escolha uma das faces da carta'}</h2>
            <p role="status" className="text-sm text-slate-200">
              {phase === 'CARD' && 'Aguardando a escolha do lado da carta.'}
              {phase === 'ANSWER' && 'Leia as cinco respostas em voz alta e marque a linha em segredo.'}
              {phase === 'GUESS' && `Vez de ${current?.name ?? 'apostar'} · ${Object.keys(round.guesses).length}/${round.playerIds.length - 1} barras colocadas`}
              {phase === 'COVERED' && 'Todas as barras foram colocadas.'}
              {phase === 'UNCOVER' && 'Aguardando a linha do aparelho que a marcou.'}
              {revealed && (round.answer === undefined ? 'Rodada anulada.' :
                hasHit ? 'As barras destacadas cruzaram a linha.' : 'Nenhuma barra cruzou a linha.')}
            </p>
            {canPlayLocal && <button type="button" className="rdb-btn rdb-btn--cream mt-4"
              onClick={() => setHandoff({ round: round.id, player: current.id })}>Jogar como {current.name}</button>}
          </section>

          <section aria-label="Barras e régua">
            <div className="relative">
              <ul className="space-y-2">
                {players.map((p) => {
                  const color = faixaColor(round.playerIds, p.id);
                  const points = round.pointsAwarded[p.id] ?? 0;
                  const guess = round.guesses[p.id];
                  return (
                    <li key={p.id}>
                      <div className="mb-1 flex items-center gap-2 text-xs">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
                        <strong className="truncate" style={{ color }}>{p.name}</strong>
                        {p.id === current?.id && phase === 'GUESS' && <span className="text-teal-200">Na vez</span>}
                        <span className="ml-auto font-mono text-amber-200">
                          {revealed && guess && `+${points} · `}{(p.score || 0) + points} pts
                        </span>
                      </div>
                      <FaixaTrack guess={guess} color={color} hit={revealed && points > 0} />
                    </li>
                  );
                })}
              </ul>
              {!revealed && <div data-testid="faixa-cover"
                className="mt-3 grid h-10 place-items-center rounded border border-slate-500/60 bg-[#08111e] font-mono text-xs uppercase tracking-wider text-slate-300">
                {phase === 'CARD' || phase === 'ANSWER' ? 'Linha secreta' : 'Tela fechada'}
              </div>}
              {revealed && round.answer !== undefined && <FaixaLine value={round.answer} />}
            </div>
            {face && <div className="mt-3"><FaixaScale face={face} /></div>}
          </section>
        </div>

        <footer className="flex flex-wrap justify-end gap-3">
          {revealed ? <button type="button" className="rdb-btn rdb-btn--amber" onClick={onNextRound}>
            {endsMatch ? 'Ver resultado final' : 'Próxima rodada'}
          </button> : <>
            <button type="button" className="rdb-btn rdb-btn--cream" onClick={() => {
              if (window.confirm('Anular esta rodada? As barras colocadas não vão pontuar.')) {
                onUpdateRoom((prev) => updateFaixa(prev, round.id, cancelFaixaRound));
              }
            }}>Anular rodada</button>
            {phase === 'COVERED' && <button type="button" className="rdb-btn rdb-btn--amber"
              onClick={() => onUpdateRoom((prev) => updateFaixa(prev, round.id, requestFaixaReveal))}>Revelar linha</button>}
          </>}
        </footer>
        {localPlayer && !revealed && (
          <section role="dialog" aria-modal="true" aria-label={`Vez de ${localPlayer.name}`}
            className="absolute inset-0 z-20 overflow-auto bg-[#0b1621]">
            <div className="mx-auto flex max-w-md items-center justify-between gap-2 p-4">
              <span>Passe a tela para {localPlayer.name}.</span>
              <button type="button" className="rdb-btn rdb-btn--cream" onClick={() => setHandoff(undefined)}>Voltar</button>
            </div>
            <NaSuaFaixaController key={localPlayer.id} room={room} player={localPlayer} onUpdateRoom={(updater) => {
              onUpdateRoom(updater);
              if (phase !== 'CARD') setHandoff(undefined);
            }} />
          </section>
        )}
      </div>
    </main>
  );
}
