// Position-change markers for the Rivals list (UI-side, deterministic): compares the list now with the order the
// player last saw and names the main cause from the threat parts (or the sorted figure).
import { ALERTS } from '../../data/balance';
import type { RivalSortKey, RivalView } from '../../sim';
import { fmtMoney } from '../format';

export interface RivalSnapshotRow {
  id: string;
  status: RivalView['status'];
  score: number;
  overlap: number;
  grudge: number;
  hostility: number;
  valuation: number;
  revenue: number;
}

export interface RivalSnapshot {
  tick: number;
  sort: RivalSortKey;
  /** Ids in list order. */
  order: string[];
  rows: Record<string, RivalSnapshotRow>;
}

export interface RivalMarker {
  dir: 'up' | 'down';
  from: number;
  to: number;
  /** Tick the move was noticed. */
  tick: number;
  cause: string;
}

export function snapshotOf(list: readonly RivalView[], sort: RivalSortKey, tick: number): RivalSnapshot {
  const rows: Record<string, RivalSnapshotRow> = {};
  for (const r of list) {
    rows[r.id] = {
      id: r.id,
      status: r.status,
      score: r.threat.score,
      overlap: r.threat.overlap,
      grudge: r.threat.grudge,
      hostility: r.threat.hostility,
      valuation: r.valuation,
      revenue: r.revenue,
    };
  }
  return { tick, sort, order: list.map((r) => r.id), rows };
}

interface PoachNote {
  rivalId: string;
  tick: number;
}

function causeOf(
  prev: RivalSnapshotRow | undefined,
  cur: RivalSnapshotRow,
  sort: RivalSortKey,
  name: string,
  riser: string | null,
  poach: PoachNote | null,
  dir: 'up' | 'down',
): string {
  if (prev && prev.status === 'active' && cur.status !== 'active') return 'went out of business or was acquired';
  if (!prev) return 'new in the list';
  const min = ALERTS.rivals.causeMin;
  if (sort === 'value' && Math.abs(cur.valuation - prev.valuation) > 0) {
    return `value ${fmtMoney(prev.valuation)} to ${fmtMoney(cur.valuation)}`;
  }
  if (sort === 'revenue' && Math.abs(cur.revenue - prev.revenue) > 0) {
    return `revenue ${fmtMoney(prev.revenue)}/wk to ${fmtMoney(cur.revenue)}/wk`;
  }
  if (sort === 'threat') {
    const parts: [string, number][] = [
      ['grudge', cur.grudge - prev.grudge],
      ['overlap with your products', cur.overlap - prev.overlap],
      ['archetype hostility', cur.hostility - prev.hostility],
    ];
    parts.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const top = parts[0];
    if (top && Math.abs(top[1]) >= min) {
      const sign = top[1] > 0 ? '+' : '-';
      const why =
        top[0] === 'grudge' && top[1] > 0 && poach && poach.rivalId === cur.id
          ? ' (you poached their staff)'
          : top[0] === 'grudge' && top[1] > 0
            ? ' (their grudge grew after something you did)'
            : '';
      return `threat ${sign}${Math.abs(top[1]).toFixed(2)} from ${top[0]}${why}`;
    }
  }
  if (dir === 'down' && riser) return `overtaken by ${riser}`;
  if (dir === 'up') return 'a rival above it fell';
  return sort === 'name' ? `alphabetical order changed (${name})` : 'other rivals changed more';
}

/**
 * Markers for rows whose position differs from the last-seen order. Existing markers survive until they expire
 * (ALERTS.rivals.markerWeeks) unless the row moved again. Returns null when nothing changed.
 */
export function diffOrder(
  seen: RivalSnapshot | null,
  list: readonly RivalView[],
  sort: RivalSortKey,
  tick: number,
  existing: Record<string, RivalMarker>,
  poach: PoachNote | null,
): Record<string, RivalMarker> {
  const next: Record<string, RivalMarker> = {};
  for (const id in existing) {
    const m = existing[id];
    if (m && tick - m.tick < ALERTS.rivals.markerWeeks) next[id] = m;
  }
  if (!seen || seen.sort !== sort) return next;
  const cur = snapshotOf(list, sort, tick);
  let best = { id: null as string | null, gain: 0 };
  for (let i = 0; i < cur.order.length; i++) {
    const id = cur.order[i] as string;
    const was = seen.order.indexOf(id);
    if (was >= 0 && was - i > best.gain) best = { id, gain: was - i };
  }
  const riser = best.id ? (list.find((r) => r.id === best.id)?.name ?? null) : null;
  for (let i = 0; i < cur.order.length; i++) {
    const id = cur.order[i] as string;
    const was = seen.order.indexOf(id);
    if (was < 0 || was === i) continue;
    const row = cur.rows[id] as RivalSnapshotRow;
    const dir = i < was ? 'up' : 'down';
    const name = list.find((r) => r.id === id)?.name ?? id;
    next[id] = { dir, from: was + 1, to: i + 1, tick, cause: causeOf(seen.rows[id], row, sort, name, id === best.id ? null : riser, poach, dir) };
  }
  return next;
}
