/**
 * Entrada da tela de vitoria, no tom de uma transmissao:
 *  1. apito de FIM DE JOGO em faixas do programa;
 *  2. o placar sobe do ultimo para o 2º (quem ainda nao apareceu e o campeao);
 *  3. a carta virada bate duas vezes (suspense) e vira no campeao;
 *  4. o fundo acende, o boneco sai pela borda da carta, o nome cai letra a letra e os pontos contam;
 *  5. as acoes e a faixa de numeros sobem; as medalhas chegam como conquista e assentam na faixa.
 *
 * Tudo em Web Animations sobre elementos marcados com data-vi, para poder pular a qualquer momento
 * (finish() descarta as animacoes e o CSS mostra o estado final). Sem element.animate, termina na hora.
 */
import { sounds } from '../../utils/soundEffects';

const EASE = 'cubic-bezier(.16,1,.3,1)';
const POP = 'cubic-bezier(.34,1.56,.64,1)';
const IN = 'cubic-bezier(.5,0,.9,.4)';

export interface VictoryIntroHandle {
  /** Pula para o estado final. */
  finish: () => void;
  /** Para tudo sem mexer em nada (desmontagem). */
  cancel: () => void;
}

interface IntroCallbacks {
  /** A tela ja pode ser usada (acoes visiveis); as conquistas ainda podem estar passando. */
  onInteractive: () => void;
  /** A entrada acabou (ou foi pulada). */
  onDone: () => void;
}

class Stopped extends Error {}

