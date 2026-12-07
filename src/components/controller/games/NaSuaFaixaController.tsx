import { useState } from 'react';
import type { GameRoom, Player } from '../../../types/game';
import { answerFaixa, FAIXA_POINTS, faixaWidth, guessFaixa, revealFaixa, updateFaixa, validFaixaGuess } from '../../../utils/naSuaFaixaEngine';
import type { FaixaPoints } from '../../../utils/naSuaFaixaEngine';
import { FaixaScale } from '../../faixa/FaixaScale';

export function NaSuaFaixaController({ room, player, onUpdateRoom }: {
  room: GameRoom;
  player: Player;
  onUpdateRoom: (updater: (prev: GameRoom) => GameRoom) => void;
}) {
  const [value, setValue] = useState<FaixaPoints>(2);
  const [start, setStart] = useState<number>();
  const round = room.naSuaFaixa;
  if (!round || round.usedCards.length !== room.roundNumber) return null;
  const isSubject = player.id === round.subjectId;
  const reveal = round.phase === 'REVEAL';
  const isAnswer = isSubject && round.phase === 'ANSWER';
  const isGuess = !isSubject && round.phase === 'GUESS' && !round.guesses[player.id] && round.playerIds.includes(player.id);
  const subject = room.players.find((p) => p.id === round.subjectId)?.name ?? 'Jogador da vez';
  const width = isGuess ? faixaWidth(value) : 1;
  const submission = round.guesses[player.id];
  const canDirect = room.connectionMode === 'multi' &&
    (player.isVip || player.isMasterControl || room.players[0]?.id === player.id);
  const enabled = (n: number) => !isGuess || validFaixaGuess({ start: n, value });
  const send = () => {
    if (start === undefined || !enabled(start)) return;
    onUpdateRoom((prev) => updateFaixa(prev, round.id, (state) => isAnswer
      ? answerFaixa(state, player.id, start) : guessFaixa(state, player.id, { start, value })));
  };
  return (
    <main data-testid="faixa-mobile" className="bg-[#0b1621] text-white">
      <div className="max-w-md mx-auto p-4 space-y-5">
        <header className="flex justify-between items-center gap-2 border-b border-slate-600 pb-3">
          <h1 className="text-2xl uppercase font-anton text-amber-200">Na Sua Faixa</h1>
          <span className="text-xs font-mono">Rodada {room.roundNumber}/{room.maxRounds}</span>
        </header>
        <section>
          <p className="text-teal-200 font-bold">{isSubject ? 'Você está na mira' : `${subject} na mira`}</p>
          <h2 className="font-anton text-3xl my-2">{round.card.pergunta}</h2>
        </section>

        {isGuess && <fieldset>
          <legend className="font-bold mb-2">Escolha quanto vale o palpite</legend>
          <div className="grid grid-cols-3 gap-2">
            {FAIXA_POINTS.map((points) => <button key={points} type="button" aria-pressed={value === points}
              className={'p-2 border text-sm font-bold ' + (value === points ? 'border-teal-200 bg-teal-200 text-slate-950' : 'border-slate-500')}
              onClick={() => { setValue(points); setStart(undefined); }}>
              {points} {points === 1 ? 'ponto' : 'pontos'}<br />{faixaWidth(points)} {points === 4 ? 'posição' : 'posições'}
            </button>)}
          </div>
        </fieldset>}

        {(isAnswer || isGuess || reveal) && <div className="space-y-2">
          {!reveal && <p className="font-bold">{isAnswer ? 'Escolha sua posição em segredo' : 'Toque no início da sua faixa'}</p>}
          <FaixaScale card={round.card}
            marked={(n) => reveal ? round.answer === n : start !== undefined && n >= start && n < start + width}
            onPick={reveal ? undefined : setStart} enabled={enabled} />
        </div>}

        {(isAnswer || isGuess) ? (
          <button type="button" disabled={start === undefined} onClick={send} className="rdb-btn rdb-btn--amber w-full min-h-12 disabled:opacity-35">
            {isAnswer ? 'Confirmar resposta' : 'Confirmar palpite'}
          </button>
        ) : <p role="status" className="p-4 border border-slate-600 bg-slate-950/50">
          {reveal
            ? round.answer === undefined ? 'Rodada pulada.' : `Resposta: ${round.answer} · Você ganhou ${round.pointsAwarded[player.id] ?? 0} pontos.`
            : isSubject ? 'Resposta guardada. Aguarde a revelação.'
            : submission ? `Faixa guardada: ${submission.start}–${submission.start + faixaWidth(submission.value) - 1}. Aguarde a revelação.`
            : 'Aguardando a resposta secreta.'}
        </p>}
        {canDirect && !reveal && <button type="button" className="rdb-btn rdb-btn--amber" onClick={() => {
          const allGuessed = Object.keys(round.guesses).length === round.playerIds.length - 1;
          if (!allGuessed && !window.confirm('Encerrar a rodada sem esperar quem ainda não enviou?')) return;
          onUpdateRoom((prev) => updateFaixa(prev, round.id, revealFaixa));
        }}>{round.phase === 'ANSWER' ? 'Pular rodada' : 'Revelar resposta'}</button>}
      </div>
    </main>
  );
}
