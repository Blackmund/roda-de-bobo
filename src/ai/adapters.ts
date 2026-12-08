/**
 * O que a IA faz em cada jogo. Cada adaptador olha a sala e, se for a vez de um jogador IA agir, devolve uma jogada:
 * uma chave unica (para nao repetir), quanto tempo "pensar", um passo opcional de conhecimento (Gemini) e a
 * atualizacao da sala (a mesma que o celular do jogador faria). O nivel controla acerto, precisao e risco.
 */
import type { GameRoom, Player, TeamId } from '../types/game';
import { botParamsOf, botSkillOf, between, chance, gauss, pickByReading, pickOne, pickRanked, isBot } from './bots';
import { rememberTry, triedBy, untried } from './botMemory';
import { botThink } from './botThink';
import { adedanhaFitsCategory, adedanhaLocal, notaClueLocal, notaFromClue, proibidoCluesLocal, repetenteLocal, respostasCandidates, respostasPlausibleWrong, repetenteWord, siblingWord, tabooClueAllowed, tabooGuessesFor, temPlausibleWrong } from './knowledge';
import { resolveCurrentTurnSpotlight, getActiveTeamIds, getNextTeamId } from '../utils/teamUtils';
import { applyTemGuess, findTemMatch } from '../utils/temGuess';
import { submitRepetenteAnswer, repetenteWriters } from '../utils/repetenteEngine';
import { pickPosition, judgeGuess } from '../utils/respostasEngine';
import { applyProibidoCardOutcome, getProibidoPlayerRole } from '../utils/proibidoRound';
import { submitAnswers, requestStop, castVote, startsWithLetter, voteKey, answerOf, playerCanStop } from '../utils/adedanhaEngine';
import { notaSecretOf } from '../utils/notaSecret';

export interface BotMove {
  key: string;
  delay: number;
  think?: () => Promise<unknown>;
  apply: (prev: GameRoom, data: unknown) => GameRoom;
}

type Adapter = (room: GameRoom, bot: Player) => BotMove | null;

export const say = (prev: GameRoom, bot: Player, text: string): GameRoom => ({ ...prev, botSay: { playerId: bot.id, text, at: Date.now() } });
const thinkMs = (bot: Player, extra = 0) => Math.round(between(botParamsOf(bot).think) + extra);
const turnOf = (room: GameRoom) => resolveCurrentTurnSpotlight(room)?.activePlayer?.id;
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ---------------- JOGO DO LIMITE: palpite numerico secreto (nao pode passar do valor) ----------------
const limite: Adapter = (room, bot) => {
  const l = room.limite;
  if (!l || l.phase !== 'SECRET_GUESS' || l.submittedPlayers.includes(bot.id) || l.revealCountdown) return null;
  if (room.timerConfig > 0 && (l.timerSeconds ?? 1) <= 0) return null;
  const v = Number(l.roundData.valor_exato) || 0;
  const pr = botParamsOf(bot);
  return {
    key: `limite|${l.roundData.pergunta}|${bot.id}`,
    delay: thinkMs(bot, 1500),
    apply: (prev) => {
      const pl = prev.limite;
      if (!pl || pl.phase !== 'SECRET_GUESS' || pl.submittedPlayers.includes(bot.id)) return prev;
      // fica abaixo do valor com um erro proporcional ao nivel; os niveis baixos as vezes estouram
      const uncertainty = Math.abs(v) * Math.min(0.95, Math.abs(gauss()) * pr.spread);
      const overshoot = chance(botSkillOf(bot).limiteOvershoot);
      let g = overshoot ? v + uncertainty * 0.6 : v - uncertainty;
      if (pr.spread <= 0.01) g = v;
      const units = Math.abs(v) >= 20 ? 1 : 10;
      const rounded = Math.round(g * units) / units;
      const guess = pr.spread <= 0.01 ? v : overshoot ? rounded : Math.min(Math.floor(v * units) / units, rounded);
      return say(
        { ...prev, limite: { ...pl, guesses: { ...pl.guesses, [bot.id]: guess }, submittedPlayers: Array.from(new Set([...pl.submittedPlayers, bot.id])) } },
        bot,
        'Palpite secreto enviado.'
      );
    }
  };
};

