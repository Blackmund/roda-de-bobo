import React from 'react';
import type { Player } from '../../types/game';
import { PlayerMark } from '../../components/rdb/PlayerMark';
import type { VictoryEntry, VictoryModel } from './victoryModel';
import { LINEUP_MAX, bodyUrl, lineupOrder, poseFor, type VictoryPose } from './lineup';

/**
 * Escalacao da vitoria: todo mundo de corpo inteiro numa fileira, campeao no meio e maior,
 * os outros abrindo para os lados na ordem do placar (2º a esquerda, 3º a direita...).
 * Cada um tem a sua carta embaixo. Os bonecos do kit tem corpo proprio (public/avatars/corpo);
 * quem usa outro avatar, ou as iniciais, entra com o retrato redondo sobre o corpo do programa.
 */

const Figure: React.FC<{ player: Player; pose: VictoryPose }> = ({ player, pose }) => {
  const own = bodyUrl(player.avatar);
  if (own) return <img className="vic-fig-img" src={`${own}#${pose}`} alt="" draggable={false} />;
  return (
    <span className="vic-fig-generic">
      <img className="vic-fig-img" src={`/avatars/corpo/_corpo.svg#${pose}`} alt="" draggable={false} />
      <PlayerMark p={player} className="vic-fig-head" />
    </span>
  );
};

const Slot: React.FC<{ entry: VictoryEntry; pose: VictoryPose; unit: string; highlight?: string }> = ({ entry, pose, unit, highlight }) => {
  const members = entry.members.length > 0 ? entry.members.slice(0, 3) : [{ id: entry.id, name: entry.name } as Player];
  const extra = entry.members.length - members.length;
  const sub = highlight || (entry.members.length > 1 ? entry.members.map((m) => m.name).join(' & ') : '');
  return (
    <li
      className={`vic-slot${entry.isWinner ? ' is-winner' : ''}`}
      data-testid={`vic-rank-row-${entry.id}`}
      data-winner={entry.isWinner ? 'true' : 'false'}
      data-rank={entry.rank}
    >
      <div className={`vic-figs n${members.length}`} data-vi="fig" data-vi-hide="">
        {members.map((m) => (
          <span key={m.id} className="vic-fig">
            <Figure player={m} pose={pose} />
          </span>
        ))}
        {extra > 0 && <span className="vic-figs-more">+{extra}</span>}
      </div>
      <div className="vic-tag" data-vi="tag" data-vi-hide="">
        <span className="vic-tag-pos" aria-label={`${entry.rank}º lugar`}>
          {entry.rank}º
        </span>
        <span className="vic-tag-name">{entry.name}</span>
        {sub && <span className="vic-tag-sub">{sub}</span>}
        <span className="vic-tag-pts">
          {entry.note && <small className="vic-tag-note">{entry.note}</small>}
          <b data-final={entry.score}>{entry.score}</b>
          <small>{unit}</small>
        </span>
      </div>
    </li>
  );
};

/** `highlight`: frase curta do campeao ("3 cravadas"), so quando ha um campeao so. */
export const VictoryLineup: React.FC<{ model: VictoryModel; highlight?: string }> = ({ model, highlight }) => {
  const ranked = model.ranking;
  const shown = ranked.length > LINEUP_MAX ? ranked.slice(0, LINEUP_MAX - 1) : ranked;
  const rest = ranked.slice(shown.length);
  const lastRank = ranked.length ? ranked[ranked.length - 1].rank : 0;
  const order = lineupOrder(shown);
  const n = order.length + (rest.length ? 1 : 0);
  const style = { '--vic-n': n } as React.CSSProperties;
  return (
    <ol className="vic-lineup" style={style} aria-label="Placar final" data-testid="gameover-winner-centerpiece">
      {order.map((e) => (
        <Slot
          key={e.id}
          entry={e}
          pose={poseFor(e, ranked.length, lastRank)}
          unit={model.unit}
          highlight={e.isWinner && !model.tie ? highlight : undefined}
        />
      ))}
      {rest.length > 0 && (
        <li className="vic-slot vic-slot--rest" data-vi="tag" data-vi-hide="">
          <ul className="vic-rest">
            {rest.map((e) => (
              <li key={e.id} data-testid={`vic-rank-row-${e.id}`}>
                <span>{e.rank}º</span> {e.name} <b data-final={e.score}>{e.score}</b>
              </li>
            ))}
          </ul>
        </li>
      )}
    </ol>
  );
};
