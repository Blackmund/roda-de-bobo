import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Clock, FastForward, Flag, Scale, SlidersHorizontal, Star, X } from 'lucide-react';
import type { GameRoom } from '../../types/game';
import type { DesembolaAction, DesembolaState, SendDesembolaAction } from '../../types/desembola';
import { isBotId } from '../../ai/bots';
import { readDesembolaPrivate } from '../../utils/desembolaSession';
import { sounds } from '../../utils/soundEffects';
import { useNow } from '../adedanha/useAdedanhaDriver';
import { ConfirmDialog } from '../rdb/ConfirmDialog';
import { PlayerMark } from '../rdb/PlayerMark';
import { DesembolaBoard } from '../desembola/DesembolaBoard';
import { DesembolaSetup } from '../desembola/DesembolaSetup';
import { FioTempo, PalavraEsticada } from '../desembola/FioPecas';
import { colocacao, contagem, DES_PRANKS, fioRestante, isLastRound, metaTexto, minLabel, pecas, plural, relogio, roundLabel } from '../desembola/desembolaUi';
import '../desembola/desembola.css';

interface ScreenDesembolaProps {
  room: GameRoom;
  send: SendDesembolaAction;
}

/** Duração de cada palavra na contagem: 1,7 s, encurtando para a contagem inteira caber em uns 45 s. */
const passoMs = (total: number) => Math.max(380, Math.min(1700, 45000 / Math.max(1, total)));
const reveladoKey = (id: string) => `desembola-revelado:${id}`;
const jaRevelado = (id: string) => {
  try { return sessionStorage.getItem(reveladoKey(id)) === '1'; } catch { return false; }
};

export const ScreenDesembola: React.FC<ScreenDesembolaProps> = ({ room, send }) => {
  const state = room.desembola;
  const [confirm, setConfirm] = useState<'end-round' | 'finish' | null>(null);
  const [erro, setErro] = useState(false);
  // O celular em "Ver Tela da TV" não tem a rodada guardada: ele só acompanha.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const conduz = useMemo(() => !!readDesembolaPrivate(room), [room.roomId, state?.id]);
  if (!state) return null;

  const act = (action: DesembolaAction) => {
    sounds.playPowerup();
    setErro(false);
    send(action).then((r) => setErro(!r.ok), () => setErro(true));
  };
  const shared = { room, state, act, ask: setConfirm };
  return (
    <div data-testid="screen-desembola" data-phase={state.phase} className={'rdb-pro des-tv' + (conduz ? '' : ' is-espelho')}>
      {!conduz && <p className="des-alerta" data-testid="des-espelho">Esta tela só acompanha. Quem conduz é o aparelho que abriu a sala.</p>}
      {state.phase === 'playing' ? <Rodada key={state.id} {...shared} />
        : state.phase === 'judging' ? <Julgamento key={state.id} {...shared} />
        : <Revelacao key={state.id} {...shared} />}
      {erro && <p role="alert" className="des-alerta">O comando não chegou. Tente de novo.</p>}
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'finish' ? 'Encerrar a partida?' : 'Encerrar a rodada?'}
        message={confirm === 'finish' ? 'O placar de agora vira o resultado final.' : 'As palavras que já entraram valem.'}
        confirmLabel={confirm === 'finish' ? 'Encerrar partida' : 'Encerrar rodada'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) act({ type: confirm });
          setConfirm(null);
        }}
        testId="des-confirm"
      />
    </div>
  );
};

interface PhaseProps {
  room: GameRoom;
  state: DesembolaState;
  act: (action: DesembolaAction) => void;
  ask: (what: 'end-round' | 'finish') => void;
}

const nome = (room: GameRoom, id: string) => room.players.find((p) => p.id === id)?.name ?? 'Quem saiu';

const juntar = (nomes: string[]) => nomes.join(', ').replace(/, ([^,]*)$/, ' e $1');

