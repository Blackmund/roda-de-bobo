import { useEffect, useState } from 'react';
import type { GameRoom, Player } from '../../../types/game';
import {
  cancelFaixaRound, chooseFaixaSide, FAIXA_LENGTH, FAIXA_POINTS, FAIXA_TARGET, faixaFace, faixaTurn,
  faixaWidth, guessFaixa, requestFaixaReveal, updateFaixa
} from '../../../utils/naSuaFaixaEngine';
import type { FaixaPoints } from '../../../utils/naSuaFaixaEngine';
import { revealSavedFaixaLine, saveFaixaLine } from '../../../utils/naSuaFaixaSecret';
import { faixaColor, FaixaLine, FaixaScale, FaixaTrack } from '../../faixa/FaixaScale';

export function NaSuaFaixaController({ room, player, onUpdateRoom }: {
  room: GameRoom;
  player: Player;
  onUpdateRoom: (updater: (prev: GameRoom) => GameRoom) => void;
}) {
  const [value, setValue] = useState<FaixaPoints>(2);
  const [line, setLine] = useState(500);
  const [center, setCenter] = useState(500);
  const round = room.naSuaFaixa;
  const roundId = round?.id;
  const phase = round?.phase;
  const isSubject = player.id === round?.subjectId;

  useEffect(() => {
    if (isSubject && phase === 'UNCOVER' && roundId) {
      onUpdateRoom((prev) => updateFaixa(prev, roundId, (s) => revealSavedFaixaLine(s, player.id)));
    }
  }, [isSubject, player.id, phase, roundId, onUpdateRoom]);

  if (!round || round.usedCards.length !== room.roundNumber) return null;
  const face = faixaFace(round);
  const color = faixaColor(round.playerIds, player.id);
  const current = room.players.find((p) => p.id === faixaTurn(round));
  const subject = room.players.find((p) => p.id === round.subjectId)?.name ?? 'Jogador da vez';
  const isAnswer = isSubject && phase === 'ANSWER';
  const isGuess = phase === 'GUESS' && current?.id === player.id;
  const width = faixaWidth(value);
  const start = Math.max(0, Math.min(FAIXA_LENGTH - width, center - width / 2));
  const canDirect = room.connectionMode === 'multi' &&
    (player.isVip || player.isMasterControl || room.players[0]?.id === player.id);
  const apply = (fn: Parameters<typeof updateFaixa>[2]) => onUpdateRoom((prev) => updateFaixa(prev, round.id, fn));

  return (
    <main data-testid="faixa-mobile" className="faixa-mobile bg-[#172432] text-[#f5f2eb]">
      <div className="faixa-mobile-content mx-auto max-w-md space-y-4 p-4">
        <header className="flex items-center justify-between gap-2 border-b border-slate-500 pb-3">
          <h1 className="font-anton text-2xl uppercase text-amber-200">Na Sua Faixa</h1>
          <span className="font-mono text-xs">Rodada {room.roundNumber} · Meta {FAIXA_TARGET}</span>
        </header>
        <p className="font-bold text-teal-200">{isSubject ? 'Você está na mira' : `${subject} na mira`}</p>
        {phase === 'CARD' && isSubject && <fieldset className="faixa-mobile-sides grid gap-2">
          <legend className="mb-2 font-bold">Qual lado você quer jogar?</legend>
          {round.card.faces.map((side, i) => <div key={side.pergunta} className="space-y-2 border border-slate-500 p-2">
            <FaixaScale face={side} />
            <button type="button" className="rdb-btn rdb-btn--cream min-h-11 w-full"
              onClick={() => apply((s) => chooseFaixaSide(s, player.id, i))}>Jogar lado {i === 0 ? 'A' : 'B'}</button>
          </div>)}
        </fieldset>}
        {isGuess && <fieldset>
          <legend className="mb-2 font-bold">Escolha o tamanho da barra</legend>
          <div className="grid grid-cols-3 gap-2">
            {FAIXA_POINTS.map((points) => <button key={points} type="button" aria-pressed={value === points}
              className={'min-h-11 border px-1 text-sm font-bold ' + (value === points ? 'border-amber-200 bg-amber-200 text-slate-950' : 'border-slate-400')}
              onClick={() => setValue(points)}>{points} {points === 1 ? 'ponto' : 'pontos'}</button>)}
          </div>
        </fieldset>}

        {face && <div className="faixa-device faixa-mobile-device">
          <div className="faixa-mechanism">
            <div className="faixa-tracks">
              {isAnswer && round.playerIds.filter((id) => id !== round.subjectId).map((id) => (
                <FaixaTrack key={id} color={faixaColor(round.playerIds, id)} />
              ))}
              {Object.entries(round.guesses).map(([id, guess]) => <div key={id}>
                <p className="mb-1 text-xs font-bold" style={{ color: faixaColor(round.playerIds, id) }}>
                  {room.players.find((p) => p.id === id)?.name} · {guess.value} {guess.value === 1 ? 'ponto' : 'pontos'}
                </p>
                <FaixaTrack guess={guess} color={faixaColor(round.playerIds, id)}
                  hit={phase === 'REVEAL' && round.answer !== undefined ? (round.pointsAwarded[id] ?? 0) > 0 : undefined} />
              </div>)}
            </div>
            {isGuess && <div className="faixa-mobile-slider">
              <FaixaTrack guess={{ start, value }} color={color} preview />
              <input type="range" aria-label="Posição da barra"
                min={width / 2} max={FAIXA_LENGTH - width / 2} step={1} value={start + width / 2}
                style={{ width: `${(1 - width / FAIXA_LENGTH) * 100}%` }}
                onChange={(e) => setCenter(Number(e.currentTarget.value))} />
            </div>}
            {isAnswer && <div className="faixa-mobile-slider faixa-mobile-slider--line">
              <input type="range" aria-label="Posição da linha"
                min={0} max={FAIXA_LENGTH} step={1} value={line}
                onChange={(e) => setLine(Number(e.currentTarget.value))} />
            </div>}
            {isAnswer && <FaixaLine value={line} />}
            {phase === 'REVEAL' && round.answer !== undefined && <FaixaLine value={round.answer} />}
          </div>
          <div className="faixa-card-holder"><FaixaScale face={face} /></div>
        </div>}

        {isAnswer ? <>
          <p className="text-sm">Leia a pergunta e as cinco respostas em voz alta. Depois deslize sua linha em segredo.</p>
          <button type="button" className="rdb-btn rdb-btn--amber min-h-12 w-full"
            onClick={() => apply((s) => saveFaixaLine(s, player.id, line))}>Cobrir linha</button>
        </> : isGuess ? <button type="button" className="rdb-btn rdb-btn--amber min-h-12 w-full"
          onClick={() => apply((s) => guessFaixa(s, player.id, { start, value }))}>Colocar barra</button>
        : (!isSubject || phase !== 'CARD') && <p role="status" className="border border-slate-500 p-3 text-sm">
          {phase === 'REVEAL'
            ? round.answer === undefined ? 'Rodada anulada.' : `Você ganhou ${round.pointsAwarded[player.id] ?? 0} pontos.`
            : phase === 'GUESS' ? `Vez de ${current?.name ?? 'apostar'}.`
            : phase === 'COVERED' || phase === 'UNCOVER' ? 'Barras colocadas. Aguarde a revelação.'
            : 'Aguarde a escolha de quem está na mira.'}
        </p>}
        {canDirect && phase === 'COVERED' && <button type="button" className="rdb-btn rdb-btn--amber"
          onClick={() => apply(requestFaixaReveal)}>Revelar linha</button>}
        {canDirect && phase !== 'REVEAL' && <button type="button" className="faixa-cancel"
          onClick={() => { if (window.confirm('Anular esta rodada?')) apply(cancelFaixaRound); }}>Anular rodada</button>}
      </div>
    </main>
  );
}
