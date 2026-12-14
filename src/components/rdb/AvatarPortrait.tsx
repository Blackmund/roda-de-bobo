import { useEffect, useRef, useState } from 'react';
import { avatarImageUrl, getAvatarIllustration, type AvatarFormat } from '../../utils/avatarCatalog';
import { observeAvatar } from './avatarVisibility';

type PortraitProps = {
  avatar: string;
  fallback: string;
  priority?: number;
};

export function AvatarPortrait({ avatar, fallback, priority = 0 }: PortraitProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [format, setFormat] = useState<AvatarFormat>();
  const [failures, setFailures] = useState<AvatarFormat[]>([]);
  const illustration = getAvatarIllustration(avatar);
  const staticOnly = avatar.startsWith('static:');

  useEffect(() => {
    if (!ref.current) return;
    return observeAvatar(ref.current, priority, staticOnly, setFormat);
  }, [priority, staticOnly]);

  const display = format === 'animated' && failures.includes('animated') ? 'static' : format;
  const src = illustration && display && !failures.includes(display) ? avatarImageUrl(illustration, display) : undefined;

  return (
    <span ref={ref} className="rdb-avatar-portrait" data-avatar-format={src ? display : undefined}>
      {src && display ? (
        <img key={src} src={src} alt="" decoding="async" onError={() => setFailures((current) => [...current, display])} />
      ) : <span>{fallback}</span>}
    </span>
  );
}