// ---------------- TEM OU NAO TEM: dizer uma resposta do painel ----------------
const tem: Adapter = (room, bot) => {
  const t = room.temOuNaoTem;
  if (!t || t.phase === 'ROUND_END' || t.activeTeam !== bot.team) return null;
  const who = t.activePlayerId || turnOf(room);
  if (who && who !== bot.id) return null;
  if (!who && room.players.find((p) => p.team === bot.team && !isBot(p))) return null;
  const pr = botParamsOf(bot);
  const step = t.turnStepIndex || 0;
  const saidWrong = `tem|${room.roomId}|${room.roundNumber}|${t.roundData.pergunta}|${bot.team}`;
  return {
    key: `tem|${t.roundData.pergunta}|${step}|${bot.id}`,
    delay: thinkMs(bot),
    think: () =>
      chance(pr.acc)
        ? Promise.resolve(null)
        : botThink('wrong', { question: t.roundData.pergunta, avoid: t.items.map((i) => i.texto) }),
    apply: (prev, data) => {
      const pt = prev.temOuNaoTem;
      if (!pt || pt.phase === 'ROUND_END' || pt.activeTeam !== bot.team || (pt.turnStepIndex || 0) !== step) return prev;
      const hidden = pt.items.map((it, i) => ({ it, i })).filter((x) => !x.it.revealed);
      let text: string;
      if (data === null && hidden.length) {
        // acertar: niveis altos vao nas mais votadas
        const sorted = [...hidden].sort((a, b) => b.it.votos - a.it.votos);
        // sorteio ponderado pelos votos (como uma pessoa: lembra mais das respostas populares); os altos vao no topo
        const total = sorted.reduce((a, x) => a + Math.max(1, x.it.votos), 0);
        let r = Math.random() * total;
        const weighted = sorted.find((x) => (r -= Math.max(1, x.it.votos)) <= 0) || sorted[0];
        const pick = chance(pr.acc) ? sorted[0] : weighted;
        text = pick.it.texto;
      } else {
        // o time não repete um chute errado que já ouviu nesta pergunta
        const wrong = untried(saidWrong, (Array.isArray(data) ? (data as string[]) : []).filter((w) => findTemMatch(prev, w) === -1));
        text = wrong[0] || temPlausibleWrong(pt.roundData.pergunta, [...pt.items.flatMap((i) => [i.texto, ...(i.sinonimos_aceitos || [])]), ...triedBy(saidWrong)]);
        rememberTry(saidWrong, text);
      }
      return say(applyTemGuess(prev, bot.team, text), bot, text);
    }
  };
};

// ---------------- REPETENTE: escrever a palavra mais provavel para o tema ----------------
const repetente: Adapter = (room, bot) => {
  const r = room.repetente;
  if (!r || r.phase !== 'WRITING' || !repetenteWriters(r).includes(bot.id) || (r.answers[bot.id] || '').trim()) return null;
  const pr = botParamsOf(bot);
  return {
    key: `rep|${r.theme}|${bot.id}`,
    delay: thinkMs(bot, 1200),
    think: () => botThink('repetente', { theme: r.theme, category: r.category }),
    apply: (prev, data) => {
      const pr2 = prev.repetente;
      if (!pr2 || pr2.phase !== 'WRITING' || (pr2.answers[bot.id] || '').trim()) return prev;
      const fromAi = Array.isArray(data) ? (data as string[]) : [];
      const list = fromAi.length ? fromAi : repetenteLocal(pr2.theme, pr2.category);
      // niveis altos escrevem a mais obvia (a que o parceiro humano tende a escrever)
      const idx = chance(pr.acc) ? 0 : Math.min(list.length - 1, 1 + Math.floor(Math.random() * 3));
      const word = repetenteWord(list[Math.max(0, idx)] || r.category || r.theme);
      return say({ ...prev, repetente: submitRepetenteAnswer(pr2, bot.id, word) }, bot, 'Escrevi a minha palavra.');
    }
  };
};