const Barra: React.FC<{ state: DesembolaState; children?: React.ReactNode }> = ({ state, children }) => (
  <header className="rdb-lim-bar">
    <span className="rdb-lim-title">
      Desembola
      <span className="rdb-lim-round">{roundLabel(state)}</span>
    </span>
    <div className="rdb-lim-tools">{children}</div>
  </header>
);

// ---------------- Preparação e rodada ----------------
const Rodada: React.FC<PhaseProps> = ({ room, state, ask }) => {
  const now = useNow(true, 200);
  const waiting = now < state.startsAt;
  const left = state.endsAt - now;
  const survival = state.config.mode === 'sobrevivencia';
  const seconds = Math.ceil(left / 1000);
  const countdown = Math.ceil((state.startsAt - now) / 1000);

  const wasWaiting = useRef(waiting);
  useEffect(() => {
    if (wasWaiting.current && !waiting) sounds.playSpinStop();
    wasWaiting.current = waiting;
  }, [waiting]);
  useEffect(() => {
    if (waiting && countdown <= 3) sounds.playTick();
  }, [waiting, countdown]);
  useEffect(() => {
    if (survival || waiting) return;
    if (seconds > 0 && seconds <= 10) sounds.playTick(seconds);
    if (seconds === 0) sounds.playTimeUp();
  }, [survival, waiting, seconds]);

  const total = state.playerIds.reduce((n, id) => n + (state.participants[id]?.count ?? 0), 0);
  const contador = waiting && (
    <div className="des-contagem" role="status" data-testid="des-countdown">
      <strong key={countdown}>{countdown > 3 ? 'Prepare-se' : countdown}</strong>
      <span>Pegue o celular</span>
    </div>
  );
  return (
    <>
      <Barra state={state}>
        <button type="button" className="rdb-btn rdb-btn--cream" data-testid="des-end-round" onClick={() => ask('end-round')}>
          <Flag /> Encerrar rodada
        </button>
      </Barra>
      {survival ? (
        <div className="des-sobre" style={{ ['--q' as string]: state.playerIds.length }}>
          {state.playerIds.map((id) => <Sobrevivente key={id} room={room} state={state} id={id} now={now} waiting={waiting} />)}
          {contador}
        </div>
      ) : (
        <div className="des-jogo">
          <div className="des-palco">
            <DesembolaBoard board={state.board} size={state.size} tangled={waiting}>{contador}</DesembolaBoard>
          </div>
          <aside className="des-lado">
            <FioTempo leftMs={waiting ? state.endsAt - state.startsAt : left} totalMs={state.endsAt - state.startsAt} hot={!waiting && seconds <= 10} />
            <ul className="des-jogadores" aria-label="Palavras de cada jogador" style={{ ['--q' as string]: state.playerIds.length }}>
              {state.playerIds.map((id) => {
                const fx = state.effects.filter((e) => e.targetId === id && e.endsAt > now);
                const n = state.participants[id]?.count ?? 0;
                return (
                  <li key={id}>
                    <PlayerMark p={room.players.find((p) => p.id === id)} />
                    <span className="des-nome">{nome(room, id)}</span>
                    {fx.map((e) => {
                      const { Icon, label } = DES_PRANKS[e.kind];
                      return <span key={e.kind} className="des-efeito"><Icon aria-hidden="true" /> {label}</span>;
                    })}
                    <strong key={n} className="des-num" aria-label={plural(n, 'palavra', 'palavras')}>{n}</strong>
                  </li>
                );
              })}
            </ul>
            <p className="des-regras">
              <span>{plural(total, 'palavra achada', 'palavras achadas')}</span>
              <span>{minLabel(state.config)}</span>
              <span>{state.config.scoring === 'classica' ? 'Repetida não vale' : state.config.mode === 'festa' ? 'Só você achou: vale o dobro' : 'Cada letra a mais: +1'}</span>
            </p>
          </aside>
        </div>
      )}
    </>
  );
};

