import { useEffect, useState } from 'react';
import type { GameRoom } from '../../types/game';
import { isBot } from '../../ai/bots';
import { cancelFaixaRound, faixaFace, FAIXA_TARGET, faixaTurn, requestFaixaReveal, updateFaixa } from '../../utils/naSuaFaixaEngine';
import { revealSavedFaixaLine } from '../../utils/naSuaFaixaSecret';
import { faixaColor, FaixaLine, FaixaScale, FaixaTrack } from '../faixa/FaixaScale';
import { NaSuaFaixaController } from '../controller/games/NaSuaFaixaController';
import { ConfirmDialog } from '../rdb/ConfirmDialog';

export function ScreenNaSuaFaixa({ room, onUpdateRoom, onNextRound }: {
  room: GameRoom;
  onUpdateRoom: (updater: (prev: GameRoom) => GameRoom) => void;
  onNextRound: () => void;
}) {
  const [handoff, setHandoff] = useState<{ round: string; player: string }>();
  const [confirmCancel, setConfirmCancel] = useState(false);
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
  const bettors = round.playerIds.filter((id) => id !== subjectId);
  const subject = players.find((p) => p.id === subjectId);
  const current = players.find((p) => p.id === faixaTurn(round));
  const localPlayer = handoff?.round === round.id && players.find((p) => p.id === handoff.player);
  const canPlayLocal = room.connectionMode === 'local' && current && !isBot(current) &&
    (phase === 'CARD' || phase === 'ANSWER' || phase === 'GUESS');
  const endsMatch = players.some((p) => (p.score || 0) + (round.pointsAwarded[p.id] ?? 0) >= FAIXA_TARGET);
  const hasHit = Object.values(round.pointsAwarded).some((points) => points > 0);

  return (
    <main data-testid="faixa-tv" data-phase={phase} className="faixa-tv">
      <div className="faixa-tv-layout">
        <section className="faixa-tv-copy">
          <header className="faixa-tv-meta">
            <h1 className="font-anton uppercase tracking-wide text-amber-200">Na Sua Faixa</h1>
            <span className="font-mono text-xs text-slate-300">Rodada {room.roundNumber} · Meta {FAIXA_TARGET} pts</span>
          </header>
          <p className="font-mono text-sm font-bold text-teal-200">{subject?.name ?? 'Jogador da vez'} na mira</p>
          <h2 className="faixa-tv-question font-anton">{face?.pergunta ?? 'Escolha uma das faces da carta'}</h2>
          <ul aria-label="Placar" className="faixa-score">
            {players.map((p) => {
              const points = round.pointsAwarded[p.id] ?? 0;
              return (
                <li key={p.id}>
                  <span
                    className="faixa-player-dot inline-flex items-center justify-center text-[10px] font-anton text-slate-950 leading-none"
                    style={{ backgroundColor: faixaColor(round.playerIds, p.id) }}
                    aria-hidden="true"
                  >
                    {p.name.slice(0, 2).toUpperCase()}
                  </span>
                  <strong className="truncate">{p.name}</strong>
                  {p.id === current?.id && <span className="text-xs text-teal-200">Na vez</span>}
                  <span className="ml-auto whitespace-nowrap font-mono text-amber-200">
                    {revealed && round.guesses[p.id] && `+${points} · `}{(p.score || 0) + points} pts
                  </span>
                </li>
              );
            })}
          </ul>
          <p role="status" className="mt-4 text-sm text-slate-200">
            {phase === 'CARD' && 'Aguardando a escolha do lado da carta.'}
            {phase === 'ANSWER' && 'Leia as cinco respostas em voz alta e marque a linha em segredo.'}
            {phase === 'GUESS' && `${Object.keys(round.guesses).length}/${bettors.length} barras colocadas`}
            {phase === 'COVERED' && 'Todas as barras foram colocadas.'}
            {phase === 'UNCOVER' && 'Aguardando a linha do aparelho que a marcou.'}
            {revealed && (round.answer === undefined ? 'Rodada anulada.' :
              hasHit ? 'As barras destacadas cruzaram a linha.' : 'Nenhuma barra cruzou a linha.')}
          </p>
          {canPlayLocal && <button type="button" className="rdb-btn rdb-btn--cream mt-4"
            onClick={() => setHandoff({ round: round.id, player: current.id })}>Jogar como {current.name}</button>}
        </section>

        <section aria-label="Barras e régua" className="faixa-tv-board">
          <div className="faixa-device" key={round.id}>
            <div className="faixa-mechanism">
              <ul aria-label="Trilhos de aposta" className="faixa-tracks">
                {bettors.map((id) => (
                  <li key={id} aria-label={players.find((p) => p.id === id)?.name}>
                    <FaixaTrack guess={round.guesses[id]} color={faixaColor(round.playerIds, id)}
                      hit={revealed && round.answer !== undefined ? (round.pointsAwarded[id] ?? 0) > 0 : undefined} />
                  </li>
                ))}
              </ul>
              <div className="faixa-screen-slot">
                <div data-testid="faixa-cover" className="faixa-cover" data-open={revealed}
                  aria-hidden={revealed} role="img" aria-label="Tela fechada" />
              </div>
              {revealed && round.answer !== undefined && <FaixaLine value={round.answer} />}
            </div>
            <div className="faixa-card-holder">{face && <FaixaScale face={face} />}</div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono-code text-slate-300 mt-1">
            <span>Barras:</span>
            <span className="px-2 py-0.5 border border-white/20 bg-black/40">Longa = 1 pt</span>
            <span className="px-2 py-0.5 border border-white/20 bg-black/40">Média = 2 pts</span>
            <span className="px-2 py-0.5 border border-amber-400/50 bg-amber-950/30 text-amber-200">Curta = 3 pts</span>
          </div>
          <footer className="faixa-tv-actions">
            {revealed ? <button type="button" className="rdb-btn rdb-btn--amber" onClick={onNextRound}>
              {endsMatch ? 'Ver resultado final' : 'Próxima rodada'}
            </button> : <>
              <button type="button" className="faixa-cancel" onClick={() => setConfirmCancel(true)}>Anular rodada</button>
              {phase === 'COVERED' && <button type="button" className="rdb-btn rdb-btn--amber"
                onClick={() => onUpdateRoom((prev) => updateFaixa(prev, round.id, requestFaixaReveal))}>Revelar linha</button>}
            </>}
          </footer>
        </section>
        <ConfirmDialog open={confirmCancel} title="Anular esta rodada?" message="As barras colocadas não vão pontuar."
          confirmLabel="Anular rodada" onCancel={() => setConfirmCancel(false)} testId="faixa-cancel-confirm"
          onConfirm={() => { setConfirmCancel(false); onUpdateRoom((prev) => updateFaixa(prev, round.id, cancelFaixaRound)); }} />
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
