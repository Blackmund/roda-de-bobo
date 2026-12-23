import illustrations from './avatarIllustrations.json';

export const DEFAULT_AVATAR = 'initials';

export const AVATAR_CATEGORIES = [
  { id: 'bancada', name: 'Bancada' },
  { id: 'resenha', name: 'Resenha' },
  { id: 'arquibancada', name: 'Arquibancada' },
  { id: 'mascotes', name: 'Mascotes' },
  { id: 'cinema', name: 'Cinema clássico' },
  // Coleção "bonecos", gerada por scripts/avatares-bonecos
  { id: 'bonecos-jogos', name: 'Bonecos dos jogos' },
  { id: 'bonecos-bancada', name: 'Bonecos da bancada' },
  { id: 'bonecos-bichos', name: 'Bonecos bichos' },
  { id: 'bonecos-resenha', name: 'Bonecos da resenha' }
] as const;

export type AvatarCategory = typeof AVATAR_CATEGORIES[number]['id'];
type Illustration = { id: string; name: string; category: AvatarCategory };
export type AvatarFormat = 'animated' | 'static';

// Os IDs são gravados na sala. Renomeie os rótulos sem alterar os IDs.
export const AVATAR_ILLUSTRATIONS = illustrations as Illustration[];
const byId = new Map(AVATAR_ILLUSTRATIONS.map((avatar) => [avatar.id, avatar]));

export function getAvatarIllustration(value: unknown): Illustration | undefined {
  if (typeof value !== 'string') return undefined;
  return byId.get(value.startsWith('static:') ? value.slice('static:'.length) : value);
}

export function avatarImageUrl(avatar: Illustration, format: AvatarFormat = 'animated'): string {
  return format === 'static' ? `/avatars/static/${avatar.id}.webp` : `/avatars/${avatar.id}.svg`;
}
