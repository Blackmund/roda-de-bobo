/**
 * Memória curta da IA dentro de uma rodada: o que ela já chutou, para não repetir o mesmo palpite errado (o estado
 * dos jogos guarda só a última fala). Fica limitada para não crescer numa sessão longa.
 */
const tried = new Map<string, Set<string>>();
const LIMIT = 300;
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function triedBy(key: string): Set<string> {
  return tried.get(key) || new Set();
}

export function rememberTry(key: string, text: string): void {
  const set = tried.get(key) || new Set<string>();
  set.add(fold(text));
  tried.delete(key);
  tried.set(key, set);
  while (tried.size > LIMIT) tried.delete(tried.keys().next().value as string);
}

/** Primeira opção ainda não tentada (na ordem dada). */
export function untried<T extends string>(key: string, options: T[]): T[] {
  const seen = triedBy(key);
  return options.filter((option) => !seen.has(fold(option)));
}

export function resetBotMemory(): void {
  tried.clear();
}