// ---------------- RESPOSTAS SEM PERGUNTAS: escolher palavra e chutar a resposta ----------------
const respostas: Adapter = (room, bot) => {
  const r = room.respostasSemPerguntas;
  if (!r || r.phase !== 'PLAYING' || r.turnPlayerId !== bot.id) return null;
  const pr = botParamsOf(bot);
  const revealedCount = r.revealed.filter(Boolean).length;
  if (r.step === 'pick') {
    return {
      key: `rsp|${r.answer}|pick|${revealedCount}|${bot.id}`,
      delay: thinkMs(bot, -400),
      apply: (prev) => {
        const p = prev.respostasSemPerguntas;
        if (!p || p.turnPlayerId !== bot.id || p.step !== 'pick') return prev;
        const options = p.words.map((w, i) => ({ w, i })).filter((x) => !p.revealed[x.i]);
        // quem sabe jogar abre a palavra mais longa (mais informacao); o facil abre qualquer uma
        const weak = /^(o|a|os|as|um|uma|de|do|da|dos|das|em|no|na|e|que|qual|quem|com|por|para|se|ao|mais)$/i;
        const best = [...options].sort((a, b) => (weak.test(a.w) ? 1 : 0) - (weak.test(b.w) ? 1 : 0) || b.w.length - a.w.length)[0];
        const choice = chance(pr.acc) ? best : pickOne(options) || best;
        if (!choice) return prev;
        return say({ ...prev, respostasSemPerguntas: pickPosition(p, choice.i) }, bot, `Abre a palavra ${choice.i + 1}.`);
      }
    };
  }
  const masked = r.words.map((w, i) => (r.revealed[i] ? w : '___')).join(' ');
  return {
    key: `rsp|${r.answer}|guess|${revealedCount}|${bot.id}`,
    delay: thinkMs(bot, 800),
    think: () => botThink('respostas', { category: r.category, masked }),
    apply: (prev, data) => {
      const p = prev.respostasSemPerguntas;
      if (!p || p.turnPlayerId !== bot.id || p.step !== 'guess') return prev;
      const chutes = [...(Array.isArray(data) ? (data as string[]) : []), ...respostasCandidates(p.words, p.revealed, p.category)];
      const text = pickRanked([...new Set(chutes)], bot) || respostasPlausibleWrong(p.category, p.answer);
      const correct = norm(p.answer) === norm(text);
      const ids = prev.players.map((pl) => pl.id);
      return say({ ...prev, respostasSemPerguntas: judgeGuess(p, correct, ids) }, bot, text);
    }
  };
};

