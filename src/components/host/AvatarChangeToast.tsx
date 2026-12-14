import React, { useEffect, useRef, useState } from 'react';
import type { Player } from '../../types/game';
import { avatarChangeMessage } from '../../utils/avatarChoice';
import { PlayerMark } from '../rdb/PlayerMark';

interface Notice {
  key: number;
  player: Pick<Player, 'name' | 'avatar'>;
  text: string;
}

/** Aviso curto na TV quando alguém troca de avatar pelo celular (ou na própria TV). */
export function AvatarChangeToast({ players }: { players: Player[] }) {
  const previous = useRef<Map<string, string | undefined> | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const now = new Map(players.map((p) => [p.id, p.avatar]));
    const before = previous.current;
    previous.current = now;
    if (!before) return;
    const changed = players.find((p) => before.has(p.id) && before.get(p.id) !== p.avatar && p.avatar);
    if (!changed) return;
    setNotice({ key: Date.now(), player: changed, text: avatarChangeMessage(changed.name, changed.avatar) });
  }, [players]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!notice) return null;

  return (
    <div
      key={notice.key}
      role="status"
      data-testid="tv-avatar-change-toast"
      className="pointer-events-none fixed left-1/2 top-20 z-[1200] flex -translate-x-1/2 items-center gap-3 border-2 border-[#0a0b1e] bg-[#17b8b8] py-2 pl-2 pr-5 text-[#0a0b1e] shadow-[6px_6px_0_#0a0b1e]"
    >
      <span className="text-4xl leading-none"><PlayerMark p={notice.player} priority={4} /></span>
      <span className="font-anton text-2xl uppercase tracking-wide">{notice.text}</span>
    </div>
  );
}