export function runVictoryIntro(root: HTMLElement, cb: IntroCallbacks): VictoryIntroHandle {
  const anims: Animation[] = [];
  const timers = new Set<number>();
  let stopped = false;
  let interactive = false;

  const q = (key: string) => root.querySelector<HTMLElement>(`[data-vi="${key}"]`);
  const qa = (key: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-vi="${key}"]`));

  const play = (el: Element | null, keyframes: Keyframe[], opts: KeyframeAnimationOptions = {}) => {
    if (!el || stopped) return null;
    const a = el.animate(keyframes, { duration: 300, easing: EASE, fill: 'both', ...opts });
    anims.push(a);
    return a;
  };
  const wait = (ms: number) =>
    new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(() => {
        timers.delete(t);
        if (stopped) reject(new Stopped());
        else resolve();
      }, ms);
      timers.add(t);
    });
  const count = (el: HTMLElement | null, ms: number) => {
    if (!el) return;
    const to = Number(el.dataset.final || 0);
    const t0 = performance.now();
    const step = (t: number) => {
      if (stopped) return;
      const k = Math.min(1, (t - t0) / ms);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  };
  const becomeInteractive = () => {
    if (interactive) return;
    interactive = true;
    cb.onInteractive();
  };

  const settleCounters = () => {
    root.querySelectorAll<HTMLElement>('[data-final]').forEach((el) => {
      el.textContent = el.dataset.final || '';
    });
  };

  /**
   * Leva a tela ao estado final: tira a marca de "entrada rodando" (o CSS passa a mostrar tudo),
   * esconde as camadas que so existem na entrada e descarta as animacoes. Os contadores vao ao valor final.
   */
  const settle = () => {
    root.dataset.intro = 'off';
    for (const key of ['overlay', 'back', 'toasts']) {
      const el = q(key);
      if (el) el.style.display = 'none';
    }
    timers.forEach((t) => window.clearTimeout(t));
    timers.clear();
    anims.forEach((a) => a.cancel());
    settleCounters();
    becomeInteractive();
    cb.onDone();
  };

  const finish = () => {
    if (stopped) return;
    stopped = true;
    settle();
  };

  const cancel = () => {
    stopped = true;
    timers.forEach((t) => window.clearTimeout(t));
    timers.clear();
    anims.forEach((a) => a.cancel());
  };

  if (typeof root.animate !== 'function') {
    // ambiente sem Web Animations (testes): estado final direto
    window.setTimeout(finish, 0);
    return { finish, cancel };
  }

  /** O impacto da virada: moldura creme que se abre, clarao curto e um tranco na tela. */
  const impact = (card: HTMLElement) => {
    const ring = q('impact');
    const flash = q('flash');
    if (ring) {
      const r = card.getBoundingClientRect();
      const base = root.getBoundingClientRect();
      Object.assign(ring.style, {
        left: `${r.left - base.left}px`,
        top: `${r.top - base.top}px`,
        width: `${r.width}px`,
        height: `${r.height}px`
      });
      play(ring, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 600 });
    }
    play(flash, [{ opacity: 0.8 }, { opacity: 0 }], { duration: 260, easing: 'linear' });
    play(
      root,
      [{ translate: '0 0' }, { translate: '10px -6px' }, { translate: '-8px 5px' }, { translate: '5px 3px' }, { translate: '0 0' }],
      { duration: 320, easing: 'steps(4, jump-none)', fill: 'none' }
    );
  };

  const timeline = async () => {
    // 1. apito
    sounds.playTimeUp();
    const bands = qa('band');
    bands.forEach((b, i) =>
      play(b, [{ transform: 'skewX(-16deg) translateX(-190%)' }, { transform: 'skewX(-16deg) translateX(0)' }], {
        duration: 380,
        delay: i * 70
      })
    );
    const word = q('word');
    play(word, [{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], {
      duration: 260,
      delay: 300,
      easing: POP
    });
    await wait(1100);
    play(word, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-40px)', opacity: 0 }], { duration: 220, easing: IN });
    bands.forEach((b, i) =>
      play(b, [{ transform: 'skewX(-16deg) translateX(0)' }, { transform: 'skewX(-16deg) translateX(230%)' }], {
        duration: 420,
        delay: 120 + i * 70,
        easing: IN
      })
    );
    play(q('skip-hint'), [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 300 });
    await wait(260);

    // a carta entra virada; o titulo do placar aparece
    const card = q('card');
    play(card, [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], { duration: 380 });
    play(q('rank-title'), [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 150 });
    await wait(480);

    // 2. placar do ultimo para o 2º; o ritmo acelera com muita gente
    const rows = qa('row');
    const losers = rows.filter((r) => r.dataset.winner !== 'true').reverse();
    const winners = rows.filter((r) => r.dataset.winner === 'true');
    const gap = Math.max(130, Math.min(380, 1700 / Math.max(1, losers.length)));
    for (const [i, row] of losers.entries()) {
      sounds.playTick();
      play(row, [{ opacity: 0, transform: 'translateX(140px)' }, { opacity: 1, transform: 'none' }], { duration: 340 });
      play(row.querySelector('[data-vi-pos]'), [{ transform: 'scale(2.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
        duration: 300,
        delay: 120,
        easing: POP
      });
      count(row.querySelector<HTMLElement>('[data-final]'), 380);
      // os dois ultimos antes do campeao ganham mais tempo
      await wait(i >= losers.length - 2 ? gap + 140 : gap);
    }

    // 3. suspense: a carta virada bate duas vezes
    if (card) {
      sounds.playDrumroll(800);
      for (let k = 0; k < 2; k++) {
        play(card, [{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], {
          duration: 300,
          easing: 'ease-in-out',
          fill: 'none'
        });
        await wait(420);
      }

      // a carta vira
      sounds.playFlip();
      const half = play(card, [{ transform: 'perspective(1600px) rotateY(0deg)' }, { transform: 'perspective(1600px) rotateY(90deg)' }], { duration: 200, easing: IN });
      await half?.finished.catch(() => undefined);
      if (stopped) throw new Stopped();
      const back = q('back');
      if (back) back.style.display = 'none';
      play(card, [{ transform: 'perspective(1600px) rotateY(-90deg)' }, { transform: 'perspective(1600px) rotateY(0deg)' }], { duration: 420, easing: POP });
      impact(card);
    }

    // 4. o campeao
    sounds.playFanfare();
    play(q('bg'), [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 700 });
    play(
      q('hero'),
      [
        { transform: 'translateY(70%) scale(.5)', opacity: 0 },
        { transform: 'translateY(-6%) scale(1.08)', opacity: 1, offset: 0.6 },
        { transform: 'none', opacity: 1 }
      ],
      { duration: 620 }
    );
    play(q('hero-ring'), [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.9)', opacity: 0 }], {
      duration: 700,
      delay: 120
    });
    play(q('kicker'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 300, delay: 180 });
    qa('name-part').forEach((s, i) =>
      play(s, [{ transform: 'translateY(-0.5em) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
        duration: 420,
        delay: 260 + Math.min(i, 14) * 55,
        easing: POP
      })
    );
    play(q('wm'), [{ opacity: 0, transform: 'scale(1.25)' }, { opacity: 1, transform: 'none' }], {
      duration: 500,
      delay: 300,
      easing: POP
    });
    await wait(420);
    count(q('score'), 700);
    await wait(700);
    play(q('line'), [{ opacity: 0, transform: 'translateX(-20px)' }, { opacity: 1, transform: 'none' }], { duration: 260 });

    // a linha do campeao nasce do lado da carta e ocupa o topo do placar
    winners.forEach((row, i) => {
      play(row, [{ opacity: 0, transform: 'translateX(-260px)' }, { opacity: 1, transform: 'none' }], {
        duration: 420,
        delay: i * 80,
        easing: POP
      });
      count(row.querySelector<HTMLElement>('[data-final]'), 400);
    });
    await wait(320);

    // 5. acoes e faixa de numeros
    play(q('stats'), [{ transform: 'translateY(100%)', opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 380 });
    play(q('acts'), [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
    await wait(320);
    // o botao principal da um soco para o anfitriao saber onde apertar
    play(q('primary'), [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], {
      duration: 360,
      easing: POP,
      fill: 'none'
    });
    becomeInteractive();

    // conquistas: notificacao no canto que assenta na faixa de numeros
    const toasts = qa('toast');
    for (const t of toasts) {
      sounds.playAchievement();
      play(t, [{ transform: 'translateX(-160%)' }, { transform: 'translateX(12px)', offset: 0.7 }, { transform: 'none' }], {
        duration: 420
      });
      await wait(380);
    }
    if (toasts.length > 0) {
      await wait(1000);
      const hint = q('stats-hint')?.getBoundingClientRect();
      toasts.forEach((t, i) => {
        const r = t.getBoundingClientRect();
        const dx = hint ? hint.left + hint.width / 2 - (r.left + r.width / 2) : 0;
        const dy = hint ? hint.top + hint.height / 2 - (r.top + r.height / 2) : 200;
        play(t, [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0 }], {
          duration: 460,
          delay: i * 90,
          easing: IN
        });
      });
      await wait(460 + toasts.length * 90);
      play(q('stats-hint'), [{ color: 'var(--rdb-cream)', transform: 'scale(1.15)' }, { color: '', transform: 'none' }], {
        duration: 420,
        fill: 'none'
      });
    }
  };

  timeline().then(
    () => {
      if (stopped) return;
      stopped = true;
      settle();
    },
    (err) => {
      if (!(err instanceof Stopped)) {
        console.error(err);
        finish();
      }
    }
  );

  return { finish, cancel };
}