// ---------------- ADEDANHA: preencher a folha, pedir STOP e votar ----------------
const adedanha: Adapter = (room, bot) => {
  const a = room.adedanha;
  if (!a || !a.playerIds.includes(bot.id)) return null;
  const pr = botParamsOf(bot);
  if ((a.phase === 'WRITING' || a.phase === 'STOPPING') && !a.submitted[bot.id]) {
    // escreve mais rapido quanto maior o nivel (no maximo ~4 s); no STOPPING entrega o que tiver
    const writeMs = a.phase === 'STOPPING' ? 600 : Math.round(Math.min(4200, between(pr.think) * 0.9 + a.categories.length * 120));
    return {
      key: `ade|${a.letter}|${a.startedAt}|write|${a.phase}|${bot.id}`,
      delay: writeMs,
      think: () => botThink('adedanha', { letter: a.letter, categories: a.categories }),
      apply: (prev, data) => {
        const s = prev.adedanha;
        if (!s || s.submitted[bot.id] || (s.phase !== 'WRITING' && s.phase !== 'STOPPING')) return prev;
        const list = Array.isArray(data) ? (data as string[]) : [];
        const local = adedanhaLocal(s.letter, s.categories);
        const answers = s.categories.map((_, i) => {
          const ai = list[i] || '';
          const w = ai && startsWithLetter(ai, s.letter) && adedanhaFitsCategory(s.categories[i], ai) ? ai : local[i] || '';
          if (!w || !startsWithLetter(w, s.letter)) return '';
          return chance(pr.acc + 0.1) ? w : '';
        });
        const next = submitAnswers(s, bot.id, answers);
        return say({ ...prev, adedanha: next }, bot, 'Folha entregue.');
      }
    };
  }
  // Folha completa: os niveis altos pedem STOP, mas so depois de dar tempo para quem ainda escreve.
  const stopAfter = botSkillOf(bot).adedanhaStopAfter * 1000;
  const sheet = a.answers?.[bot.id] || [];
  if (a.phase === 'WRITING' && a.submitted[bot.id] && Number.isFinite(stopAfter) && playerCanStop(a) && !a.stopVotes?.[bot.id] &&
      sheet.length === a.categories.length && sheet.every((answer) => !!String(answer || '').trim())) {
    const elapsed = Date.now() - (a.startedAt || Date.now());
    return {
      key: `ade|${a.letter}|${a.startedAt}|stop|${bot.id}`,
      delay: Math.max(150, Math.round(stopAfter - elapsed + between([0, 4000]))),
      apply: (prev) => {
        const s = prev.adedanha;
        if (!s || s.phase !== 'WRITING' || s.startedAt !== a.startedAt) return prev;
        const next = requestStop(s, bot.id);
        return next === s ? prev : say({ ...prev, adedanha: next }, bot, next.phase === 'STOPPING' ? 'STOP!' : 'Pedi STOP.');
      }
    };
  }
  if (a.phase === 'VOTING') {
    const ci = a.voteIndex;
    const pending = a.playerIds.filter((pid) => pid !== bot.id && answerOf(a, ci, pid) && a.votes[voteKey(ci, pid)]?.[bot.id] === undefined);
    if (!pending.length) return null;
    return {
      key: `ade|${a.letter}|${a.startedAt}|vote|${ci}|${bot.id}`,
      delay: Math.round(between([700, 1600])),
      apply: (prev) => {
        let s = prev.adedanha;
        if (!s || s.phase !== 'VOTING' || s.voteIndex !== ci) return prev;
        for (const pid of pending) {
          const ans = answerOf(s, ci, pid);
          const validLetter = startsWithLetter(ans, s.letter) && ans.trim().length > 1;
          const fair = adedanhaFitsCategory(s.categories[ci], ans);
          s = castVote(s, ci, pid, bot.id, validLetter && (fair || chance((1 - pr.acc) * 0.3)));
        }
        return { ...prev, adedanha: s };
      }
    };
  }
  return null;
};

