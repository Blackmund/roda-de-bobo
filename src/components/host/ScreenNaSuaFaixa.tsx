import { useState } from 'react';
import type { GameRoom } from '../../types/game';
import { isBot } from '../../ai/bots';
import { faixaWidth, revealFaixa, updateFaixa } from '../../utils/naSuaFaixaEngine';
import { FaixaScale } from '../faixa/FaixaScale';
import { PlayerMark } from '../rdb/PlayerMark';
import { NaSuaFaixaController } from '../controller/games/NaSuaFaixaController';

export function ScreenNaSuaFaixa({ room, onUpdateRoom, onNextRound }: {
  room: GameRoom;
  onUpdateRoom: (updater: (prev: GameRoom) => GameRoom) => void;
  onNextRound: () => void;
}) {
  const [handoff, setHandoff] = useState<{ round: string; player: string }>();
  const round = room.naSuaFaixa;
  if (!round || round.usedCards.length !== room.roundNumber) return null;
  const revealed = round.phase === 'REVEAL';
  const players = room.players.filter((p) => round.playerIds.includes(p.id));
  const subject = players.find((p) => p.id === round.subjectId);
  const received = Object.keys(round.guesses).length;
  const missing = round.playerIds.length - 1 - received;
  const localPlayer = handoff?.round === round.id && players.find((p) => p.id === handoff.player);
  return (
    <main data-testid="faixa-tv" className="h-full overflow-auto bg-[#0b1621] text-white border border-slate-600">
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-7">
        <header className="flex items-center justify-between gap-3 border-b border-slate-600 pb-3">
          <h1 className="font-anton uppercase text-2xl tracking-wide text-amber-200">Na Sua Faixa</h1>
          <span className="font-mono text-sm">Rodada {room.roundNumber}/{room.maxRounds}</span>
        </header>

        <div className="grid gap-6 py-5 md:grid-cols-[1.3fr_1fr] md:py-7">
          <section>
            <p className="text-teal-200 font-bold">{subject?.name ?? 'Jogador da vez'} na mira</p>
            <h2 className="font-anton text-3xl md:text-5xl leading-tight my-4">{round.card.pergunta}</h2>
            <FaixaScale card={round.card} marked={(n) => revealed && round.answer === n} />
            <p className="mt-4 text-slate-200" role="status">
              {revealed
                ? round.answer === undefined ? 'Rodada pulada.' : `Resposta revelada: ${round.answer}`
                : round.phase === 'ANSWER'
                  ? 'Aguardando a resposta secreta no celular.'
                  : `${received} de ${round.playerIds.length - 1} palpites recebidos.`}
            </p>
          </section>

          <section aria-label="Placar" className="border border-slate-600 bg-slate-950/50">
            <h2 className="px-3 py-2 border-b border-slate-600 text-xs font-mono uppercase tracking-widest text-teal-200">Placar</h2>
            <ul className="divide-y divide-slate-800">
              {players.map((p) => {
                const guess = round.guesses[p.id];
                const points = round.pointsAwarded[p.id] ?? 0;
                return (
                  <li key={p.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <PlayerMark p={p} />
                    <span className="font-bold truncate">{p.name}</span>
                    <span className="ml-auto text-right text-slate-300">
                      {p.id === round.subjectId ? 'Na mira' : revealed
                        ? guess ? `${guess.start}–${guess.start + faixaWidth(guess.value) - 1} · +${points}` : 'Sem palpite'
                        : guess ? 'Enviado' : 'Aguardando'}
                    </span>
                    <strong className="min-w-12 text-right font-mono text-amber-200">{(p.score || 0) + points} pts</strong>
                    {room.connectionMode === 'local' && !isBot(p) &&
                      (round.phase === 'ANSWER' ? p.id === round.subjectId :
                        round.phase === 'GUESS' && p.id !== round.subjectId && !guess) && (
                      <button type="button" className="rdb-btn rdb-btn--cream"
                        onClick={() => setHandoff({ round: round.id, player: p.id })}>Jogar</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <footer className="flex justify-end">
          {revealed ? (
            <button type="button" className="rdb-btn rdb-btn--amber" onClick={onNextRound}>
              {room.roundNumber >= room.maxRounds ? 'Ver resultado final' : 'Próxima rodada'}
            </button>
          ) : (
            <button type="button" className="rdb-btn rdb-btn--amber" onClick={() => {
              if ((missing > 0 || round.answer === undefined) &&
                  !window.confirm('Encerrar a rodada sem esperar quem ainda não enviou?')) return;
              onUpdateRoom((prev) => updateFaixa(prev, round.id, revealFaixa));
            }}>
              {round.phase === 'ANSWER' ? 'Pular rodada' : missing ? `Revelar com ${received} palpites` : 'Revelar resposta'}
            </button>
          )}
        </footer>
        {localPlayer && !revealed && (
          <section role="dialog" aria-modal="true" aria-label={`Vez de ${localPlayer.name}`}
            className="absolute inset-0 z-20 overflow-auto bg-[#0b1621]">
            <div className="max-w-md mx-auto p-4 flex items-center justify-between gap-2">
              <span>Passe a tela para {localPlayer.name}.</span>
              <button type="button" className="rdb-btn rdb-btn--cream" onClick={() => setHandoff(undefined)}>Voltar</button>
            </div>
            <NaSuaFaixaController key={localPlayer.id} room={room} player={localPlayer} onUpdateRoom={(updater) => {
              setHandoff(undefined);
              onUpdateRoom(updater);
            }} />
          </section>
        )}
      </div>
    </main>
  );
}
