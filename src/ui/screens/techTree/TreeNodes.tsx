import { memo, useEffect } from 'react';
import { eraName } from '../../era';
import { ICON_PATHS } from './icons';
import { LABEL_MAX_W, ROW_GAP } from './treeLayout';
import { DISC_CLASS, SHAPE_D, badgeLabel, treePerf } from './treeShared';
import type { TreePlaced, TreeRoot } from './treeLayout';
import type { NodeStatus } from './model';

export interface BadgeProps {
  p: TreePlaced;
  root: TreeRoot;
  status: NodeStatus;
  pct: number;
  /** 1-based queue position, 0 = not queued. */
  queuePos: number;
  cost: string;
  reason: string | null;
  selected: boolean;
  matched: boolean;
  dimmed: boolean;
  onPath: boolean;
  isTarget: boolean;
  tab: boolean;
}

export const NodeBadge = memo(function NodeBadge(b: BadgeProps) {
  const { p, status } = b;
  useEffect(() => {
    treePerf.badgeRenders++;
  });
  const n = p.node;
  const cls = [
    'tt-node',
    `tt-type-${n.type}`,
    `tt-st-${status}`,
    DISC_CLASS[n.discipline],
    b.selected ? 'is-selected' : '',
    b.matched ? 'is-match' : '',
    b.dimmed ? 'is-dim' : '',
    b.onPath ? 'is-path' : '',
    b.isTarget ? 'is-target' : '',
    b.queuePos > 0 ? 'is-queued' : '',
  ].join(' ');
  const d = SHAPE_D[p.shape];
  const researching = status === 'researching' || (b.pct > 0 && status !== 'owned');
  return (
    <button
      type="button"
      className={cls}
      style={{ left: p.x - LABEL_MAX_W / 2, top: p.y + (b.root === 'bottom' ? ROW_GAP : 0), width: LABEL_MAX_W }}
      aria-label={badgeLabel(p, status, b.pct, b.queuePos, b.cost, b.reason)}
      aria-pressed={b.selected}
      tabIndex={b.tab ? 0 : -1}
      data-node={n.id}
      data-status={status}
    >
      <svg className="tt-shape" width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
        {status === 'available' && <path className="tt-halo" d={d} />}
        <path className="tt-fill" d={d} />
        {researching && <path className="tt-prog" d={d} style={{ fillOpacity: (b.pct / 100) * 0.35 }} />}
        {researching && <path className="tt-ring" d={d} pathLength={100} strokeDasharray={`${String(b.pct)} 100`} />}
        <path className="tt-outline" d={d} />
        <g className="tt-glyph" transform="translate(18 18) scale(0.8333)">
          <path d={ICON_PATHS[p.icon]} />
        </g>
        {status === 'doctrineLocked' && <line className="tt-slash" x1="12" y1="44" x2="44" y2="12" />}
      </svg>
      <span className="tt-label" aria-hidden="true">{n.name}</span>
      {status !== 'owned' && <span className={b.root === 'bottom' ? 'tt-cost' : 'tt-cost tt-cost-top'} aria-hidden="true">{b.cost}</span>}
      {p.foreign.length > 0 && (
        <span className="tt-reqs" aria-hidden="true">
          {p.foreign.map((d, i) => <span key={i} className={`tt-req tt-d-${d}`} />)}
        </span>
      )}
      {b.queuePos > 0 && <span className="tt-qchip" aria-hidden="true">{b.queuePos}</span>}
      {n.type === 'moonshot' && <span className="tt-era-tag" aria-hidden="true">{`E${String(n.era)} ${eraName(n.era)}`}</span>}
    </button>
  );
});
