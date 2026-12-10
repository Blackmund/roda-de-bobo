import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Eraser, Flag, Lightbulb, LogOut, Send, Star, X } from 'lucide-react';
import type { GameRoom, Player } from '../../../types/game';
import { desembolaBoardFor, desembolaGoals } from '../../../types/desembola';
import type { DesembolaAction, DesembolaPlayerResult, DesembolaPrank, DesembolaReply, DesembolaState, SendDesembolaAction } from '../../../types/desembola';
import { isBotId } from '../../../ai/bots';
import { safeVibrate } from '../../../utils/hapticFeedback';
import { sounds } from '../../../utils/soundEffects';
import { ConfirmDialog } from '../../rdb/ConfirmDialog';
import { PlayerMark } from '../../rdb/PlayerMark';
import { DesembolaBoard } from '../../desembola/DesembolaBoard';
import type { FioTipo } from '../../desembola/DesembolaBoard';
import { FioTempo, ListaPalavras, PalavraEsticada } from '../../desembola/FioPecas';
import { colocacao, DES_PRANKS, fioRestante, isLastRound, metaTexto, pecas, plural, relogio, replyText, roundLabel, useHoraDaTv } from '../../desembola/desembolaUi';
import '../../desembola/desembola.css';

interface DesembolaControllerProps {
  room: GameRoom;
  player: Player;
  send: SendDesembolaAction;
  /** Palavras que este celular já teve confirmadas, inclusive as que chegaram depois de uma recarga. */
  ownWords?: readonly string[];
  /** Este aparelho conduz a partida (modo só celulares: quem criou a sala). */
  canDirect?: boolean;
  /** Sair da sala, no modo só celulares (nos outros a TV cuida disso). */
  onLeave?: () => void;
}

const FALHOU: DesembolaReply = { ok: false, reason: 'unavailable' };
const NENHUMA: readonly string[] = [];
/** Tempo parado até a lâmpada da dica aparecer. */
const PARADO_MS = 8000;

/** As palavras que este celular acertou, guardadas por rodada para sobreviver a uma recarga. */
function useMinhasPalavras(roundId: string, playerId: string) {
  const key = `desembola-palavras:${roundId}:${playerId}`;
  const [words, setWords] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
      return Array.isArray(saved) ? saved.filter((w): w is string => typeof w === 'string') : [];
    } catch { return []; }
  });
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(words)); } catch { /* sem armazenamento: a lista vale só até recarregar */ }
  }, [key, words]);
  const add = useCallback((w: string) => setWords((prev) => (prev.includes(w) ? prev : [w, ...prev])), []);
  return [words, add] as const;
}

export const DesembolaController: React.FC<DesembolaControllerProps> = ({ room, player, send, ownWords = NENHUMA, canDirect = false, onLeave }) => {
  const state = room.desembola;
  const [erro, setErro] = useState(false);
  const tela = useRef<HTMLElement>(null);
  // A barra do controle muda de altura (quebra de linha, modo prancheta): o tabuleiro usa o que sobra.
  useLayoutEffect(() => {
    const medir = () => tela.current?.style.setProperty('--des-topo', `${Math.max(0, Math.round(tela.current.getBoundingClientRect().top))}px`);
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  });
  if (!state) return null;
  const act = (action: DesembolaAction) => {
    setErro(false);
    return send(action).catch(() => FALHOU).then((r) => {
      setErro(!r.ok);
      return r;
    });
  };
  const shared = { room, state, player, act };
  return (
    <main ref={tela} data-testid="controller-desembola" data-phase={state.phase} className="des-cel">
      <header className="des-cel-topo">
        <h1>Desembola</h1>
        <div className="des-cel-identidade">
          <PlayerMark p={player} />
          <span className="des-nome" title={player.name}>{player.name}</span>
        </div>
        <span className="des-cel-rodada">{roundLabel(state)}</span>
        {onLeave && <button type="button" aria-label="Sair da sala" onClick={onLeave}><LogOut aria-hidden="true" /></button>}
      </header>
      {!state.playerIds.includes(player.id) ? (
        <section className="des-cel-aviso" data-testid="des-espera">
          <h2>Você entra na próxima rodada</h2>
          <p>Esta já começou. {room.connectionMode === 'multi' ? 'Espere a rodada acabar.' : 'Acompanhe pela TV.'}</p>
        </section>
      ) : state.phase === 'playing' ? <Puxar key={state.id} {...shared} send={send} ownWords={ownWords} />
        : state.phase === 'judging' ? <Duvidar key={state.id} {...shared} />
        : <Resultado key={state.id} {...shared} />}
      {erro && <p role="alert" className="des-alerta">Não deu certo. Tente de novo.</p>}
      {canDirect && <Anfitriao state={state} act={act} />}
    </main>
  );
};

