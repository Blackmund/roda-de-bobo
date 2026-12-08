import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Check,
  Clock,
  Eraser,
  Eye,
  EyeOff,
  Infinity as InfinityIcon,
  Info,
  Pencil,
  Redo2,
  RotateCcw,
  Swords,
  Trash2,
  Undo2,
  X as XIcon
} from 'lucide-react';
import { ComoEuPintoState, DrawStroke, GameRoom } from '../../types/game';
import { PreGameStageCard } from './PreGameStageCard';
import { sounds } from '../../utils/soundEffects';
import { isShowRuleset } from '../../config/rulesets';
import { TEAM_META } from '../../utils/teamUtils';
import { resolvePublicShareOrigin } from '../../utils/multiplayerRoomEngine';
import { DrawingCanvas } from '../DrawingCanvas';
import { DynamicQRCode } from '../DynamicQRCode';
import {
  PINTO_BRUSH_PRESETS,
  PINTO_COLORS,
  PINTO_ASPECT,
  PINTO_PAPER_COLOR,
  addStroke,
  clearDrawing,
  dismissTvWordReveal,
  endDrawing,
  finishSteal,
  markDrawn,
  pintoGuessMatches,
  pintoRoundPoints,
  redoStroke,
  setPintoOutcome,
  setLiveStroke,
  skipWord,
  startPintoWithMode,
  stealWord,
  tickPintoTimer,
  undoStroke
} from '../../utils/comoEuPintoEngine';

interface ScreenComoEuPintoProps {
  room: GameRoom;
  isTvMode?: boolean;
  onUpdatePintoState: (updater: (prev: ComoEuPintoState) => ComoEuPintoState) => void;
  onNextRound: () => void;
}

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/**
 * Palpites digitados na TV: um campo por jogador que adivinha (os nomes embaixo, como nos outros jogos).
 * Acertou a palavra = ponto direto; errou = o palpite fica riscado no campo ate a proxima tentativa.
 */
const PintoGuessRow: React.FC<{ room: GameRoom; st: ComoEuPintoState; onHit: (name: string) => void }> = ({ room, st, onHit }) => {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [misses, setMisses] = useState<Record<string, string>>({});
  useEffect(() => {
    setDrafts({});
    setMisses({});
  }, [st.currentIndex, st.drawerPlayerId]);
  const sameTeam = room.players.filter((p) => p.id !== st.drawerPlayerId && p.team === st.drawTeam);
  const guessers = (sameTeam.length > 0 ? sameTeam : room.players.filter((p) => p.id !== st.drawerPlayerId)).slice(0, 8);
  if (guessers.length === 0) return null;
  const word = st.words[st.currentIndex] || '';
  const submit = (pid: string, name: string) => {
    const g = (drafts[pid] || '').trim();
    if (!g) return;
    setDrafts((d) => ({ ...d, [pid]: '' }));
    if (pintoGuessMatches(g, word)) onHit(name);
    else {
      sounds.playTick();
      setMisses((m) => ({ ...m, [pid]: g }));
    }
  };
  return (
    <div className="rdb-pinto-guesses" data-testid="pinto-guess-row">
      {guessers.map((p) => (
        <label key={p.id} className={'rdb-pinto-guess' + (misses[p.id] ? ' is-miss' : '')}>
          <span>{p.name}</span>
          <input
            data-testid={`pinto-guess-${p.id}`}
            value={drafts[p.id] || ''}
            placeholder={misses[p.id] ? misses[p.id] : 'Palpite…'}
            autoComplete="off"
            onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit(p.id, p.name);
            }}
          />
        </label>
      ))}
    </div>
  );
};

