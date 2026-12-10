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
const byId = new Map(AVATAR_ILLUSTRATIONS.map((avatar) => [avatar.id, avatar]));

export function getAvatarIllustration(value: unknown): Illustration | undefined {
  return typeof value === 'string' ? byId.get(value) : undefined;
}

export function avatarImageUrl(avatar: Illustration): string {
  return `/avatars/${avatar.id}.webp`;
}
