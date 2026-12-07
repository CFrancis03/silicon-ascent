import type { NodeStatus } from './model';
import type { Shape, TreePlaced } from './treeLayout';

/** Render counters for the performance tests (a commit of a badge bumps `badgeRenders`). */
export const treePerf = { badgeRenders: 0, litRenders: 0, staticRenders: 0, edgeRenders: 0 };

export const STATUS_LABEL: Record<NodeStatus, string> = {
  owned: 'owned',
  researching: 'researching',
  available: 'available',
  locked: 'locked',
  doctrineLocked: 'locked out by doctrine',
};
export const DISCIPLINE_LABEL = { hardware: 'Hardware', software: 'Software', networking: 'Networking', data: 'Data/AI', design: 'Design' } as const;
export const DISC_CLASS = { hardware: 'tt-d-hardware', software: 'tt-d-software', networking: 'tt-d-networking', data: 'tt-d-data', design: 'tt-d-design' } as const;

function star(): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 28 : 13.5;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(28 + r * Math.cos(a)).toFixed(2)},${(29 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}
/** Outlines on a 56-unit box; each starts at the top and runs clockwise so the progress ring fills clockwise. */
export const SHAPE_D: Record<Shape, string> = {
  circle: 'M28 6 a22 22 0 1 1 0 44 a22 22 0 1 1 0 -44 Z',
  square: 'M28 8 H38 a10 10 0 0 1 10 10 V38 a10 10 0 0 1 -10 10 H18 a10 10 0 0 1 -10 -10 V18 a10 10 0 0 1 10 -10 Z',
  diamond: 'M28 6 L50 28 L28 50 L6 28 Z',
  star: star(),
};

export function badgeLabel(p: TreePlaced, status: NodeStatus, pct: number, queuePos: number, cost: string, reason: string | null): string {
  const n = p.node;
  return `${n.name}, ${n.type}, ${DISCIPLINE_LABEL[n.discipline]}, era ${String(n.era)}, ${STATUS_LABEL[status]}${status === 'researching' ? ` ${String(pct)}%` : ''}${
    queuePos > 0 ? `, queued ${String(queuePos)}` : ''
  }${status === 'owned' ? '' : `, cost ${cost} RP`}${p.foreign.length > 0 ? `, also requires ${[...new Set(p.foreign)].map((d) => DISCIPLINE_LABEL[d]).join(' and ')} techs` : ''}${reason ? `. ${reason}` : ''}`;
}