// ---------------- JOGO DA NOTA: dar dicas (se for o da vez) ou chutar a nota ----------------
const nota: Adapter = (room, bot) => {
  const n = room.nota;
  if (!n) return null;
  const pr = botParamsOf(bot);
  const min = n.scaleMin ?? 1;
  const max = n.scaleMax || 10;
  const q = n.roundData?.pergunta || '';
  // a nota fica so na TV (onde as IAs rodam) ate a revelacao
  const secret = notaSecretOf(n) ?? Math.round((min + max) / 2);
  if (n.speakerPlayerId === bot.id && (n.phase === 'STEP_2_CLUE_1' || n.phase === 'STEP_3_CLUE_2')) {
    // a IA da a dica de uma nota proxima (o facil se engana mais de numero)
    const off = chance(pr.acc) ? 0 : Math.round(gauss() * 2);
    const target = Math.min(max, Math.max(min, secret + off));
    const which = n.phase === 'STEP_2_CLUE_1' ? 0 : 1;
    return {
      key: `nota|${q}|${n.secretId ?? secret}|clue${which}|${bot.id}`,
      delay: thinkMs(bot),
      think: () => botThink('nota-clue', { score: target, min, max, question: q }),
      apply: (prev, data) => {
        if (prev.nota?.phase !== n.phase) return prev;
        const clues = Array.isArray(data) ? (data as string[]) : [];
        const local = notaClueLocal(target, min, max, q);
        const clue = clues[which] || clues[0] || local[which] || local[0];
        return say(prev, bot, which ? `Segunda dica: ${clue}` : clue);
      }
    };
  }
  if (n.speakerPlayerId !== bot.id && n.phase === 'STEP_3_CLUE_2' && n.votes?.[bot.id] === undefined) {
    const speaker = room.players.find((player) => player.id === n.speakerPlayerId);
    if (isBot(speaker) && (room.botSay?.playerId !== speaker?.id || !room.botSay?.text.startsWith('Segunda dica: '))) return null;
    return {
      key: `nota|${q}|${n.secretId ?? secret}|vote|${bot.id}`,
      delay: thinkMs(bot, 1500),
      apply: (prev) => {
        const pn = prev.nota;
        if (!pn || pn.phase !== 'STEP_3_CLUE_2' || pn.votes?.[bot.id] !== undefined) return prev;
        const clue = prev.botSay?.playerId === pn.speakerPlayerId ? prev.botSay.text : '';
        const estimate = notaFromClue(clue, min, max) ?? notaSecretOf(pn) ?? secret;
        const error = chance(pr.acc) ? 0 : (chance(0.5) ? 1 : -1) * Math.max(1, Math.round(Math.abs(gauss()) * (max - min) * 0.2));
        const guess = Math.min(max, Math.max(min, estimate + error));
        // Mantém a dica visível para os demais bots que ainda vão votar.
        const next = { ...prev, nota: { ...pn, votes: { ...(pn.votes || {}), [bot.id]: guess } } };
        return clue ? next : say(next, bot, `Eu chuto ${guess}.`);
      }
    };
  }
  if (n.phase === 'STEP_4_REVEAL' && n.revealSubState === 'SPINNING' && n.votes?.[bot.id] === secret && !(n.selectedCorrectPlayerIds || []).includes(bot.id)) {
    // acertou: marca a si mesmo como certo antes do piao parar (o diretor ainda pode desmarcar)
    return {
      key: `nota|${q}|${n.secretId ?? secret}|right|${bot.id}`,
      delay: 200,
      apply: (prev) => {
        const pn = prev.nota;
        if (!pn || pn.revealSubState !== 'SPINNING') return prev;
        return { ...prev, nota: { ...pn, selectedCorrectPlayerIds: Array.from(new Set([...(pn.selectedCorrectPlayerIds || []), bot.id])) } };
      }
    };
  }
  return null;
};

