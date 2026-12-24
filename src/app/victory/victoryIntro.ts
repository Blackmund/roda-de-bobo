/**
 * Entrada da tela de vitoria, a escalacao:
 *  1. apito de FIM DE JOGO em faixas do programa; a palavra gigante se abre atras da fileira;
 *  2. os bonecos caem no lugar do ultimo para o 2º, cada um com a sua carta (o vazio no meio e do campeao);
 *  3. a palavra pulsa duas vezes (suspense);
 *  4. o campeao cai com tranco: a palavra pisca em creme, estrelas estouram e os pontos contam;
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
    for (const key of ['overlay', 'stars', 'toasts']) {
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

  /** Tranco curto na tela inteira, para o pouso do campeao. */
  const jolt = () =>
    play(
      root,
      [{ translate: '0 0' }, { translate: '10px -7px' }, { translate: '-8px 5px' }, { translate: '5px 3px' }, { translate: '0 0' }],
      { duration: 320, easing: 'steps(4, jump-none)', fill: 'none' }
    );

  /** Um boneco cai do alto e amassa ao tocar o chao; a carta sobe logo depois e os pontos contam. */
  const drop = (slot: HTMLElement, ms: number) => {
    const fig = slot.querySelector<HTMLElement>('[data-vi="fig"]');
    const tag = slot.querySelector<HTMLElement>('[data-vi="tag"]');
    play(
      fig,
      [
        { transform: 'translateY(-110vh)', opacity: 1, easing: IN },
        { transform: 'translateY(0) scale(1.1, .86)', opacity: 1, offset: 0.62 },
        { transform: 'translateY(-4%) scale(.97, 1.04)', opacity: 1, offset: 0.82 },
        { transform: 'none', opacity: 1 }
      ],
      { duration: ms, easing: 'linear' }
    );
    play(tag, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], {
      duration: 300,
      delay: ms * 0.55
    });
    count(tag?.querySelector<HTMLElement>('[data-final]') ?? null, 420);
  };

  /** Estrelas chapadas que estouram em volta do campeao. */
  const burst = (around: HTMLElement | null) => {
    if (!around) return;
    const r = around.getBoundingClientRect();
    const base = root.getBoundingClientRect();
    const cx = r.left - base.left + r.width / 2;
    const cy = r.top - base.top + r.height * 0.35;
    qa('star').forEach((star, i, all) => {
      const ang = (Math.PI * 2 * i) / all.length - Math.PI / 2 + 0.3;
      const dist = r.width * (0.75 + (i % 3) * 0.18);
      Object.assign(star.style, { left: `${cx}px`, top: `${cy}px`, marginLeft: '-1.2vw', marginTop: '-1.2vw' });
      play(
        star,
        [
          { transform: 'translate(0,0) scale(.2) rotate(0deg)', opacity: 1 },
          { transform: `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px) scale(1) rotate(${i % 2 ? 140 : -140}deg)`, opacity: 1, offset: 0.7 },
          { transform: `translate(${Math.cos(ang) * dist * 1.08}px, ${Math.sin(ang) * dist * 1.08 + 30}px) scale(.8) rotate(${i % 2 ? 180 : -180}deg)`, opacity: 0 }
        ],
        { duration: 900, easing: EASE }
      );
    });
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
    await wait(1000);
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

    // a palavra gigante se abre da esquerda para a direita; o cabecalho aparece
    const big = q('bigword');
    play(big, [{ clipPath: 'inset(0 100% 0 0)', opacity: 1 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }], { duration: 520 });
    play(q('kicker'), [{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 200 });
    await wait(560);

    // 2. do ultimo para o 2º; o ritmo acelera com muita gente
    const slots = Array.from(root.querySelectorAll<HTMLElement>('.vic-slot[data-rank]'));
    const byRank = [...slots].sort((a, b) => Number(b.dataset.rank) - Number(a.dataset.rank));
    const losers = byRank.filter((s) => s.dataset.winner !== 'true');
    const winners = byRank.filter((s) => s.dataset.winner === 'true');
    const rest = root.querySelector<HTMLElement>('.vic-slot--rest');
    if (rest) {
      play(rest, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
      await wait(260);
    }
    const gap = Math.max(170, Math.min(420, 1800 / Math.max(1, losers.length)));
    for (const [i, slot] of losers.entries()) {
      sounds.playTick();
      drop(slot, 560);
      // os dois ultimos antes do campeao ganham mais tempo
      await wait(i >= losers.length - 2 ? gap + 160 : gap);
    }
    await wait(260);

    // 3. suspense: a palavra pulsa duas vezes no vazio do campeao
    if (winners.length > 0) {
      sounds.playDrumroll(800);
      for (let k = 0; k < 2; k++) {
        play(big, [{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }], {
          duration: 300,
          easing: 'ease-in-out',
          fill: 'none'
        });
        await wait(420);
      }

      // 4. o campeao cai com tranco
      winners.forEach((slot, i) => drop(slot, 520 + i * 60));
      await wait(330);
      sounds.playFanfare();
      jolt();
      play(q('flash'), [{ opacity: 0.7 }, { opacity: 0 }], { duration: 260, easing: 'linear' });
      play(big, [{ color: 'var(--rdb-cream)', transform: 'scale(1.06)' }, { color: '', transform: 'none' }], {
        duration: 620,
        easing: EASE,
        fill: 'none'
      });
      play(q('bg'), [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 700 });
      burst(winners[Math.floor(winners.length / 2)].querySelector<HTMLElement>('[data-vi="fig"]'));
      await wait(900);
    } else {
      play(q('bg'), [{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
      await wait(300);
    }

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