const Sobrevivente: React.FC<{ room: GameRoom; state: DesembolaState; id: string; now: number; waiting: boolean }> = ({ room, state, id, now, waiting }) => {
  const me = state.participants[id];
  const life = me?.survival;
  if (!me || !life) return null;
  const left = waiting ? life.expiresAt - state.startsAt : life.expiresAt - now;
  const out = life.survivedMs !== undefined || left <= 0;
  return (
    <article className={'des-vida' + (out ? ' is-fora' : '')} data-testid={`des-vida-${id}`}>
      <header>
        <PlayerMark p={room.players.find((p) => p.id === id)} />
        <span className="des-nome">{nome(room, id)}</span>
        <strong className="des-num" aria-label={plural(me.count, 'palavra', 'palavras')}>{me.count}</strong>
      </header>
      <div className="des-mini" aria-hidden="true">{life.board.map((c, i) => <i key={i} className={c ? 'is-on' : ''} />)}</div>
      {out ? (
        <p className="des-fora"><X aria-hidden="true" strokeWidth={4} /> Arrebentou em {relogio(life.survivedMs ?? life.expiresAt - state.startsAt)}</p>
      ) : (
        <FioTempo leftMs={left} totalMs={left} cheio={fioRestante(now, life.expiresAt, state.startsAt)} hot={left <= 10000} />
      )}
    </article>
  );
};

