// Pure model of the share chart (docs/specs/market-ui.md §5.5 item 4): which samples and lines it draws.
import type { MarketHistorySeries } from '../../../sim';
import { seriesColor } from '../../components/chartLogic';
import type { TrendSeries } from '../../components/TrendChart';
import { MUI } from './constants';
import { latest } from './history';
import type { ChartRange } from './uiStore';

export interface ChartOwner {
  id: string;
  name: string;
  /** Stable palette slot (index of the rival in the run). */
  slot: number;
  archetype?: string;
}

export interface ChartEra {
  era: number;
  tick: number;
  name: string;
}

export interface ChartModel {
  from: number;
  ticks: number[];
  series: TrendSeries[];
  markers: number[];
  markerNames: Map<number, string>;
  /** Newest value of You and of the leader (null when you lead or there is no data). */
  you: number | null;
  leader: { id: string; archetype: string | null; name: string; share: number } | null;
}

/** Pure: which samples and lines the chart draws. */
export function chartModel(hist: MarketHistorySeries, owners: readonly ChartOwner[], eras: readonly ChartEra[], range: ChartRange): ChartModel {
  const n = hist.ticks.length;
  const from = range === 'recent' ? Math.max(0, n - MUI.chartRecentWeeks) : 0;
  const ticks = hist.ticks.slice(from);
  const nameOf = new Map(owners.map((o) => [o.id, o]));
  const rivalIds = Object.keys(hist.shares).filter((id) => id !== 'player');
  const now = (id: string): number => latest(hist.shares[id]) ?? 0;
  const ranked = rivalIds.sort((a, b) => now(b) - now(a) || a.localeCompare(b));
  const shown = ranked.slice(0, MUI.chartMaxRivals);
  const rest = ranked.slice(MUI.chartMaxRivals);
  const series: TrendSeries[] = [{ id: 'player', label: 'You', values: (hist.shares.player ?? new Array<number>(n).fill(0)).slice(from), color: 'var(--accent)', width: 3 }];
  for (const id of shown) {
    const o = nameOf.get(id);
    series.push({ id, label: o?.name ?? id, values: (hist.shares[id] as number[]).slice(from), color: seriesColor(o?.slot ?? 0), ...(o?.archetype ? { logo: { id, archetype: o.archetype } } : {}) });
  }
  if (rest.length > 0) {
    const sum = ticks.map((_, i) => rest.reduce((a, id) => a + ((hist.shares[id] as number[])[from + i] ?? 0), 0));
    series.push({ id: 'others', label: 'Others', values: sum, color: 'var(--muted)' });
  }
  const markers: number[] = [];
  const markerNames = new Map<number, string>();
  for (const e of eras) {
    if (e.tick <= (ticks[0] ?? 0)) continue;
    const at = ticks.findIndex((t) => t >= e.tick);
    if (at > 0) {
      markers.push(at);
      markerNames.set(at, e.name);
    }
  }
  const you = latest(hist.shares.player);
  const top = ranked[0];
  const topShare = top === undefined ? 0 : now(top);
  const leader = top !== undefined && topShare > (you ?? 0) ? { id: top, archetype: nameOf.get(top)?.archetype ?? null, name: nameOf.get(top)?.name ?? top, share: topShare } : null;
  return { from, ticks, series, markers, markerNames, you, leader };
}