export const ScreenComoEuPinto: React.FC<ScreenComoEuPintoProps> = ({ room, onUpdatePintoState, onNextRound }) => {
  const st = room.comoEuPinto;
  const updateRef = useRef(onUpdatePintoState);
  updateRef.current = onUpdatePintoState;
  const [color, setColor] = useState<string>(PINTO_COLORS[0]);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [lineWidth, setLineWidth] = useState<number>(0.011);
  const [opacity, setOpacity] = useState<number>(1);
  const [guessFlash, setGuessFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!guessFlash) return;
    const t = window.setTimeout(() => setGuessFlash(null), 1800);
    return () => window.clearTimeout(t);
  }, [guessFlash]);

  useEffect(() => {
    if (!st || room.timerConfig === 0 || st.phase !== 'PLAYING' || !st.timerActive) return;
    const interval = setInterval(() => {
      updateRef.current((prev) => {
        const next = tickPintoTimer(prev);
        if (next.phase !== 'PLAYING' && prev.phase === 'PLAYING') sounds.playBuzzer();
        else if (next.timerSeconds <= 10 && next.timerSeconds > 0) sounds.playTick(next.timerSeconds);
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [room.timerConfig, st?.phase, st?.timerActive]);

  if (!st) {
    return <div className="p-6 text-center font-mono-code text-slate-300">Carregando rodada...</div>;
  }

  const drawer = room.players.find((p) => p.id === st.drawerPlayerId);
  const guesser = room.players.find((p) => p.id === st.guesserPlayerId);
  const teamMeta = TEAM_META[st.drawTeam];
  const teamName = room.teams[st.drawTeam]?.name || teamMeta.defaultName;
  const rivalName = st.rivalTeam ? room.teams[st.rivalTeam]?.name || TEAM_META[st.rivalTeam].defaultName : '';
  const isShow = isShowRuleset(room.customConfig);
  const isLocalRoom = room.connectionMode === 'local';
  const free = room.timerConfig === 0;
  const hits = st.outcomes.filter((o) => o === 'correct').length;
  const pts = pintoRoundPoints(st);
  const openCount = st.outcomes.filter((o) => o === 'pending').length;

  const isTvDrawingMode = st.inputMode === 'tv';
  const activeColor = tool === 'eraser' ? PINTO_PAPER_COLOR : color;
  const activeOpacity = tool === 'eraser' ? 1 : opacity;
  const shareOrigin = resolvePublicShareOrigin();
  const padJoinUrl = `${shareOrigin}/?join=${room.roomId}&role=client&pad=1`;

  const startLocalTv = () => {
    sounds.playPowerup();
    onUpdatePintoState((prev) => startPintoWithMode(prev, 'tv', room.timerConfig > 0, isLocalRoom));
  };
  const startPadOrHost = () => {
    sounds.playPowerup();
    onUpdatePintoState((prev) => startPintoWithMode(prev, 'pad', room.timerConfig > 0, isLocalRoom));
  };
  const onStroke = (s: DrawStroke) => onUpdatePintoState((prev) => addStroke(prev, s));
  const hit = () => {
    sounds.playSuccess();
    onUpdatePintoState((prev) => {
      const next = markDrawn(prev);
      if (next.phase === 'SUMMARY' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        confetti({ particleCount: 42, spread: 55, disableForReducedMotion: true });
      }
      return next;
    });
  };

  const clock = free ? 'Livre' : fmt(st.timerSeconds);
  const clockHot = !free && st.timerSeconds <= 10 && st.phase === 'PLAYING';

  return (
    <div data-testid="pinto-screen" className="rdb-pro">
      <header className="rdb-lim-bar">
        <span className="rdb-lim-title">
          Como eu pinto
          <span className="rdb-lim-round">{teamName}</span>
          {isShow && (
            <span data-testid="pinto-show-ruleset-chip" className="rdb-nota-scale" data-tip="Regras do programa: sem letras nem números">
              programa
            </span>
          )}
        </span>
        <span className="rdb-lim-rule" tabIndex={0} data-tip="Quem desenha não pode escrever letras ou números nem falar da palavra. Quando o tempo acaba, a dupla rival tenta as palavras que faltaram.">
          <Info size={16} />
        </span>
        <div className="rdb-lim-tools">
          <span data-testid="pinto-timer-display" className={'rdb-lim-timer' + (clockHot ? ' is-hot' : '')} data-tip={free ? 'Sem limite de tempo' : 'Tempo da rodada'}>
            {free ? <InfinityIcon size={16} /> : <Clock size={16} />}
            {clock}
          </span>
          {st.phase === 'PLAYING' && isTvDrawingMode && !st.tvRevealGate && (
            <button
              type="button"
              data-testid="pinto-toggle-word-btn"
              className={'rdb-lim-icon' + (st.wordHidden ? '' : ' is-on')}
              aria-pressed={!st.wordHidden}
              aria-label={st.wordHidden ? 'Mostrar a palavra' : 'Ocultar a palavra'}
              data-tip={st.wordHidden ? 'Espiar a palavra na TV' : 'Ocultar a palavra na TV'}
              onClick={() => {
                sounds.playFlip();
                onUpdatePintoState((prev) => ({ ...prev, wordHidden: !prev.wordHidden }));
              }}
            >
              {st.wordHidden ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          )}
        </div>
      </header>
      <span className="sr-only">
        <span data-testid="pinto-drawer-name">{drawer?.name || '—'}</span>
        <span data-testid="pinto-guesser-name">{guesser?.name || '—'}</span>
      </span>

      {st.phase === 'READY' && isLocalRoom && (
        <section data-testid="pinto-mode-choice" className="rdb-pinto-choice">
          <div className={`rdb-pinto-choice-card ${st.inputMode !== 'tv' ? 'is-rec' : ''}`}>
            <div className="rdb-pinto-choice-top">
              <span className="rdb-tag">Ideal · Estilo Gartic TV</span>
              <h3>1 celular como prancheta</h3>
              <p>
                Conecte 1 celular. O tema fica escondido só nele e a TV espelha o desenho ao vivo. Na troca de vez é só passar o celular.
              </p>
            </div>
            <div className="rdb-pinto-qr-row">
              <div className="rdb-pinto-qr-box">
                <DynamicQRCode url={padJoinUrl} size={132} />
              </div>
              <div className="rdb-pinto-qr-meta">
                <span className="rdb-pinto-room-code">SALA {room.roomId}</span>
                <span
                  data-testid="pinto-pad-connection-status"
                  className={`rdb-pinto-conn ${st.padConnected ? 'is-on' : ''}`}
                >
                  {st.padConnected ? 'Prancheta conectada' : 'Aguardando prancheta'}
                </span>
                <span className="rdb-pinto-qr-hint">
                  Aponte a câmera do celular para usar só como tela de desenho.
                </span>
              </div>
            </div>
            <button
              type="button"
              data-testid="pinto-start-pad-btn"
              className="rdb-btn rdb-setup-start"
              onClick={startPadOrHost}
            >
              Começar na prancheta
              <ArrowRight />
            </button>
          </div>

          <div className={`rdb-pinto-choice-card ${st.inputMode === 'tv' ? 'is-rec' : ''}`}>
            <div className="rdb-pinto-choice-top">
              <span className="rdb-lim-round">Sem celular extra</span>
              <h3>Só pela TV</h3>
              <p>
                Pede para todos fecharem os olhos para revelar a palavra para {drawer?.name || 'quem desenha'}, depois oculta no botão de olhinho.
              </p>
            </div>
            <div className="rdb-pinto-tv-note">
              <strong>{st.words.length} palavras nesta rodada</strong>
              <span>
                {drawer?.name || 'Desenhista'} desenha na TV e {guesser?.name || 'dupla'} adivinha. Sem letras nem números.
              </span>
            </div>
            <button
              type="button"
              data-testid="pinto-start-btn"
              className="rdb-btn"
              onClick={startLocalTv}
            >
              Jogar só pela TV
            </button>
          </div>
        </section>
      )}

      {st.phase === 'READY' && !isLocalRoom && (
        <PreGameStageCard
          gameId="como-eu-pinto"
          room={room}
          headline={`${st.words.length} palavras`}
          description={`${drawer?.name} desenha no celular e ${guesser?.name} adivinha olhando a TV. A palavra aparece só no celular de ${drawer?.name}; a TV espelha o desenho ao vivo.`}
          actorLabel="Desenha"
          actor={drawer}
          guesserLabel="Adivinha"
          guesser={guesser}
          ctaLabel={free ? 'Começar' : `Iniciar cronômetro (${room.timerConfig}s)`}
          ctaTestId="pinto-start-btn"
          onStart={startPadOrHost}
        />
      )}

      {st.phase === 'PLAYING' && isTvDrawingMode && st.tvRevealGate && (
        <section data-testid="pinto-tv-blind-gate" className="rdb-pro-ready rdb-pinto-gate">
          <span className="rdb-lim-round">
            Palavra {st.currentIndex + 1} de {st.words.length}
          </span>
          {st.wordHidden !== false ? (
            <>
              <h2>Todos fechem os olhos</h2>
              <p>
                Só <strong>{drawer?.name || 'quem vai desenhar'}</strong> pode olhar a TV agora para ver a palavra secreta.
              </p>
              <button
                type="button"
                data-testid="pinto-tv-reveal-secret-btn"
                className="rdb-btn rdb-setup-start"
                onClick={() => {
                  sounds.playFlip();
                  onUpdatePintoState((prev) => ({ ...prev, wordHidden: false }));
                }}
              >
                <Eye /> Mostrar palavra para {drawer?.name || 'desenhista'}
              </button>
            </>
          ) : (
            <>
              <div data-testid="pinto-current-word" className="rdb-pinto-secret-word">
                {st.words[st.currentIndex]}
              </div>
              <p>Memorize a palavra, peça para os outros abrirem os olhos e comece o desenho.</p>
              <button
                type="button"
                data-testid="pinto-tv-hide-and-draw-btn"
                className="rdb-btn rdb-pro-hit"
                onClick={() => {
                  sounds.playPowerup();
                  onUpdatePintoState((prev) => dismissTvWordReveal(prev, room.timerConfig > 0));
                }}
              >
                <EyeOff /> Ocultar palavra e desenhar
              </button>
            </>
          )}
        </section>
      )}

      {st.phase === 'PLAYING' && isTvDrawingMode && !st.tvRevealGate && (
        <>
          <div className="rdb-pro-progress">
            <div className="rdb-pro-dots">
              {st.words.map((_, i) => (
                <i key={i} className={st.outcomes[i] === 'correct' ? 'is-hit' : i === st.currentIndex ? 'is-now' : ''}>
                  {st.outcomes[i] === 'correct' ? <Check size={14} strokeWidth={4} /> : i + 1}
                </i>
              ))}
            </div>
            {st.wordHidden ? (
              <span className="rdb-word-hidden">Palavra oculta (use o olhinho no topo se precisar espiar)</span>
            ) : (
              <strong data-testid="pinto-current-word" className="rdb-pinto-inline-word">
                {st.words[st.currentIndex]}
              </strong>
            )}
            <div className="rdb-pro-counts" data-testid="pinto-score">
              <span data-tip="Acertos">
                <Check size={16} /> {hits}
              </span>
              <span data-tip="Pontos nesta rodada">+{pts.draw}</span>
            </div>
          </div>

          <div className="rdb-pinto-studio">
            <div className="rdb-pinto-studio-left" role="toolbar" aria-label="Ferramentas de desenho na TV">
              <button
                type="button"
                aria-label="Lápis"
                aria-pressed={tool === 'pen'}
                onClick={() => setTool('pen')}
                className={`rdb-lim-icon ${tool === 'pen' ? 'is-on' : ''}`}
              >
                <Pencil size={16} />
              </button>
              <button
                type="button"
                aria-label="Borracha"
                aria-pressed={tool === 'eraser'}
                onClick={() => setTool('eraser')}
                className={`rdb-lim-icon ${tool === 'eraser' ? 'is-on' : ''}`}
              >
                <Eraser size={16} />
              </button>
              <button
                type="button"
                data-testid="pinto-undo-btn"
                className="rdb-lim-icon"
                aria-label="Desfazer"
                data-tip="Desfazer o último traço"
                onClick={() => onUpdatePintoState((prev) => undoStroke(prev))}
              >
                <Undo2 size={16} />
              </button>
              <button
                type="button"
                data-testid="pinto-redo-btn"
                className="rdb-lim-icon"
                aria-label="Refazer"
                data-tip="Refazer traço"
                onClick={() => onUpdatePintoState((prev) => redoStroke(prev))}
              >
                <Redo2 size={16} />
              </button>
              <button
                type="button"
                data-testid="pinto-clear-btn"
                className="rdb-lim-icon"
                aria-label="Limpar"
                data-tip="Limpar o desenho"
                onClick={() => onUpdatePintoState((prev) => clearDrawing(prev))}
              >
                <Trash2 size={16} />
              </button>
            </div>

            <div className="rdb-pinto-canvas">
              <DrawingCanvas
                testId="pinto-canvas"
                strokes={st.strokes}
                liveStroke={st.liveStroke}
                editable={true}
                color={activeColor}
                lineWidth={tool === 'eraser' ? Math.max(0.018, lineWidth * 1.4) : lineWidth}
                opacity={activeOpacity}
                backgroundColor={PINTO_PAPER_COLOR}
                aspect={PINTO_ASPECT}
                onLiveStroke={(s) => onUpdatePintoState((prev) => setLiveStroke(prev, s))}
                onStroke={onStroke}
              />
            </div>

            <div className="rdb-pinto-studio-right">
              <div className="rdb-pinto-preview">
                <span
                  style={{
                    backgroundColor: activeColor,
                    opacity: activeOpacity,
                    width: `${Math.max(8, Math.min(26, lineWidth * 1000))}px`,
                    height: `${Math.max(8, Math.min(26, lineWidth * 1000))}px`,
                    border: activeColor === '#FFFFFF' ? '1px solid #0a0b1e' : 'none'
                  }}
                />
              </div>
              <div className="rdb-pinto-presets">
                {PINTO_BRUSH_PRESETS.map((preset) => {
                  const isActive = Math.abs(lineWidth - preset.width) < 0.0025;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={isActive ? 'is-on' : ''}
                      onClick={() => setLineWidth(preset.width)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <div className="rdb-pinto-tools">
                {PINTO_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Cor ${c}`}
                    data-testid={`pinto-color-${c.slice(1)}`}
                    onClick={() => {
                      setTool('pen');
                      setColor(c);
                    }}
                    style={{ backgroundColor: c }}
                    className={tool === 'pen' && color === c ? 'is-on' : ''}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="rdb-pinto-sliders">
            <label>
              <span>Espessura</span>
              <input
                type="range"
                min={0.003}
                max={0.032}
                step={0.001}
                value={lineWidth}
                onChange={(e) => setLineWidth(Number(e.target.value))}
              />
            </label>
            <label>
              <span>Opacidade</span>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
            </label>
          </div>

          <footer className="rdb-pro-foot">
            <button type="button" data-testid="pinto-hit-btn" className="rdb-btn rdb-pro-hit" onClick={hit}>
              <Check size={20} strokeWidth={3} /> Acertou (+1)
            </button>
            <button
              type="button"
              data-testid="pinto-skip-btn"
              className="rdb-btn"
              disabled={openCount <= 1}
              onClick={() => {
                sounds.playFlip();
                onUpdatePintoState((prev) => skipWord(prev));
              }}
            >
              <RotateCcw /> Pular
            </button>
            <div className="rdb-pro-foot-end">
              <button
                type="button"
                data-testid="pinto-end-btn"
                className="rdb-btn"
                onClick={() => {
                  sounds.playFlip();
                  onUpdatePintoState((prev) => endDrawing(prev));
                }}
              >
                Encerrar tempo
              </button>
            </div>
          </footer>
        </>
      )}

      {st.phase === 'PLAYING' && !isTvDrawingMode && (
        <>
          <div className="rdb-pro-progress">
            <div className="rdb-pro-dots">
              {st.words.map((_, i) => (
                <i key={i} className={st.outcomes[i] === 'correct' ? 'is-hit' : i === st.currentIndex ? 'is-now' : ''}>
                  {st.outcomes[i] === 'correct' ? <Check size={14} strokeWidth={4} /> : i + 1}
                </i>
              ))}
            </div>
            {st.padPassGate ? (
              <span data-testid="pinto-mirror-status" className="rdb-pinto-mirror-pill">
                Passando o celular para {drawer?.name || 'quem desenha'}...
              </span>
            ) : (
              <span />
            )}
            <div className="rdb-pro-counts" data-testid="pinto-score">
              <span data-tip="Acertos">
                <Check size={16} /> {hits}
              </span>
              <span data-tip="Pontos nesta rodada">+{pts.draw}</span>
            </div>
          </div>

          <div className="rdb-pinto-board rdb-pinto-mirror">
            <div className="rdb-pinto-canvas">
              <DrawingCanvas
                testId="pinto-canvas"
                strokes={st.strokes}
                liveStroke={st.liveStroke}
                editable={false}
                backgroundColor={PINTO_PAPER_COLOR}
                aspect={PINTO_ASPECT}
              />
            </div>
            {guessFlash && (
              <div key={guessFlash} className="rdb-pinto-flash" data-testid="pinto-guess-flash">
                {guessFlash}
              </div>
            )}
          </div>

          <PintoGuessRow
            room={room}
            st={st}
            onHit={(name) => {
              setGuessFlash(`${name} acertou!`);
              hit();
            }}
          />

          <footer className="rdb-pro-foot">
            <button type="button" data-testid="pinto-hit-btn" className="rdb-btn rdb-pro-hit" onClick={hit}>
              <Check size={20} strokeWidth={3} /> Acertou (+1)
            </button>
            <button
              type="button"
              data-testid="pinto-skip-btn"
              className="rdb-btn"
              disabled={openCount <= 1}
              onClick={() => {
                sounds.playFlip();
                onUpdatePintoState((prev) => skipWord(prev));
              }}
            >
              <RotateCcw /> Pular
            </button>
            <div className="rdb-pro-foot-end">
              <button
                type="button"
                data-testid="pinto-end-btn"
                className="rdb-btn"
                onClick={() => {
                  sounds.playFlip();
                  onUpdatePintoState((prev) => endDrawing(prev));
                }}
              >
                Encerrar tempo
              </button>
            </div>
          </footer>
        </>
      )}

      {st.phase === 'STEAL' && (
        <section data-testid="pinto-steal" className="rdb-pro-sum">
          <div className="rdb-pro-sum-head">
            <span className="rdb-lim-round">Tempo esgotado</span>
            <h2>
              {rivalName} <small>pode roubar</small>
            </h2>
            <p>A dupla rival palpita as palavras que faltaram (1 ponto cada). Se quem desenhou acertou no fim do tempo, o ponto é dela.</p>
          </div>
          <div className="rdb-pro-sum-grid">
            {st.words.map((w, i) =>
              st.outcomes[i] === 'pending' ? (
                <div key={i} className="rdb-pro-sum-card">
                  <span className="rdb-pro-sum-top">
                    <strong>{w}</strong>
                  </span>
                  <button
                    type="button"
                    data-testid={`pinto-steal-${i}`}
                    className="rdb-btn rdb-pro-hit"
                    onClick={() => {
                      sounds.playSuccess();
                      onUpdatePintoState((prev) => stealWord(prev, i));
                    }}
                  >
                    <Swords /> {rivalName} acertou
                  </button>
                  <button
                    type="button"
                    data-testid={`pinto-late-hit-${i}`}
                    className="rdb-btn"
                    data-tip="Acertaram no fim do tempo: o ponto vai para quem desenhou"
                    onClick={() => {
                      sounds.playSuccess();
                      onUpdatePintoState((prev) => setPintoOutcome(prev, i, 'correct'));
                    }}
                  >
                    <Check /> {teamName} acertou
                  </button>
                </div>
              ) : null
            )}
          </div>
          <div className="rdb-pro-sum-foot">
            <span />
            <button type="button" data-testid="pinto-finish-steal-btn" className="rdb-btn rdb-setup-start" onClick={() => onUpdatePintoState((prev) => finishSteal(prev))}>
              Finalizar o roubo
              <ArrowRight />
            </button>
          </div>
        </section>
      )}

      {st.phase === 'SUMMARY' && (
        <section data-testid="pinto-summary" className="rdb-pro-sum rdb-pinto-sum">
          {/* Uma linha só: o que aconteceu, quem desenhou e quanto fez, e a ação de avançar */}
          <header className="rdb-pinto-sum-head">
            <span className="rdb-tag">Fim da rodada</span>
            <div className="rdb-pinto-sum-who">
              <h2>
                {drawer?.name || teamName} <b>+{pts.draw}</b>
              </h2>
              <p>
                {guesser ? `Desenhou para ${guesser.name}` : 'Desenhou'}
                {drawer && drawer.name !== teamName ? ` · ${teamName}` : ''}
                {st.rivalTeam ? ` · ${rivalName} +${pts.rival}` : ''}
                <span className="rdb-pinto-sum-hint"> · Clique no desenho para marcar o acerto</span>
              </p>
            </div>
            <button type="button" data-testid="pinto-next-round-btn" className="rdb-btn rdb-setup-start" onClick={onNextRound}>
              Confirmar pontos e avançar
              <ArrowRight />
            </button>
          </header>
          <div className="rdb-pinto-thumbs" style={{ ['--n' as string]: st.words.length }}>
            {st.words.map((w, i) => {
              const outcome = st.outcomes[i];
              const who = guesser?.name || teamName;
              const next: 'pending' | 'correct' | 'stolen' =
                outcome === 'correct' ? (st.rivalTeam ? 'stolen' : 'pending') : outcome === 'stolen' ? 'pending' : 'correct';
              const tip =
                outcome === 'correct'
                  ? st.rivalTeam
                    ? `Clique para dar o ponto a ${rivalName} (roubo)`
                    : 'Clique para desmarcar o acerto'
                  : outcome === 'stolen'
                    ? 'Clique para desmarcar'
                    : `Clique na imagem se ${who} acertou`;
              return (
                <button
                  type="button"
                  key={i}
                  data-testid={`pinto-sum-hit-${i}`}
                  data-tip={tip}
                  aria-pressed={outcome !== 'pending'}
                  aria-label={`${w}: ${outcome === 'correct' ? 'acertou' : outcome === 'stolen' ? 'roubada' : 'não acertou'}. ${tip}`}
                  className={'rdb-pinto-thumb' + (outcome === 'correct' ? ' is-hit' : outcome === 'stolen' ? ' is-stolen' : '')}
                  onPointerMove={(e) => {
                    // a dica acompanha o mouse dentro do desenho
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty('--tip-x', `${e.clientX - r.left}px`);
                    e.currentTarget.style.setProperty('--tip-y', `${e.clientY - r.top}px`);
                    // perto da borda direita a dica abre para a esquerda do cursor
                    e.currentTarget.style.setProperty('--tip-dx', e.clientX - r.left > r.width * 0.55 ? 'calc(-100% - 14px)' : '14px');
                  }}
                  onClick={() => {
                    sounds.playTick();
                    onUpdatePintoState((prev) => setPintoOutcome(prev, i, next));
                  }}
                >
                  <span className="rdb-pinto-thumb-art">
                    <DrawingCanvas testId={`pinto-thumb-${i}`} strokes={st.drawings[i] ?? []} backgroundColor={PINTO_PAPER_COLOR} aspect={PINTO_ASPECT} />
                  </span>
                  <span className="rdb-pinto-thumb-word">
                    {outcome === 'correct' ? <Check size={30} strokeWidth={4} /> : outcome === 'stolen' ? <Swords size={30} /> : <XIcon size={30} strokeWidth={4} />}
                    {w}
                    {outcome === 'stolen' ? <small>roubada</small> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
