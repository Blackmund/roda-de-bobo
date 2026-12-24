import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { GameRoom } from '../types/game';
import { sounds } from '../utils/soundEffects';
import { ComparePlayersModal } from './lazyScreens';
import { GlobalStats } from '../components/GlobalStats';
import { PartyAchievements } from '../components/PartyAchievements';
import { FixedPlayersHallOfFame } from '../components/FixedPlayersHallOfFame';
import { computePartyAchievements } from '../utils/achievements';
import {
  computeMatchMVP,
  computeMatchPlayerComparison,
  shareMatchResults,
  getMatchRoundActivityLog
} from '../utils/sessionPersistence';
import { GameCardArt } from '../components/art/GameCardArt';
import { PlayerMark } from '../components/rdb/PlayerMark';
import { Check, ChevronDown, Copy, Dice, History, RotateCcw, Settings, Swords, Trophy, X } from '../components/rdb/rdbIcons';
import { buildVictoryModel, type VictoryEntry } from './victory/victoryModel';
import { runVictoryIntro, type VictoryIntroHandle } from './victory/victoryIntro';
import '../styles/victory.css';

type ExtraPanel = 'achievements' | 'hall-of-fame' | 'activity-log' | 'history';

interface GameOverScreenProps {
  room: GameRoom;
  setShareFeedback: React.Dispatch<React.SetStateAction<{ status: 'idle' | 'shared'; text?: string }>>;
  setActiveGameOverPanel: React.Dispatch<React.SetStateAction<ExtraPanel | null>>;
  setIsCompareModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  shareFeedback: { status: 'idle' | 'shared'; text?: string };
  isCompareModalOpen: boolean;
  activeGameOverPanel: ExtraPanel | null;
  handleReturnToLobby: () => void;
  handleRematch?: () => void;
  handleRematchSetup?: () => void;
  handleResetSessionStats: () => void;
}

/** Entrada: rodando (tela travada), cauda (tela usavel, conquistas ainda passando), encerrada. */
type IntroState = 'run' | 'tail' | 'off';

const PANEL_TITLES: Record<ExtraPanel, string> = {
  achievements: 'Conquistas da partida',
  'hall-of-fame': 'Hall da Fama',
  'activity-log': 'Rodada a rodada',
  history: 'Histórico da sessão'
};

/** Marca(s) de quem esta na entrada: ilustracao quando houver, senao o bloco com iniciais. */
const EntryMarks: React.FC<{ entry: VictoryEntry; max?: number }> = ({ entry, max = 4 }) => {
  const shown = entry.members.slice(0, max);
  if (shown.length === 0) return <PlayerMark p={{ name: entry.name }} />;
  return (
    <>
      {shown.map((m) =>
        m.winnerSpriteUrl ? (
          <img key={m.id} className="vic-sprite" src={m.winnerSpriteUrl} alt="" />
        ) : (
          <PlayerMark key={m.id} p={m} />
        )
      )}
    </>
  );
};

