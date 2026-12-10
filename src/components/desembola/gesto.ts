/** Regras do gesto no tabuleiro, sem DOM: arrastar, voltar uma letra e tocar letra por letra. */
type Board = readonly (string | null)[];
export interface Ponto { x: number; y: number }
/** Centro da casa na tela e o lado dela, em px. */
export interface Casa extends Ponto { lado: number }

export function vizinhas(a: number, b: number, size: number): boolean {
  return a !== b && Math.abs(Math.floor(a / size) - Math.floor(b / size)) <= 1 && Math.abs((a % size) - (b % size)) <= 1;
}

/** Arrastar: entra na vizinha livre; voltar para a penúltima desfaz a última. Sem mudança, devolve o mesmo caminho. */
export function arrastarPara(path: number[], cell: number, board: Board, size: number): number[] {
  if (!board[cell]) return path;
  if (!path.length) return [cell];
  if (cell === path[path.length - 2]) return path.slice(0, -1);
  return !path.includes(cell) && vizinhas(path[path.length - 1], cell, size) ? [...path, cell] : path;
}

/** Tocar: soma a vizinha, encurta até a letra já usada, tira a última ou recomeça longe dali. */
export function tocarEm(path: number[], cell: number, board: Board, size: number): number[] {
  if (!board[cell]) return path;
  const at = path.indexOf(cell);
  if (at >= 0) return at === path.length - 1 ? path.slice(0, -1) : path.slice(0, at + 1);
  return path.length && vizinhas(path[path.length - 1], cell, size) ? [...path, cell] : [cell];
}

/** Fração do lado em que a casa "pega". O canto da vizinha reta fica a 0,71 do centro: a diagonal passa livre. */
const ALCANCE = 0.36;
/** Menor para voltar: roçar na casa anterior não desfaz o traço. */
const ALCANCE_VOLTA = 0.24;

export function casaSobDedo(p: Ponto, casas: readonly Casa[], path: number[], board: Board, size: number): number {
  const last = path[path.length - 1];
  const before = path[path.length - 2];
  return casas.findIndex((casa, i) => {
    if (!board[i] || i === last) return false;
    if (last !== undefined && !vizinhas(last, i, size)) return false;
    if (i !== before && path.includes(i)) return false;
    return Math.hypot(p.x - casa.x, p.y - casa.y) <= casa.lado * (i === before ? ALCANCE_VOLTA : ALCANCE);
  });
}

/** Percorre o trecho entre duas amostras do dedo, para um arrasto rápido não pular casas. */
export function arrastarTrecho(from: Ponto, to: Ponto, casas: readonly Casa[], path: number[], board: Board, size: number): number[] {
  const passo = Math.max(1, (casas[0]?.lado ?? 1) * 0.15);
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / passo));
  let next = path;
  for (let s = 1; s <= steps; s++) {
    const p = { x: from.x + ((to.x - from.x) * s) / steps, y: from.y + ((to.y - from.y) * s) / steps };
    const cell = casaSobDedo(p, casas, next, board, size);
    if (cell >= 0) next = arrastarPara(next, cell, board, size);
  }
  return next;
}
