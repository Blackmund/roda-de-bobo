import type { AvatarFormat } from '../../utils/avatarCatalog';

// A TV pode repetir jogadores entre listas e placares. O limite conta instâncias por tela.
const MAX_ANIMATED_AVATARS = 6;

type Candidate = {
  visible: boolean;
  priority: number;
  staticOnly: boolean;
  shown?: AvatarFormat;
  render: (format?: AvatarFormat) => void;
};

const candidates = new Map<Element, Candidate>();
let observer: IntersectionObserver | undefined;
let reducedMotion: MediaQueryList | undefined;

function refresh() {
  const modal = document.querySelector('dialog:modal');
  const visible = [...candidates].filter(([element, candidate]) => (
    candidate.visible && !document.hidden && (!modal || modal.contains(element))
  ));
  visible.sort(([, a], [, b]) => b.priority - a.priority);

  const formats = new Map<Element, AvatarFormat>();
  let animated = 0;
  for (const [element, candidate] of visible) {
    if (reducedMotion?.matches || candidate.staticOnly || animated >= MAX_ANIMATED_AVATARS) {
      formats.set(element, 'static');
    } else {
      formats.set(element, 'animated');
      animated += 1;
    }
  }
  for (const [element, candidate] of candidates) {
    // Fora da tela ou atrás de um modal, o retrato já carregado fica parado em vez de voltar às iniciais.
    const format = formats.get(element) ?? (candidate.shown && 'static');
    if (format === candidate.shown) continue;
    candidate.shown = format;
    candidate.render(format);
  }
}

export function observeAvatar(element: Element, priority: number, staticOnly: boolean, render: Candidate['render']) {
  if (!observer && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const candidate = candidates.get(entry.target);
        if (candidate) candidate.visible = entry.isIntersecting && entry.intersectionRatio > 0;
      }
      refresh();
    });
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
  }

  if (!observer) {
    render('static');
    return;
  }

  candidates.set(element, { visible: false, priority, staticOnly, render });
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    candidates.delete(element);
    if (candidates.size) refresh();
    else {
      observer?.disconnect();
      observer = undefined;
      reducedMotion?.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
    }
  };
}