/** Nome em letras soltas (caem uma a uma na entrada); palavras nao quebram no meio. */
const SplitName: React.FC<{ text: string }> = ({ text }) => {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span aria-hidden="true">
      {words.map((w, wi) => (
        <React.Fragment key={wi}>
          {wi > 0 && ' '}
          <span className="vic-word">
            {Array.from(w).map((ch, ci) => (
              <span key={ci} className="vic-letter" data-vi="name-part">
                {ch}
              </span>
            ))}
          </span>
        </React.Fragment>
      ))}
    </span>
  );
};

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  room,
  setShareFeedback,
  setActiveGameOverPanel,
  setIsCompareModalOpen,
  shareFeedback,
  isCompareModalOpen,
  activeGameOverPanel,
  handleReturnToLobby,
  handleRematch,
  handleRematchSetup,
  handleResetSessionStats
}) => {
  const reduceMotion = useReducedMotion();
  const model = useMemo(() => buildVictoryModel(room), [room]);
  const [intro, setIntro] = useState<IntroState>(reduceMotion ? 'off' : 'run');
  const [statsOpen, setStatsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<VictoryIntroHandle | null>(null);

  const mvp = computeMatchMVP(room);
  const playerComparison = computeMatchPlayerComparison(room);
  const roundActivityLog = getMatchRoundActivityLog(room);
  const partyAchievements = computePartyAchievements(room);

  const hero = model.champions[0] || model.ranking[0];
  // no empate entram todos os campeoes (vitoria dividida); senao, no maximo 3
  const heroes = model.champions;
  const individual = model.mode === 'individual';

  // Entrada em tom de transmissao (pulada para quem pede menos movimento)
  useEffect(() => {
    if (reduceMotion) {
      setIntro('off');
      sounds.playFanfare();
      return;
    }
    const root = rootRef.current;
    if (!root) return;
    const handle = runVictoryIntro(root, {
      onInteractive: () => setIntro((s) => (s === 'run' ? 'tail' : s)),
      onDone: () => setIntro('off')
    });
    introRef.current = handle;
    return () => {
      handle.cancel();
      introRef.current = null;
    };
  }, [reduceMotion]);

  // Qualquer tecla ou toque pula a entrada (convencao de jogo)
  useEffect(() => {
    if (intro !== 'run') return;
    const skip = (e: Event) => {
      if (e instanceof KeyboardEvent && ['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
      e.preventDefault();
      introRef.current?.finish();
    };
    window.addEventListener('keydown', skip);
    const root = rootRef.current;
    root?.addEventListener('pointerdown', skip);
    return () => {
      window.removeEventListener('keydown', skip);
      root?.removeEventListener('pointerdown', skip);
    };
  }, [intro]);

  const handleShareMatchResults = async () => {
    sounds.playSuccess();
    const payload = individual
      ? mvp
      : {
          ...mvp,
          name: `${hero?.name ?? ''} (${hero?.members.map((m) => m.name).join(' & ') ?? ''})`,
          teamName: 'Pontuação em equipe',
          score: hero?.score ?? 0
        };
    const result = await shareMatchResults(room, payload);
    setShareFeedback({ status: 'shared', text: result.text });
    window.setTimeout(() => {
      setShareFeedback((prev) => (prev.status === 'shared' ? { status: 'idle' } : prev));
    }, 4000);
  };

  const openPanel = (panel: ExtraPanel) => {
    sounds.playFlip();
    setActiveGameOverPanel((prev) => (prev === panel ? null : panel));
  };

  const toggleStats = () => {
    sounds.playFlip();
    setStatsOpen((v) => !v);
  };

  const heroName = hero?.name ?? '';
  const heroMarkCount = Math.min(
    4,
    model.tie ? heroes.length : heroes.reduce((n, h) => n + Math.min(h.members.length, 4), 0)
  );
  const membersLine =
    !individual && hero && hero.members.length > 1 && !model.tie ? hero.members.map((m) => m.name).join(' & ') : '';
  const locked = intro === 'run';
  const bigRanking = model.ranking.length > 6;
  const medalsHint =
    model.medals.length > 0 ? ` · ${model.medals.length} ${model.medals.length === 1 ? 'medalha' : 'medalhas'}` : '';

  return (
    <motion.div
      key="screen-game-over"
      ref={rootRef}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="vic"
      data-intro={intro === 'off' ? 'off' : 'run'}
      data-testid="gameover-screen"
    >
      {/* Fundo: raios chapados que giram devagar a partir do campeao */}
      <div className="vic-bg" aria-hidden="true" data-vi="bg" data-vi-hide="">
        <div className="vic-bg-rays" />
      </div>
      <div className="vic-dots" aria-hidden="true" />

      {/* Marca d'agua gigante */}
      <div className="vic-watermark" aria-hidden="true" data-vi="wm" data-vi-hide="">
        {model.watermark}
      </div>

      <div className={`vic-stage${statsOpen ? ' is-compact' : ''}`}>
        {/* Carta do campeao (entra virada e vira no campeao) */}
        <section className="vic-card" data-testid="gameover-winner-centerpiece" data-vi="card" data-vi-hide="">
          <div className="vic-art">
            <div className="vic-art-rays" aria-hidden="true" />
            {model.gameId && (
              <div className="vic-art-game" aria-hidden="true">
                <GameCardArt gameId={model.gameId} />
              </div>
            )}
            {heroes.length > 0 && (
              <div className={`vic-hero-marks n${heroMarkCount}`} data-vi="hero" data-vi-hide="">
                <span className="vic-hero-bob">
                  {heroes.slice(0, 4).map((h) => (
                    <EntryMarks key={h.id} entry={h} max={model.tie ? 1 : 4} />
                  ))}
                </span>
                <span className="vic-hero-ring" data-vi="hero-ring" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="vic-card-foot">
            {heroes.length > 0 && (
              <span className="vic-kicker" data-vi="kicker">
                {model.kicker}
              </span>
            )}
            <h1
              data-testid="gameover-winner-name"
              className={`vic-name${model.tie ? ' is-tie' : ''}`}
              aria-label={heroes.length === 0 ? model.kicker : heroes.map((h) => h.name).join(', ')}
            >
              {heroes.length === 0 ? (
                model.kicker
              ) : model.tie && heroes.length > 3 ? (
                <span data-vi="name-part">{heroes.map((h) => h.name).join(' · ')}</span>
              ) : model.tie ? (
                heroes.map((h) => (
                  <span key={h.id} className="vic-name-line" data-vi="name-part">
                    {h.name}
                  </span>
                ))
              ) : (
                <SplitName text={heroName} />
              )}
            </h1>
            {heroes.length > 0 && (
              <div className="vic-scoreline">
                <span className="vic-score">
                  <span data-vi="score" data-final={hero?.score ?? 0}>
                    {hero?.score}
                  </span>
                  <small>{model.unit}</small>
                </span>
                {(membersLine || model.line) && (
                  <span className="vic-line" data-vi="line">
                    {membersLine && <span>{membersLine}</span>}
                    {model.line && <span>{model.line}</span>}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* verso da carta: guarda o suspense enquanto o placar sobe */}
          {intro !== 'off' && (
            <div className="vic-back" data-vi="back" aria-hidden="true">
              <b>?</b>
            </div>
          )}
        </section>

        {/* Placar final e ações do anfitrião */}
        <aside className="vic-side" inert={locked}>
          {model.ranking.length > 0 && (
            <>
              <h2 id="vic-ranking-title" className="vic-rank-title" data-vi="rank-title" data-vi-hide="">
                Placar final
              </h2>
              <ol className={`vic-rank${bigRanking ? ' is-two-col' : ''}`} aria-labelledby="vic-ranking-title">
                {model.ranking.map((e) => (
                  <li
                    key={e.id}
                    className={`vic-row${e.isWinner ? ' is-winner' : ''}`}
                    data-testid={`vic-rank-row-${e.id}`}
                    data-vi="row"
                    data-vi-hide=""
                    data-winner={e.isWinner ? 'true' : 'false'}
                  >
                    <span className="vic-row-pos" aria-label={`${e.rank}º lugar`} data-vi-pos="">
                      {e.rank}º
                    </span>
                    <span className="vic-row-marks">
                      <EntryMarks entry={e} max={3} />
                    </span>
                    <span className="vic-row-name">{e.name}</span>
                    <span className="vic-row-pts">
                      {e.note && <small className="mr-2 text-amber-300">{e.note}</small>}
                      <span data-final={e.score}>{e.score}</span> <small>{model.unit}</small>
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}

          <div className="vic-actions" data-vi="acts" data-vi-hide="">
            <button type="button" className={`rdb-btn rdb-btn--lg${handleRematch ? '' : ' rdb-btn--solid'}`} onClick={handleReturnToLobby}>
              <Dice />
              <span>Escolher outro jogo</span>
            </button>
            {handleRematchSetup && (
              <button type="button" className="rdb-btn rdb-btn--lg rdb-btn--cream" onClick={handleRematchSetup}>
                <Settings />
                <span>Ajustar regras</span>
              </button>
            )}
            {handleRematch && (
              <button
                type="button"
                className="rdb-btn rdb-btn--lg rdb-btn--solid"
                data-testid="gameover-rematch-btn"
                data-vi="primary"
                onClick={handleRematch}
              >
                <RotateCcw />
                <span>Jogar de novo</span>
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Numeros da partida: faixa recolhivel no rodape */}
      <section
        className={`vic-stats${statsOpen ? ' is-open' : ''}`}
        data-testid="mvp-performance-metrics"
        inert={locked}
        data-vi="stats"
        data-vi-hide=""
      >
        <button
          type="button"
          className="vic-stats-toggle"
          aria-expanded={statsOpen}
          aria-controls="vic-stats-body"
          onClick={toggleStats}
        >
          <ChevronDown className="vic-chev" />
          <span>Números da partida</span>
          <span className="vic-stats-hint" data-vi="stats-hint">
            {statsOpen
              ? model.kicker
              : `${model.totalRounds} ${model.totalRounds === 1 ? 'rodada' : 'rodadas'}${medalsHint}`}
          </span>
        </button>

        <AnimatePresence initial={false}>
          {statsOpen && (
            <motion.div
              id="vic-stats-body"
              key="body"
              className="vic-stats-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="vic-cells">
                {model.stats.map((s) => (
                  <div key={s.key} className={`vic-cell${s.gameExtra ? ' is-extra' : ''}`} data-testid={`vic-stat-${s.key}`}>
                    <span className="vic-cell-label">{s.label}</span>
                    <span className="vic-cell-value">{s.value}</span>
                  </div>
                ))}
                {model.medals.length > 0 && (
                  <div className="vic-cell vic-cell--medals">
                    <span className="vic-cell-label">Medalhas da resenha</span>
                    <ul className="vic-medals">
                      {model.medals.map((m) => (
                        <li key={m.id} className={`vic-medal vic-medal--${m.id}`}>
                          <b>{m.title}</b>
                          <span>
                            {m.name} <i>{m.detail}</i>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="vic-more" data-testid="gameover-extras-dock">
                <button type="button" className="rdb-btn" data-testid="toggle-achievements-btn" onClick={() => openPanel('achievements')}>
                  <Trophy />
                  <span>Conquistas ({partyAchievements.length})</span>
                </button>
                <button type="button" className="rdb-btn" data-testid="toggle-activity-log-btn" onClick={() => openPanel('activity-log')}>
                  <span>Rodada a rodada</span>
                </button>
                <button type="button" className="rdb-btn" data-testid="toggle-hall-of-fame-btn" onClick={() => openPanel('hall-of-fame')}>
                  <span>Hall da Fama</span>
                </button>
                <button type="button" className="rdb-btn" data-testid="toggle-history-btn" onClick={() => openPanel('history')}>
                  <History />
                  <span>Histórico ({room.sessionStats.totalMatches})</span>
                </button>
                {individual && (
                  <button
                    type="button"
                    className="rdb-btn"
                    data-testid="compare-players-btn"
                    onClick={() => {
                      sounds.playTick();
                      setIsCompareModalOpen(true);
                    }}
                  >
                    <Swords />
                    <span>Comparar</span>
                  </button>
                )}
                <button
                  type="button"
                  className="rdb-btn rdb-btn--cream"
                  data-testid="share-match-results-btn"
                  aria-pressed={shareFeedback.status === 'shared'}
                  onClick={handleShareMatchResults}
                >
                  {shareFeedback.status === 'shared' ? <Check /> : <Copy />}
                  <span>{shareFeedback.status === 'shared' ? 'Resumo copiado' : 'Copiar resumo'}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Camadas que so existem na entrada */}
      {intro === 'run' && (
        <div className="vic-overlay" data-vi="overlay" aria-hidden="true">
          <div className="vic-band vic-band--crimson" data-vi="band" />
          <div className="vic-band vic-band--teal" data-vi="band" />
          <div className="vic-band vic-band--navy" data-vi="band" />
          <div className="vic-whistle">
            <div data-vi="word">Fim de jogo</div>
          </div>
          <span className="vic-skip" data-vi="skip-hint">
            Aperte qualquer tecla para pular
          </span>
        </div>
      )}
      {intro !== 'off' && (
        <>
          <div className="vic-flash" data-vi="flash" aria-hidden="true" />
          <div className="vic-impact" data-vi="impact" aria-hidden="true" />
          {model.medals.length > 0 && (
            <div className="vic-toasts" data-vi="toasts" aria-hidden="true">
              {model.medals.map((m) => (
                <div key={m.id} className={`vic-toast vic-toast--${m.id}`} data-vi="toast">
                  <span className="vic-toast-ic">
                    <Trophy />
                  </span>
                  <span>
                    <small>Conquista desbloqueada</small>
                    <b>
                      {m.title}
                      <i>
                        {m.name} · {m.detail}
                      </i>
                    </b>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <Suspense fallback={null}>
        <ComparePlayersModal
          isOpen={isCompareModalOpen}
          onClose={() => setIsCompareModalOpen(false)}
          comparison={playerComparison}
        />
      </Suspense>

      {/* Paineis extras (conquistas, hall da fama, rodada a rodada, historico) */}
      <AnimatePresence>
        {activeGameOverPanel && (
          <div
            data-testid="gameover-extra-modal-backdrop"
            onClick={() => setActiveGameOverPanel(null)}
            className="vic-modal-backdrop"
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="vic-modal"
              role="region"
              aria-label={PANEL_TITLES[activeGameOverPanel]}
            >
              <div className="vic-modal-head">
                <span>{PANEL_TITLES[activeGameOverPanel]}</span>
                <button
                  type="button"
                  className="rdb-btn rdb-btn--crimson"
                  data-testid="gameover-extra-modal-close"
                  aria-label="Fechar"
                  onClick={() => setActiveGameOverPanel(null)}
                >
                  <X />
                  <span>Fechar</span>
                </button>
              </div>
              <div className="vic-modal-body">
                {activeGameOverPanel === 'achievements' && <PartyAchievements achievements={partyAchievements} />}
                {activeGameOverPanel === 'hall-of-fame' && <FixedPlayersHallOfFame currentMatchPlayers={room.players} />}
                {activeGameOverPanel === 'activity-log' && (
                  <ol data-testid="round-activity-log" className="vic-log">
                    {roundActivityLog.map((event, idx) => (
                      <li key={event.id || idx} data-testid={`round-activity-item-${idx}`}>
                        <b>Rodada {event.roundNumber}</b>
                        <span data-testid={`round-activity-headline-${idx}`}>{event.subheadline}</span>
                        <i>
                          {event.cumulativeScoreA} × {event.cumulativeScoreB}
                        </i>
                      </li>
                    ))}
                  </ol>
                )}
                {activeGameOverPanel === 'history' && (
                  <div data-testid="gameover-history-panel">
                    <GlobalStats
                      stats={room.sessionStats}
                      teamAName={room.teams.A.name}
                      teamBName={room.teams.B.name}
                      players={room.players}
                      onResetStats={handleResetSessionStats}
                      defaultExpanded={true}
                    />
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