interface PhaseProps {
  room: GameRoom;
  state: DesembolaState;
  player: Player;
  act: (action: DesembolaAction) => Promise<DesembolaReply>;
}

const nome = (room: GameRoom, id: string) => room.players.find((p) => p.id === id)?.name ?? 'Quem saiu';

const Anfitriao: React.FC<Pick<PhaseProps, 'state' | 'act'>> = ({ state, act }) => {
  const [confirm, setConfirm] = useState<'end-round' | 'finish' | null>(null);
  const last = isLastRound(state);
  return (
    <footer className="des-cel-anfitriao" data-testid="des-anfitriao">
      {state.phase === 'playing' && (
        <button type="button" className="des-cel-btn" onClick={() => setConfirm('end-round')}><Flag aria-hidden="true" /> Encerrar rodada</button>
      )}
      {state.phase === 'judging' && (
        <button type="button" className="des-cel-btn is-forte" onClick={() => act({ type: 'end-judging' })}>Contar os pontos <ArrowRight aria-hidden="true" /></button>
      )}
      {state.phase === 'reveal' && (
        <>
          {!last && <button type="button" className="des-cel-btn" onClick={() => setConfirm('finish')}><Flag aria-hidden="true" /> Encerrar</button>}
          <button type="button" className="des-cel-btn is-forte" onClick={() => act({ type: 'next-round' })}>
            {last ? 'Ver resultado final' : 'Próxima rodada'} <ArrowRight aria-hidden="true" />
          </button>
        </>
      )}
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'finish' ? 'Encerrar a partida?' : 'Encerrar a rodada?'}
        message={confirm === 'finish' ? 'O placar de agora vira o resultado final.' : 'As palavras que já entraram valem.'}
        confirmLabel={confirm === 'finish' ? 'Encerrar partida' : 'Encerrar rodada'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) void act({ type: confirm });
          setConfirm(null);
        }}
      />
    </footer>
  );
};

