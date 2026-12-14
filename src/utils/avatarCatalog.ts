import illustrations from './avatarIllustrations.json';

export const DEFAULT_AVATAR = 'initials';

export const AVATAR_CATEGORIES = [
  { id: 'bancada', name: 'Bancada' },
  { id: 'resenha', name: 'Resenha' },
  { id: 'arquibancada', name: 'Arquibancada' },
  { id: 'mascotes', name: 'Mascotes' },
  { id: 'cinema', name: 'Cinema clássico' }
] as const;

export type AvatarCategory = typeof AVATAR_CATEGORIES[number]['id'];
type Illustration = { id: string; name: string; category: AvatarCategory };

// Os IDs são gravados na sala. Renomeie os rótulos sem alterar os IDs.
export const AVATAR_ILLUSTRATIONS = illustrations as Illustration[];
export type AvatarFormat = 'animated' | 'static';
type AvatarChoice = Illustration & { format: AvatarFormat; value: string };

// Os IDs existentes continuam apontando para a versão animada. A sala guarda só a chave da escolha.
export function avatarValue(id: string, format: AvatarFormat): string {
  return format === 'static' && id !== DEFAULT_AVATAR ? `static:${id}` : id;
}

const choices = new Map<string, AvatarChoice>();
for (const item of AVATAR_ILLUSTRATIONS) {
  for (const format of ['animated', 'static'] as const) {
    const value = avatarValue(item.id, format);
    choices.set(value, { ...item, format, value });
  }
}

export function getAvatarIllustration(value: unknown): AvatarChoice | undefined {
  return typeof value === 'string' ? choices.get(value) : undefined;
}

export function avatarImageUrl(avatar: Illustration & { format?: AvatarFormat }): string {
  return avatar.format === 'static' ? `/avatars/static/${avatar.id}.webp` : `/avatars/${avatar.id}.svg`;
}
