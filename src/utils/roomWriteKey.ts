const storageKey = 'rb_room_write_key';
let cachedKey: string | undefined;

/** Credencial do navegador para publicar estado completo no servidor local. */
export function roomWriteKey(): string {
  if (cachedKey) return cachedKey;
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) return (cachedKey = saved);
  } catch {
    // O navegador pode bloquear o armazenamento.
  }
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  cachedKey = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(storageKey, cachedKey);
  } catch {
    // A credencial continua disponível nesta aba.
  }
  return cachedKey;
}