// ---------------- JOGO DO DUVIDO: leilao (subir ou duvidar) e execucao (listar itens) ----------------
const duvido: Adapter = (room, bot) => {
  const d = room.duvido;
  if (!d) return null;
  const pr = botParamsOf(bot);
  const total = Math.max(1, Number(d.roundData.total_itens_possiveis) || d.roundData.exemplos_validos.length || 5);
  const isNegotiator = Object.values(d.negotiators || {}).includes(bot.id) || !Object.values(d.blindfoldedPlayers || {}).includes(bot.id);
  // quanto a IA consegue listar de verdade (os niveis altos conhecem bem a categoria)...
  const skill = botSkillOf(bot);
  const known = new Map(d.roundData.exemplos_validos.filter((item) => item.trim()).map((item) => [norm(item), item]));
  const capacity = Math.max(1, Math.min(total, Math.round(known.size * skill.duvidoKnow)));
  if (d.phase === 'AUCTION' && d.activeTurnTeam === bot.team && isNegotiator) {
    const myTeamHasHuman = room.players.some((p) => p.team === bot.team && !isBot(p) && Object.values(d.negotiators || {}).includes(p.id));
    if (myTeamHasHuman) return null;
    return {
      key: `duv|${d.roundData.categoria_secreta}|bid|${d.currentBid}|${d.currentBidTeam}|${bot.id}`,
      delay: thinkMs(bot),
      apply: (prev) => {
        const pd = prev.duvido;
        if (!pd || pd.phase !== 'AUCTION' || pd.activeTurnTeam !== bot.team) return prev;
        const teams = getActiveTeamIds(prev);
        // ...e quanto ela ACHA que consegue: o Facil se superestima e blefa; o Dificil se conhece bem
        const belief = capacity + Math.round(gauss() * skill.duvidoMisjudge) + (chance(skill.duvidoBluff) ? 1 : 0);
        const canRaise = pd.currentBid + 1 <= belief;
        if (pd.currentBidTeam && pd.currentBidTeam !== bot.team && !canRaise) {
          return say({
            ...prev,
            duvido: { ...pd, phase: 'EXECUTION', challengedTeam: pd.currentBidTeam, challengedPlayerId: pd.blindfoldedPlayers?.[pd.currentBidTeam] || null, timerActive: prev.timerConfig > 0 }
          }, bot, 'DUVIDO!');
        }
        const step = pd.currentBid < belief - 2 && chance(pr.risk) ? 2 : 1;
        const bid = pd.currentBid + step;
        return say({ ...prev, duvido: { ...pd, currentBid: bid, currentBidTeam: bot.team as TeamId, activeTurnTeam: getNextTeamId(bot.team, teams) } }, bot, `Eu falo ${bid}!`);
      }
    };
  }
  if (d.phase === 'EXECUTION' && d.challengedTeam === bot.team) {
    const executorId = d.challengedPlayerId || d.blindfoldedPlayers?.[bot.team] || room.players.find((p) => p.team === bot.team)?.id;
    if (executorId !== bot.id) return null;
    const i = d.validCount;
    return {
      key: `duv|${d.roundData.categoria_secreta}|exec|${i}|${bot.id}`,
      delay: Math.round(thinkMs(bot) * 0.6),
      apply: (prev) => {
        const pd = prev.duvido;
        if (!pd || pd.phase !== 'EXECUTION' || pd.validCount !== i) return prev;
        const pool = [...known.values()];
        const item = pool[i];
        // esgotou o que sabe (ou errou): desiste; o time que duvidou ganha
        if (!item || i >= capacity || chance(skill.duvidoSlip)) {
          const winningTeam = getNextTeamId(bot.team, getActiveTeamIds(prev));
          const blefe = temPlausibleWrong(pd.roundData.categoria_secreta, pool);
          return say({ ...prev, duvido: { ...pd, phase: 'RESULT', timerActive: false, resultWinnerTeam: winningTeam, resultReason: `"${blefe}" não vale! Ponto para quem duvidou.` } }, bot, blefe);
        }
        const next = pd.validCount + 1;
        const reached = next >= pd.currentBid;
        return say(
          {
            ...prev,
            duvido: { ...pd, validCount: next, phase: reached ? 'RESULT' : pd.phase, timerActive: reached ? false : pd.timerActive, resultWinnerTeam: reached ? pd.challengedTeam : null, resultReason: reached ? `META DE ${pd.currentBid} ITENS ALCANÇADA COM SUCESSO!` : '' }
          },
          bot,
          item
        );
      }
    };
  }
  return null;
};