// ---------------- Desafio de palavras ----------------
const Julgamento: React.FC<PhaseProps> = ({ room, state, act }) => {
  const now = useNow(true, 500);
  const pending = state.challenges.find((c) => !c.verdict);
  const candidates = state.challengeCandidates ?? [];
  const owners = state.playerIds.filter((id) => candidates.some((c) => c.playerId === id));
  const done = state.challenges.filter((c) => c.verdict);
  const verdicts = useRef(done.length);
  useEffect(() => {
    if (done.length > verdicts.current) sounds.playSuccess();
    verdicts.current = done.length;
  }, [done.length]);
  return (
    <>
      <Barra state={state}>
        {state.endsAt > now && <span className="rdb-lim-timer"><Clock size={16} /> {relogio(state.endsAt - now)}</span>}
      </Barra>
      <div className="des-julga">
        <section className="des-julga-caso" aria-live="polite">
          {pending ? (
            <>
              <span className="des-etiqueta"><Scale aria-hidden="true" /> Palavra em dúvida</span>
              <PalavraEsticada letras={pecas(pending.word)} tipo="puxando" grande />
              <h2>{isBotId(pending.targetId) ? `A palavra da ${nome(room, pending.targetId)} vale?` : `${nome(room, pending.targetId)}, explique essa palavra`}</h2>
              <p>{nome(room, pending.challengerId)} duvidou e decide no celular se aceita.</p>
              {pending.definition && <p className="des-definicao" data-testid="des-definicao">{pending.definition.text} <a href={pending.definition.url} target="_blank" rel="noreferrer">Wikcionário, CC BY-SA</a></p>}
            </>
          ) : (
            <>
              <span className="des-etiqueta"><Scale aria-hidden="true" /> Desafio de palavras</span>
              <h2>{done.length ? 'Mais alguma dúvida?' : 'Duvida de alguma palavra?'}</h2>
              <p>Escolha no celular uma palavra rara que só outra pessoa achou. Se a explicação não convencer, ela perde o bônus.</p>
            </>
          )}
          {done.length > 0 && (
            <ul className="des-vereditos">
              {done.map((c) => (
                <li key={c.id} className={c.verdict === 'aceita' ? 'is-ok' : 'is-bad'}>
                  {c.verdict === 'aceita' ? <Check aria-hidden="true" strokeWidth={4} /> : <X aria-hidden="true" strokeWidth={4} />}
                  <b>{c.word}</b> {c.verdict === 'aceita' ? 'Aceita' : 'Rejeitada'}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="des-julga-lista" aria-label="Palavras raras que só uma pessoa achou">
          {owners.map((id) => {
            const only = candidates.filter((c) => c.playerId === id).sort((a, b) => b.word.length - a.word.length);
            const max = owners.length > 4 ? 5 : 10;
            return (
              <div key={id}>
                <h3><PlayerMark p={room.players.find((p) => p.id === id)} /> <span className="des-nome">{nome(room, id)}</span></h3>
                <p>
                  {only.slice(0, max).map((w) => <b key={w.word} className={state.challenges.some((c) => c.word === w.word) ? 'is-alvo' : ''}>{w.word}</b>)}
                  {only.length > max && <span>e mais {only.length - max}</span>}
                </p>
              </div>
            );
          })}
        </section>
      </div>
      <footer className="des-pe">
        <span />
        <button type="button" className="rdb-btn rdb-setup-start" data-testid="des-end-judging" onClick={() => act({ type: 'end-judging' })}>
          Contar os pontos <ArrowRight />
        </button>
      </footer>
    </>
  );
};

// ---------------- Revelação e placar ----------------
const Revelacao: React.FC<PhaseProps> = ({ room, state, act, ask }) => {
  const survival = state.config.mode === 'sobrevivencia';
  // A sala chega inteira a cada sincronização: a contagem só refaz a lista quando o conteúdo muda.
  const resultsKey = JSON.stringify(state.results ?? []);
  const results = useMemo<NonNullable<DesembolaState['results']>>(() => JSON.parse(resultsKey), [resultsKey]);
  const words = useMemo(() => (survival ? [] : contagem(results)), [results, survival]);
  const [at, setAt] = useState(() => (jaRevelado(state.id) ? Number.MAX_SAFE_INTEGER : 0));
  const [fast, setFast] = useState(false);
  const counting = at < words.length;
  const word = counting ? words[at] : undefined;

  useEffect(() => {
    if (!counting) return;
    if (words[at].by.length === 1) sounds.playPowerup();
    else sounds.playFlip();
    // A vinheta cobre a tela no começo: a primeira palavra espera ela sair.
    const t = window.setTimeout(() => setAt((n) => n + 1), passoMs(words.length) / (fast ? 2 : 1) + (at === 0 ? 1200 : 0));
    return () => window.clearTimeout(t);
  }, [at, counting, fast, words]);
  useEffect(() => {
    if (counting) return;
    if (!jaRevelado(state.id)) sounds.playAchievement();
    try { sessionStorage.setItem(reveladoKey(state.id), '1'); } catch { /* sem armazenamento: conta de novo se recarregar */ }
  }, [counting, state.id]);

  const ranking = colocacao(results, state.config.mode);
  const partial = (id: string) => words.slice(0, at + 1).reduce((n, w) => n + (w.by.find((b) => b.playerId === id)?.points ?? 0), 0);
  // Durante a contagem as linhas ficam na ordem da sala; a colocação só aparece no fim.
  const rows = counting ? results.map((r) => ({ ...r, value: partial(r.playerId), place: 0 })) : ranking;
  const max = Math.max(1, ...ranking.map((r) => r.value));
  const winners = ranking.filter((r) => r.place === 1 && r.value > 0);
  const longest = words.reduce<(typeof words)[number] | undefined>((a, w) => (!a || w.word.length > a.word.length ? w : a), undefined);
  const last = isLastRound(state);
  const shown = word ?? longest;
  const [adjusting, setAdjusting] = useState(false);
  const goal = ranking.flatMap((r) => r.goals.filter((g) => g.current >= g.target).map((g) => ({ playerId: r.playerId, texto: metaTexto(g) })))[0];

  return (
    <>
      <Barra state={state}>
        {counting && (
          <>
            <span className="des-progresso" role="status">{word?.by.length === 1 ? 'Palavras únicas' : 'Palavras em comum'} · {at + 1} de {words.length}</span>
            <button type="button" className="rdb-btn" aria-pressed={fast} aria-label="Contar duas vezes mais rápido" onClick={() => setFast((f) => !f)}>2×</button>
            <button type="button" className="rdb-btn rdb-btn--cream" data-testid="des-skip" onClick={() => setAt(words.length)}><FastForward /> Pular contagem</button>
          </>
        )}
      </Barra>
      <div className={'des-jogo des-revela' + (survival ? ' is-sobre' : '')}>
        {!survival && (
          <div className="des-palco">
            <DesembolaBoard board={state.board} size={state.size} fio={shown && { path: shown.path, tipo: 'certa', animado: counting }} />
          </div>
        )}
        <aside className="des-lado">
          <div className="des-destaque" data-testid="des-destaque">
            {word ? (
              <>
                <PalavraEsticada key={word.word} letras={pecas(word.word)} tipo="certa" grande />
                <p>
                  {word.by.length === 1 ? `Só ${nome(room, word.by[0].playerId)} achou` : `${word.by.length} pessoas acharam`}
                  <b>{word.by[0].points ? `+${word.by[0].points}` : 'Não vale'}</b>
                </p>
              </>
            ) : (
              <>
                <h2>
                  {winners.length === 0 ? 'Ninguém pontuou'
                    : winners.length > 3 ? `Empate de ${winners.length} pessoas`
                    : winners.length > 1 ? `Empate: ${juntar(winners.map((w) => nome(room, w.playerId)))}`
                    : `${nome(room, winners[0].playerId)} venceu a rodada`}
                </h2>
                {goal && <p data-testid="des-meta">{nome(room, goal.playerId)} cumpriu a meta de {goal.texto}</p>}
                {longest && <p>Maior palavra: <b>{longest.word}</b> {longest.by.map((b) => nome(room, b.playerId)).join(', ')}</p>}
              </>
            )}
          </div>
          <ol className={'des-placar' + (counting ? '' : ' is-final')} data-testid="des-placar" style={{ ['--q' as string]: rows.length }}>
            {rows.map((r) => {
              const scored = word?.by.some((b) => b.playerId === r.playerId);
              return (
                <li key={r.playerId} className={scored ? 'is-agora' : r.place === 1 && r.value > 0 ? 'is-vence' : ''}>
                  <span className="des-lugar">{r.place ? `${r.place}º` : ''}</span>
                  <PlayerMark p={room.players.find((p) => p.id === r.playerId)} />
                  <span className="des-nome">{nome(room, r.playerId)}</span>
                  {!counting && state.config.rounds !== 1 && (
                    <span className="des-estrelas" role="img" aria-label={plural(state.totals[r.playerId]?.stars ?? 0, 'estrela', 'estrelas')}><Star aria-hidden="true" /> {state.totals[r.playerId]?.stars ?? 0}</span>
                  )}
                  <strong className="des-num">{survival ? relogio(r.value) : r.value}</strong>
                  <span className="des-corda" aria-hidden="true"><i style={{ transform: `scaleX(${r.value / max})` }} /></span>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
      <footer className="des-pe">
        {!last ? (
          <div className="des-pe-lado">
            <button type="button" className="rdb-btn rdb-btn--cream" data-testid="des-finish" onClick={() => ask('finish')}><Flag /> Encerrar partida</button>
            <button type="button" className="rdb-btn" data-testid="des-ajustar" onClick={() => setAdjusting(true)}><SlidersHorizontal /> Ajustar regras</button>
          </div>
        ) : <span />}
        <button type="button" className="rdb-btn rdb-setup-start" data-testid="des-next-round" disabled={counting} onClick={() => act({ type: 'next-round' })}>
          {last ? 'Ver resultado final' : 'Próxima rodada'} <ArrowRight />
        </button>
      </footer>
      {adjusting && (
        <div role="dialog" aria-modal="true" aria-label="Regras da próxima rodada" className="des-ajuste" data-testid="des-ajuste" onKeyDown={(e) => e.key === 'Escape' && setAdjusting(false)}>
          <div className="rdb-setup is-dense">
            <h2>Regras da próxima rodada</h2>
            <div className="rdb-setup-rows rdb-setup-rows--dense">
              <DesembolaSetup betweenRounds config={state.nextConfig ?? state.config} onChange={(config) => act({ type: 'configure-next', config })} />
            </div>
            <button type="button" autoFocus className="rdb-btn rdb-setup-start" onClick={() => setAdjusting(false)}>Pronto</button>
          </div>
        </div>
      )}
    </>
  );
};
