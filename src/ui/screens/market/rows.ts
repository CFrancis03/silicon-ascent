// Segment table rows (docs/specs/market-ui.md §5.3): everything the table, the headline and the detail header need,
// computed once per tick from the selectors. Pure.
import { categoryInEra, isLiveStage } from '../../../sim';
import type { GameState, MarketHistorySeries, SegmentSummary, SegmentView } from '../../../sim';
import { fmtPct } from '../../format';
import { computeBadges } from './badges';
import type { BadgeResult } from './badges';
import { MUI } from './constants';
import { latest, shareAt, tail } from './history';
import { gameData } from '../../../data';

export interface OwnerShare {
  id: string;
  name: string;
  share: number;
  isYou: boolean;
}

export interface Pip {
  productId: string;
  name: string;
  pool: string;
  poolShare: number;
}

export interface SegRow {
  id: string;
  name: string;
  /** Position in gameData.segments (the stable tie-break). */
  order: number;
  size: number;
  weeklySpend: number;
  growth: number;
  targetable: boolean;
  buildable: boolean;
  brandTrack: 'consumer' | 'enterprise';
  priceSensitivity: number;
  myShare: number;
  share13: number | null;
  /** myShare − share13. */
  delta: number | null;
  /** Your share over the last sparkWeeks samples. */
  spark: number[];
  /** Largest rival share. */
  top: number;
  youFirst: boolean;
  /** Your 1-based place among owners with sales (null if you have no share). */
  youRank: number | null;
  leader: OwnerShare | null;
  /** Owners with at least 1% share, largest first. */
  owners: OwnerShare[];
  yours: Pip[];
  badge: BadgeResult;
  /** Size change over the last 52 weeks (null with a shorter history). */
  size52: number | null;
  /** Your revenue in the segment, $/week (null without history). */
  revenue: number | null;
  summary: SegmentSummary;
}

/** Share text: "—" for 0, "<1%" below 0.5%, else whole percent. */
export function fmtShare(s: number): string {
  if (s <= 0) return '—';
  if (s < 0.005) return '<1%';
  return fmtPct(s, 0);
}

/** "+21%" / "-4%". */
export function fmtGrowth(g: number): string {
  const p = Math.round(g * 100);
  return `${p >= 0 ? '+' : '-'}${String(Math.abs(p))}%`;
}

/** Signed share change in points: "+4 pts". */
export function fmtPts(d: number): string {
  const p = Math.round(d * 100);
  return `${p >= 0 ? '+' : '-'}${String(Math.abs(p))} pts`;
}

export function buildRows(game: GameState, overview: readonly SegmentSummary[], views: ReadonlyMap<string, SegmentView>, hist: Readonly<Record<string, MarketHistorySeries>>): SegRow[] {
  const order = new Map(gameData.segments.map((s, i) => [s.id, i]));
  const cats = new Map(gameData.categories.map((c) => [c.id, c]));
  const unlockedCats = new Set(game.research.unlocked.categories);
  const era = game.world.era;
  const rows: SegRow[] = overview.map((s) => {
    const h = hist[s.id];
    const view = views.get(s.id);
    const owners: OwnerShare[] = s.ownerShares
      .filter((o) => o.share >= 0.01 || o.ownerId === 'player')
      .map((o) => ({ id: o.ownerId, name: o.ownerName, share: o.share, isYou: o.ownerId === 'player' }));
    const mine = s.ownerShares.find((o) => o.ownerId === 'player')?.share ?? 0;
    const rivals = s.ownerShares.filter((o) => o.ownerId !== 'player');
    const top = rivals[0]?.share ?? 0;
    const first = s.ownerShares[0];
    const leader: OwnerShare | null = first && first.share > 0 ? { id: first.ownerId, name: first.ownerName, share: first.share, isYou: first.ownerId === 'player' } : null;
    const share13 = shareAt(h, 'player', MUI.trendWeeks);
    const youRank = mine > 0 ? s.ownerShares.filter((o) => o.share > mine).length + 1 : null;
    const yours: Pip[] = [];
    for (const p of game.products) {
      if (!isLiveStage(p.stage)) continue;
      const share = p.last.shareBySegment[s.id] ?? 0;
      if (p.targetSegmentId !== s.id && share < MUI.productInSegmentMinShare) continue;
      yours.push({ productId: p.id, name: p.name, pool: cats.get(p.categoryId)?.name ?? p.categoryId, poolShare: share });
    }
    const buildable =
      s.targetable &&
      (view?.cats ?? []).some((id) => {
        const c = cats.get(id);
        return c !== undefined && unlockedCats.has(id) && categoryInEra(c, era);
      });
    const sizes = h?.size ?? [];
    const ticks = h?.ticks ?? [];
    let size52: number | null = null;
    if (ticks.length > 0 && sizes.length === ticks.length) {
      const target = (ticks[ticks.length - 1] as number) - 52;
      let at = -1;
      for (let i = ticks.length - 1; i >= 0; i--) {
        if ((ticks[i] as number) <= target) {
          at = i;
          break;
        }
      }
      const then = at >= 0 ? (sizes[at] as number) : 0;
      if (at >= 0 && then > 0) size52 = (sizes[sizes.length - 1] as number) / then - 1;
    }
    return {
      id: s.id,
      name: s.name,
      order: order.get(s.id) ?? 0,
      size: s.size,
      weeklySpend: s.weeklySpend,
      growth: s.growth,
      targetable: s.targetable,
      buildable,
      brandTrack: s.brandTrack,
      priceSensitivity: s.priceSensitivity,
      myShare: mine,
      share13,
      delta: share13 === null ? null : mine - share13,
      spark: tail(h?.shares.player ?? [], MUI.sparkWeeks),
      top,
      youFirst: first?.ownerId === 'player' && mine > 0,
      youRank,
      leader,
      owners,
      yours,
      badge: { kind: null, headroom: null, delta: null },
      size52,
      revenue: latest(h?.playerRevenue),
      summary: s,
    };
  });
  const badges = computeBadges(rows);
  for (const r of rows) r.badge = badges.get(r.id) ?? r.badge;
  return rows;
}

/** Display order: Size descending (data order breaks ties), locked rows last. */
export function defaultOrder(rows: readonly SegRow[]): SegRow[] {
  return [...rows].sort((a, b) => Number(!a.targetable) - Number(!b.targetable) || b.size - a.size || a.order - b.order);
}

/** The row selected when the screen opens: first (in display order) with Losing ground, then Opportunity, then Leader; else the first. */
export function defaultSelection(display: readonly SegRow[]): string | null {
  for (const kind of ['losing', 'opportunity', 'leader'] as const) {
    const hit = display.find((r) => r.badge.kind === kind);
    if (hit) return hit.id;
  }
  return display[0]?.id ?? null;
}
