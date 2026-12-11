/**
 * Página aberta antes de uma publicação: os arquivos de código que ela conhece já não existem. Recarrega uma vez para
 * pegar a versão nova. A sala, o lugar e o avatar voltam pelo endereço e pelo que ficou guardado no aparelho.
 */
const KEY = 'rdb:recarregou-por-versao';
/** Uma segunda falha nesse intervalo não recarrega de novo: segue para a tela de erro, sem laço. */
const QUIET_MS = 60000;

const CHUNK_ERROR = /dynamically imported module|Importing a module script failed|error loading dynamically imported|Unable to preload CSS|Failed to fetch module|Loading (CSS )?chunk/i;

export function isStaleBuildError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return CHUNK_ERROR.test(message);
}

/** Recarrega se ainda não recarregou há pouco por isso. Devolve se vai recarregar. */
export function reloadForNewVersion(now = Date.now(), reload = () => window.location.reload()): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (now - last < QUIET_MS) return false;
    sessionStorage.setItem(KEY, String(now));
  } catch {
    // Sem armazenamento não há como saber se já recarregou: não arrisca um laço.
    return false;
  }
  reload();
  return true;
}

export function installStaleBuildReload(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForNewVersion()) event.preventDefault();
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (isStaleBuildError(event.reason) && reloadForNewVersion()) event.preventDefault();
  });
}
