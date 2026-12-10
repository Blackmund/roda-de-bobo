/**
 * Salas cujo código nasceu neste aparelho. É isto, e não o `hostId` que circula com a sala, que diz quem é o dono:
 * quem digita o código de outra pessoa nunca entra nesta lista.
 */
const ACTIVE = 'rb_active_host_room_code';
const CREATED = 'rb_created_room_codes';
const KEEP = 20;
/** Vale também com o armazenamento bloqueado, enquanto a página estiver aberta. */
const memory = new Set<string>();

function createdCodes(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(CREATED) || '[]');
    return Array.isArray(saved) ? saved.filter((code): code is string => typeof code === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberOwnRoom(roomCode: string): void {
  const code = roomCode.toUpperCase();
  memory.add(code);
  try {
    localStorage.setItem(ACTIVE, code);
    localStorage.setItem(CREATED, JSON.stringify([code, ...createdCodes().filter((item) => item !== code)].slice(0, KEEP)));
  } catch {
    // Armazenamento cheio ou bloqueado: fica só na memória.
  }
}

export function isOwnRoom(roomCode: string): boolean {
  const code = roomCode.toUpperCase();
  if (memory.has(code)) return true;
  try {
    return localStorage.getItem(ACTIVE)?.toUpperCase() === code || createdCodes().includes(code);
  } catch {
    return false;
  }
}

export const forgetOwnRoomsInMemory = () => memory.clear();