// ---------------- JOGO DO PROIBIDO: a IA da as dicas da carta (quando e a vez dela de falar) ----------------
const proibido: Adapter = (room, bot) => {
  const p = room.proibido;
  if (!p || p.phase !== 'PLAYING') return null;
  const card = p.cards[p.currentCardIndex];
  if (!card) return null;
  const sk = botSkillOf(bot);
  const { isGuesser, isSpeaker, speakerPlayer } = getProibidoPlayerRole(p, bot, room.players);
  const said = room.botSay;
  const clue = said?.playerId === speakerPlayer?.id ? said?.text : undefined;
  const cardMemory = `proi|${room.roomId}|${room.roundNumber}|${p.currentCardIndex}|${card.palavra_alvo}`;
  if (isGuesser && isBot(speakerPlayer) && clue?.startsWith('Dica: ')) {
    // palpites errados valem para a rodada toda: quem já ouviu "não é" não oferece a mesma palavra em outra carta
    const guesses = `proi|${room.roomId}|${room.roundNumber}|palpites|${bot.id}`;
    return {
      key: `proi|${card.palavra_alvo}|${p.currentCardIndex}|guess|${said?.at}|${bot.id}`,
      delay: thinkMs(bot),
      apply: (prev) => {
        const current = prev.proibido;
        if (!current || current.phase !== 'PLAYING' || current.currentCardIndex !== p.currentCardIndex) return prev;
        // Só com o que ouviu: as dicas ditas. Quem lê pior não cruza as dicas (Fácil e Médio se prendem à
        // última que ouviu, o Difícil cruza todas). Não repete palpite errado na rodada.
        const read = botSkillOf(bot).read;
        const parts = clue.slice('Dica: '.length).split(' · ');
        const heard = (read >= 0.9 ? parts : parts.slice(-1)).join(' · ');
        const guess = pickByReading(untried(guesses, tabooGuessesFor(heard)), bot) || siblingWord(card.palavra_alvo, [...triedBy(guesses)]);
        rememberTry(guesses, guess);
        if (norm(guess) !== norm(card.palavra_alvo)) {
          const remaining = current.cardOutcomes.filter((outcome) => outcome === 'pending' || outcome === 'skipped').length;
          if (remaining <= 1) return say(prev, bot, `É ${guess}?`);
          const { nextState } = applyProibidoCardOutcome(current, 'skipped');
          return say({ ...prev, proibido: nextState }, bot, `Pensei em ${guess}. Vamos para a próxima.`);
        }
        const { nextState } = applyProibidoCardOutcome(current, 'correct');
        return say({ ...prev, proibido: nextState }, bot, `É ${card.palavra_alvo}!`);
      }
    };
  }
  if (!isSpeaker) return null;
  // Fala quando a carta chega (ou volta) e depois de um chute errado; a fala anterior desta carta ainda no ar = espera.
  // Cada nova fala da mesma carta acrescenta uma dica, em vez de repetir a mesma frase.
  const falas = triedBy(`${cardMemory}|falas`);
  if (said?.playerId === bot.id && falas.has(String(said.at))) return null;
  const speeches = falas.size;
  return {
    key: `proi|${card.palavra_alvo}|${p.currentCardIndex}|fala${speeches}|${bot.id}`,
    delay: thinkMs(bot, -600),
    think: () => botThink('proibido-clues', { word: card.palavra_alvo, forbidden: card.palavras_proibidas }),
    apply: (prev, data) => {
      const pp = prev.proibido;
      if (!pp || pp.phase !== 'PLAYING' || pp.currentCardIndex !== p.currentCardIndex) return prev;
      const banned = [card.palavra_alvo, ...card.palavras_proibidas];
      const clean = (Array.isArray(data) ? (data as string[]) : []).filter((c) => tabooClueAllowed(c, banned));
      const dicas = clean.length ? clean : proibidoCluesLocal(card.palavra_alvo, card.palavras_proibidas);
      if (!dicas.length) return prev;
      // As dicas vêm da melhor para a mais vaga. O nível decide quantas novas saem por fala e se a IA acha a
      // melhor que falta (`express`) ou solta uma qualquer; as já ditas desta carta são repetidas para o parceiro.
      const given = `${cardMemory}|dadas`;
      const fresh = Math.max(1, Math.round(sk.express * 2));
      const order: string[] = [];
      for (let k = 0; k < fresh; k++) {
        const left = untried(given, dicas);
        if (!left.length) break;
        const pick = chance(sk.express) ? left[0] : pickOne(left)!;
        rememberTry(given, pick);
        order.push(pick);
      }
      // As já ditas vêm antes e a novidade por último; sem novidade, reorganiza o que já disse em vez de repetir igual.
      const before = dicas.filter((d) => untried(given, [d]).length === 0 && !order.includes(d));
      const turn = order.length ? 0 : speeches % Math.max(1, before.length);
      const spoken = [...before.slice(turn), ...before.slice(0, turn), ...order];
      const again = order.length ? '' : ['Pensa de novo: ', 'Não é essa. ', 'Quase lá: ', 'Vou repetir: ', 'Presta atenção: '][speeches % 5];
      const next = say(prev, bot, 'Dica: ' + again + (spoken.length ? spoken : dicas.slice(0, 1)).join(' · '));
      rememberTry(`${cardMemory}|falas`, String(next.botSay!.at));
      return next;
    }
  };
};

export const ADAPTERS: Partial<Record<NonNullable<GameRoom['activeGame']>, Adapter>> = {
  limite,
  'tem-ou-nao-tem': tem,
  repetente,
  'respostas-sem-perguntas': respostas,
  adedanha,
  nota,
  duvido,
  proibido
};