// ---------------- Rodada: arrastar ou tocar ----------------
const Puxar: React.FC<PhaseProps & { send: SendDesembolaAction; ownWords: readonly string[] }> = ({ room, state, player, act, send, ownWords }) => {
  const now = useHoraDaTv(state, 200);
  const [localWords, addWord] = useMinhasPalavras(state.id, player.id);
  const words = [...localWords, ...ownWords.filter((w) => !localWords.includes(w))];
  const [path, setPath] = useState<number[]>([]);
  const [tapping, setTapping] = useState(false);
  const [clearKey, setClearKey] = useState(0);
  const [answer, setAnswer] = useState<{ path: number[]; letras: string[]; tipo: FioTipo; texto: string } | null>(null);
  const [showWords, setShowWords] = useState(false);
  const [prank, setPrank] = useState<DesembolaPrank | null>(null);
  const [hint, setHint] = useState<{ path: number[] } | 'pedindo' | 'acabou' | null>(null);
  const [slow, setSlow] = useState(false);
  const attempt = useRef(0);
  const traceRevision = useRef<number | undefined>(undefined);
  const lastMove = useRef(Date.now());

  const mine = state.participants[player.id];
  const survival = mine?.survival;
  // A grade da Sobrevivência pode mudar no meio do traço: o dedo termina na grade em que começou, dentro da tolerância do motor.
  const before = survival?.previous;
  const board = path.length && before && before.revision === traceRevision.current && now <= before.until ? before.board : desembolaBoardFor(state, player.id);
  const size = Math.round(Math.sqrt(board.length));
  const waiting = now < state.startsAt;
  const ends = survival ? survival.expiresAt : state.endsAt;
  const over = !waiting && (survival?.survivedMs !== undefined || now >= ends);
  const effects = state.effects.filter((e) => e.targetId === player.id && e.endsAt > now);
  const has = (kind: DesembolaPrank) => effects.some((e) => e.kind === kind);
  const ice = effects.find((e) => e.kind === 'gelo');
  const fxKey = effects.map((e) => `${e.kind}${e.endsAt}`).join();
  const fxCount = useRef(0);

  useEffect(() => {
    if (effects.length > fxCount.current) {
      safeVibrate([80, 40, 80]);
      sounds.playAlarm();
    }
    fxCount.current = effects.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fxKey]);
  useEffect(() => {
    setSlow(false);
    if (answer?.tipo !== 'puxando') return;
    const t = window.setTimeout(() => setSlow(true), 3000);
    return () => window.clearTimeout(t);
  }, [answer]);
  useEffect(() => {
    if (!answer || answer.tipo === 'puxando') return;
    const t = window.setTimeout(() => setAnswer(null), 1500);
    return () => window.clearTimeout(t);
  }, [answer]);

  const submit = async (sent: number[]) => {
    const n = ++attempt.current;
    const letras = sent.map((i) => board[i] ?? '');
    setPath([]);
    setTapping(false);
    setAnswer({ path: sent, letras, tipo: 'puxando', texto: 'Conferindo…' });
    const reply = await send({ type: 'word', path: sent, boardRevision: traceRevision.current }).catch(() => FALHOU);
    if (reply.ok) addWord(reply.word ?? letras.join(''));
    // Outra palavra já está sendo puxada: esta entra na lista sem apagar o traço atual.
    if (n !== attempt.current) return;
    const tipo: FioTipo = reply.ok ? 'certa' : reply.reason === 'duplicate' ? 'repetida' : 'errada';
    setAnswer({ path: sent, letras, tipo, texto: replyText(reply, state.config.minLength) });
    if (tipo === 'certa') {
      if (letras.join('').length >= 6) sounds.playSuccess();
      else sounds.playPowerup();
      safeVibrate(30);
    } else {
      sounds.playFlip();
      safeVibrate([25, 40, 25]);
    }
  };

  const askHint = async () => {
    setHint('pedindo');
    const reply = await send({ type: 'hint' }).catch(() => FALHOU);
    lastMove.current = Date.now();
    setHint(reply.ok ? (reply.path ? { path: reply.path } : 'acabou') : null);
  };
  const hintPath = hint && typeof hint === 'object' ? hint.path : undefined;
  const canHint = !survival && !waiting && !over && !ice && !path.length && hint === null && Date.now() - lastMove.current > PARADO_MS;

  const strip = path.length
    ? { letras: path.map((i) => board[i] ?? ''), tipo: 'puxando' as const, texto: '' }
    : answer
    ? { letras: answer.letras, tipo: answer.tipo, texto: slow ? 'Sem resposta. Enviando de novo' : answer.texto }
    : {
        letras: [],
        tipo: 'puxando' as const,
        texto: waiting ? 'As letras estão emboladas' : over ? '' : hintPath ? 'Siga o fio da dica' : hint === 'acabou' ? 'Não há mais dicas aqui' : words.length ? 'Puxe outra palavra' : 'Arraste ou toque nas vizinhas'
      };
  const rivals = state.playerIds.filter((id) => id !== player.id);
  const count = Math.max(mine?.count ?? 0, words.length);
  const countdown = Math.ceil((state.startsAt - now) / 1000);

  return (
    <>
      <div className="des-cel-info">
        <FioTempo leftMs={waiting ? ends - state.startsAt : ends - now} totalMs={state.endsAt - state.startsAt} cheio={survival && fioRestante(now, ends, state.startsAt)} hot={!waiting && ends - now <= 10000} />
        <button type="button" className="des-cel-cont" aria-expanded={showWords} data-testid="des-minhas" onClick={() => setShowWords((s) => !s)}>
          <strong>{count}</strong> {count === 1 ? 'palavra' : 'palavras'}
        </button>
      </div>
      <PalavraEsticada {...strip} />
      <span className="des-sr" role="status">{answer && answer.tipo !== 'puxando' ? `${answer.letras.join('')}: ${answer.texto}` : ''}</span>

      <div className="des-cel-palco">
        <DesembolaBoard
          board={board}
          size={size}
          interactive
          tangled={waiting}
          disabled={over || !!ice}
          flipped={has('giro')}
          clearKey={clearKey}
          fio={answer ? { path: answer.path, tipo: answer.tipo } : hintPath && { path: hintPath, tipo: 'puxando', animado: true }}
          onTrace={(p, tap) => {
            setPath(p);
            setTapping(tap && p.length > 0);
            if (!p.length) return;
            attempt.current++;
            if (p.length === 1 || traceRevision.current === undefined) traceRevision.current = survival?.revision;
            lastMove.current = Date.now();
            setHint(null);
            setAnswer(null);
          }}
          onWord={submit}
        >
          {waiting && <div className="des-contagem" role="status"><strong key={countdown}>{countdown}</strong></div>}
          {has('neblina') && <div className="des-fx des-fx--neblina" aria-hidden="true"><i /><i /><i /></div>}
          {has('tinta') && <div className="des-fx des-fx--tinta" aria-hidden="true"><i /><i /><i /><i /></div>}
          {ice && <div className="des-fx des-fx--gelo" aria-hidden="true"><strong>{Math.ceil((ice.endsAt - now) / 1000)}</strong></div>}
          {over && (
            <div className="des-fim" role="status">
              <strong>{survival ? 'O fio arrebentou' : 'Tempo!'}</strong>
              <span>{survival ? `Você aguentou ${relogio(survival.survivedMs ?? survival.expiresAt - state.startsAt)}` : 'Suas palavras estão guardadas'}</span>
            </div>
          )}
        </DesembolaBoard>
      </div>

      {effects.length > 0 ? (
        <p className="des-cel-golpe" role="alert">
          {effects.map((e) => {
            const { Icon, hit } = DES_PRANKS[e.kind];
            return <span key={e.kind}><Icon aria-hidden="true" /> {hit}</span>;
          })}
        </p>
      ) : null}
      {!ice && !over && (
        <div className="des-cel-acoes">
          {canHint || hint === 'pedindo' ? (
            <button type="button" className="des-cel-btn is-dica" data-testid="des-dica" disabled={hint === 'pedindo'} onClick={askHint}><Lightbulb aria-hidden="true" /> Dica</button>
          ) : <button type="button" className="des-cel-btn" data-testid="des-limpar" disabled={!tapping} onClick={() => setClearKey((k) => k + 1)}><Eraser aria-hidden="true" /> Limpar</button>}
          <button
            type="button"
            className="des-cel-btn is-forte"
            data-testid="des-enviar"
            disabled={!tapping}
            onClick={() => {
              const word = path;
              setClearKey((k) => k + 1);
              void submit(word);
            }}
          >
            <Send aria-hidden="true" /> Enviar
          </button>
        </div>
      )}

      {state.config.pranks && !over && !waiting && rivals.length > 0 && (
        <section className={'des-cel-pegas' + (prank ? ' is-alvo' : '')} aria-label="Pegadinhas">
          <p>{prank ? `${DES_PRANKS[prank].label} em quem?` : plural(mine?.pranksLeft ?? 0, 'pega\u00addinha', 'pega\u00addinhas')}</p>
          <div>
            {prank ? (
              <>
                {rivals.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="des-cel-btn"
                    data-testid={`des-prank-alvo-${id}`}
                    onClick={() => {
                      sounds.playPowerup();
                      void act({ type: 'prank', targetId: id, kind: prank });
                      setPrank(null);
                    }}
                  >
                    <PlayerMark p={room.players.find((p) => p.id === id)} /> <span className="des-nome">{nome(room, id)}</span>
                  </button>
                ))}
                <button type="button" className="des-cel-btn" onClick={() => setPrank(null)}><X aria-hidden="true" /> Cancelar</button>
              </>
            ) : (mine?.prankKinds ?? []).map((kind) => {
              const { Icon, label } = DES_PRANKS[kind];
              return (
                <button key={kind} type="button" className="des-cel-btn is-pega" data-testid={`des-prank-${kind}`} onClick={() => setPrank(kind)}>
                  <Icon aria-hidden="true" /> {label}
                </button>
              );
            })}
          </div>
        </section>
      )}
      {showWords && (
        <>
          <ListaPalavras palavras={words.map((word) => ({ word }))} />
          <Metas goals={desembolaGoals(words.map((w) => w.length), state.config.minLength)} />
        </>
      )}
    </>
  );
};

