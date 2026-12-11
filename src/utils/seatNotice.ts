/**
 * Avisos sobre a entrada deste celular, para a faixa que aparece em qualquer tela: a entrada ainda não saiu, e quem
 * conduz a sala está com uma versão anterior do site.
 */
export interface SeatNotice {
  /** O pedido de lugar saiu, e a sala ainda não mostrou esta pessoa. */
  pending: boolean;
  /** A sala recebeu a pessoa sem a confirmação que a versão atual manda: a página de quem conduz é antiga. */
  oldHost: boolean;
  /** Só celulares: quem conduz é o aparelho que abriu a sala, e não uma TV. */
  phonesOnly: boolean;
}

let current: SeatNotice = { pending: false, oldHost: false, phonesOnly: false };
const listeners = new Set<(notice: SeatNotice) => void>();

export const seatNotice = () => current;

export function setSeatNotice(change: Partial<SeatNotice>): void {
  const next = { ...current, ...change };
  if (next.pending === current.pending && next.oldHost === current.oldHost && next.phonesOnly === current.phonesOnly) return;
  current = next;
  for (const listener of listeners) listener(current);
}

export function onSeatNotice(listener: (notice: SeatNotice) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