const Metas: React.FC<{ goals: DesembolaPlayerResult['goals'] }> = ({ goals }) => (
  <>
    <h3>Metas da rodada</h3>
    <ul className="des-metas" data-testid="des-metas">
      {goals.map((g) => {
        const done = g.current >= g.target;
        return (
          <li key={g.kind} className={done ? 'is-feita' : ''}>
            {metaTexto(g)}
            <strong>{done && <Check aria-label="Cumprida" strokeWidth={4} />}{Math.min(g.current, g.target)}/{g.target}</strong>
          </li>
        );
      })}
    </ul>
  </>
);

// ---------------- Desafio de palavras ----------------
const Duvidar: React.FC<PhaseProps> = ({ room, state, player, act }) => {
  const [pick, setPick] = useState<{ targetId: string; word: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useHoraDaTv(state, 500);
  const run = (a: DesembolaAction) => {
    setBusy(true);
    sounds.playPowerup();
    void act(a).finally(() => {
      setBusy(false);
      setPick(null);
    });
  };
  const judge = state.challenges.find((c) => !c.verdict && c.challengerId === player.id);
  const explain = state.challenges.find((c) => !c.verdict && c.targetId === player.id);
  if (judge) {
    return (
      <section className="des-cel-aviso" data-testid="des-juiz">
        <h2>A explicação convenceu?</h2>
        <PalavraEsticada letras={pecas(judge.word)} tipo="puxando" />
        {judge.definition && (
          <p className="des-definicao" data-testid="des-definicao">{judge.definition.text} <a href={judge.definition.url} target="_blank" rel="noreferrer">Wikcionário, CC BY-SA</a></p>
        )}
        <p>{isBotId(judge.targetId) ? 'A IA não explica. Você decide se a palavra vale.' : `Ouça ${nome(room, judge.targetId)} e decida.`}</p>
        <div className="des-cel-acoes">
          <button type="button" className="des-cel-btn is-nao" disabled={busy} onClick={() => run({ type: 'verdict', challengeId: judge.id, verdict: 'rejeitada' })}><X aria-hidden="true" /> Rejeitar</button>
          <button type="button" className="des-cel-btn is-forte" disabled={busy} onClick={() => run({ type: 'verdict', challengeId: judge.id, verdict: 'aceita' })}><Check aria-hidden="true" /> Aceitar</button>
        </div>
      </section>
    );
  }
  if (explain) {
    return (
      <section className="des-cel-aviso" role="alert" data-testid="des-explique">
        <h2>Explique em voz alta</h2>
        <PalavraEsticada letras={pecas(explain.word)} tipo="puxando" />
        <p>{nome(room, explain.challengerId)} duvidou da sua palavra.</p>
      </section>
    );
  }
  const taken = new Set(state.challenges.map((c) => c.word));
  const options = state.playerIds
    .filter((id) => id !== player.id)
    .map((id) => ({ id, words: (state.challengeCandidates ?? []).filter((c) => c.playerId === id && !taken.has(c.word)).sort((a, b) => b.word.length - a.word.length) }))
    .filter((o) => o.words.length);
  const left = state.participants[player.id]?.challengesLeft ?? 0;
  if (!left || !options.length) {
    return (
      <section className="des-cel-aviso">
        <h2>{left ? 'Nenhuma palavra para duvidar' : 'Suas dúvidas acabaram'}</h2>
        <p>Espere a contagem dos pontos.</p>
      </section>
    );
  }
  return (
    <section className="des-cel-duvida" data-testid="des-duvidar">
      <h2>Duvida de alguma palavra?</h2>
      <p>São palavras raras que só uma pessoa achou. {left === 1 ? 'Resta 1 dúvida' : `Restam ${left} dúvidas`} e {relogio(state.endsAt - now)}.</p>
      {options.map((o) => (
        <div key={o.id} role="group" aria-label={`Palavras de ${nome(room, o.id)}`}>
          <h3><PlayerMark p={room.players.find((p) => p.id === o.id)} /> {nome(room, o.id)}</h3>
          <div className="des-cel-fichas">
            {o.words.map((w) => {
              const on = pick?.word === w.word && pick.targetId === o.id;
              return (
                <button
                  key={w.word}
                  type="button"
                  className="des-cel-btn"
                  aria-pressed={on}
                  onClick={() => {
                    sounds.playTick();
                    setPick(on ? null : { targetId: o.id, word: w.word });
                  }}
                >
                  {on && <Check aria-hidden="true" />}{w.word}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <button type="button" className="des-cel-btn is-forte is-preso" data-testid="des-contestar" disabled={!pick || busy} onClick={() => pick && run({ type: 'challenge', ...pick })}>
        {pick ? `Duvidar de ${pick.word}` : 'Escolha uma palavra'}
      </button>
    </section>
  );
};

// ---------------- Resultado ----------------
const Estrelas: React.FC<{ n: number }> = ({ n }) => (
  <span className="des-estrelas" role="img" aria-label={plural(n, 'estrela', 'estrelas')}><Star aria-hidden="true" /> {n}</span>
);

const Resultado: React.FC<PhaseProps> = ({ room, state, player }) => {
  const survival = state.config.mode === 'sobrevivencia';
  const single = state.config.rounds === 1;
  const ranking = colocacao(state.results ?? [], state.config.mode);
  const mine = ranking.find((r) => r.playerId === player.id);
  return (
    <section className="des-cel-resultado" data-testid="des-resultado">
      <h2>{!mine ? 'Rodada encerrada' : survival ? `Você aguentou ${relogio(mine.value)}` : `Você fez ${plural(mine.value, 'ponto', 'pontos')}`}</h2>
      {room.connectionMode === 'multi' ? (
        <ol className="des-cel-rank">
          {ranking.map((r) => (
            <li key={r.playerId} className={r.playerId === player.id ? 'is-eu' : ''}>
              <span>{r.place}º</span>
              <PlayerMark p={room.players.find((p) => p.id === r.playerId)} />
              <span className="des-nome">{nome(room, r.playerId)}</span>
              {!single && <Estrelas n={state.totals[r.playerId]?.stars ?? 0} />}
              <strong>{survival ? relogio(r.value) : r.value}</strong>
            </li>
          ))}
        </ol>
      ) : <p>Olhe para a TV: a colocação sai lá.</p>}
      <h3>Suas palavras</h3>
      <ListaPalavras
        palavras={[...(mine?.words ?? [])]
          .sort((a, b) => b.points - a.points || b.word.length - a.word.length)
          .map((w) => ({
            word: w.word,
            points: survival ? undefined : w.points,
            unique: !survival && w.unique && state.playerIds.length > 1,
            rejeitada: w.rejected
          }))}
        vazio="Você não achou palavras nesta rodada"
      />
      {mine && <Metas goals={mine.goals} />}
    </section>
  );
};
