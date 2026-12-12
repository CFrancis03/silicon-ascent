// segmentDetail (docs/specs/market-ui.md §6): one segment's pools, your best product against the best rival
// product in a pool, the log share gap split into terms, and how to get into a locked segment. Pure read.
import { runDifficulty } from './easeIn';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { buildMarketView, poolBreakdown } from './market';
import type { UtilityParts } from './market';
import { effectivePrice, eraAt, categoryInEra } from './products';
import type { SelectorCtx } from './productSelectors';
import { pathToTarget } from './selectors';
import type { GameState } from './types';

export type GapTerm = 'features' | 'quality' | 'brand' | 'price' | 'freshness' | 'platform' | 'sales' | 'offTarget' | 'ads' | 'awareness' | 'capacity';

export interface ProductCompare {
  productId: string;
  name: string;
  ownerId: string;
  ownerName: string;
  /** Model share in the pool this tick (poolBreakdown). */
  poolShare: number;
  /** Obsolescence-adjusted feature scores, FEATURE_DIMS order. */
  dims: readonly number[];
  quality: number;
  effPrice: number;
  refPrice: number;
  awareness: number;
  freshness: number;
  fill: number;
  parts: UtilityParts;
}

export interface SegmentDetail {
  segmentId: string;
  targetable: boolean;
  buildable: boolean;
  pools: { categoryId: string; name: string; weeklySpend: number; mix: number; buildable: boolean; hasMine: boolean }[];
  poolId: string | null;
  /** Best dims[d] in the pool (bar scaling). */
  poolMaxDims: number[];
  mine: ProductCompare | null;
  rival: ProductCompare | null;
  /** Most negative first; [] if mine or rival is null. */
  gap: { term: GapTerm; value: number }[];
  /** "How to get in", at most 2 entries. */
  unlock: { nodeId: string; name: string; categoryId: string | null }[];
}

const EPS = 1e-9;
/** Numerical guard for the capacity term's log when a seller's fill is 0 (display decomposition only, not a tuning knob). */
const FILL_LOG_FLOOR = 0.01;
const MAX_UNLOCK = 2;

export function segmentDetail(state: GameState, segmentId: string, poolId: string | null, ctx?: SelectorCtx): SegmentDetail {
  const c = ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
  const K = c.balance.market;
  const W = c.balance.time.weeksPerYear;
  const view = buildMarketView(state, c.data, c.balance);
  const seg = view.segmentById.get(segmentId);
  const empty: SegmentDetail = {
    segmentId,
    targetable: false,
    buildable: false,
    pools: [],
    poolId: null,
    poolMaxDims: [],
    mine: null,
    rival: null,
    gap: [],
    unlock: [],
  };
  if (!seg) return empty;
  const unlocked = state.research.unlocked;
  const targetable = !seg.requiresUnlock || unlocked.segments.includes(seg.id);
  const pools = seg.cats.map((id) => {
    const cat = view.index.categories.get(id);
    const buildable = cat !== undefined && unlocked.categories.includes(id) && categoryInEra(cat, state.world.era);
    const hasMine = (view.byCategory.get(id) ?? []).some((e) => e.isPlayer && e.sellable);
    return { categoryId: id, name: cat?.name ?? id, weeklySpend: (seg.size * (seg.mix[id] ?? 0)) / W, mix: seg.mix[id] ?? 0, buildable, hasMine };
  }).sort((a, b) => b.mix - a.mix);
  const buildable = targetable && pools.some((p) => p.buildable);

  const known = poolId !== null && pools.some((p) => p.categoryId === poolId);
  const chosen = known
    ? poolId
    : (pools.find((p) => p.hasMine)?.categoryId ?? pools.find((p) => p.buildable)?.categoryId ?? pools[0]?.categoryId ?? null);

  const out: SegmentDetail = { ...empty, targetable, buildable, pools, poolId: chosen };

  if (chosen !== null) {
    const pb = poolBreakdown(view, seg, chosen, c.balance);
    const compare = (k: number): ProductCompare => {
      const e = pb.entries[k];
      if (!e) throw new Error('segmentDetail: entry out of range');
      const fill = e.isPlayer
        ? (state.products[e.productIdx]?.last.fill ?? 1)
        : (state.rivals[e.owner.rivalIdx]?.products[e.productIdx]?.last.fill ?? 1);
      return {
        productId: e.id,
        name: e.name,
        ownerId: e.owner.id,
        ownerName: e.owner.name,
        poolShare: pb.shares[k] ?? 0,
        dims: e.dims,
        quality: e.quality,
        effPrice: effectivePrice(e.model, e.price, K),
        refPrice: eraAt(e.cat.refPrice, state.world.era),
        awareness: e.awareness,
        freshness: e.freshness,
        fill,
        parts: pb.parts[k] as UtilityParts,
      };
    };
    let bestMine = -1;
    let bestRival = -1;
    pb.entries.forEach((e, k) => {
      const s = pb.shares[k] ?? 0;
      if (e.isPlayer) {
        if (bestMine < 0 || s > (pb.shares[bestMine] ?? 0)) bestMine = k;
      } else if (bestRival < 0 || s > (pb.shares[bestRival] ?? 0)) bestRival = k;
    });
    const maxDims: number[] = [];
    for (const e of pb.entries) e.dims.forEach((v, d) => (maxDims[d] = Math.max(maxDims[d] ?? 0, v)));
    out.poolMaxDims = maxDims;
    if (bestMine >= 0) out.mine = compare(bestMine);
    if (bestRival >= 0) out.rival = compare(bestRival);
    if (out.mine && out.rival) {
      const m = out.mine;
      const r = out.rival;
      const platform = (p: UtilityParts): number => p.network + p.ecosystem + p.host;
      const gap: { term: GapTerm; value: number }[] = [
        { term: 'features', value: m.parts.feature - r.parts.feature },
        { term: 'quality', value: m.parts.quality - r.parts.quality },
        { term: 'brand', value: m.parts.brand - r.parts.brand },
        { term: 'price', value: m.parts.price - r.parts.price },
        { term: 'freshness', value: m.parts.fresh - r.parts.fresh },
        { term: 'platform', value: platform(m.parts) - platform(r.parts) },
        { term: 'sales', value: m.parts.sales - r.parts.sales },
        { term: 'offTarget', value: m.parts.offTarget - r.parts.offTarget },
        { term: 'ads', value: m.parts.ads - r.parts.ads },
        { term: 'awareness', value: Math.log(Math.max(m.awareness, EPS) / Math.max(r.awareness, EPS)) },
        { term: 'capacity', value: Math.log(Math.max(m.fill, FILL_LOG_FLOOR) / Math.max(r.fill, FILL_LOG_FLOOR)) },
      ];
      out.gap = gap.sort((a, b) => a.value - b.value);
    }
  }

  // How to get in.
  if (!targetable) {
    const node = c.data.techTree.find((n) => n.effects.some((e) => e.kind === 'unlockSegment' && e.segmentId === seg.id));
    if (node) out.unlock = [{ nodeId: node.id, name: node.name, categoryId: null }];
  } else if (!buildable) {
    const need = pools.filter((p) => !p.buildable && !unlocked.categories.includes(p.categoryId));
    const picks: SegmentDetail['unlock'] = [];
    for (const p of need) {
      let best: { id: string; name: string; cost: number } | null = null;
      for (const n of c.data.techTree) {
        if (!n.effects.some((e) => e.kind === 'unlockCategory' && e.categoryId === p.categoryId)) continue;
        const path = pathToTarget(state, n.id, c.data, c.balance, c.diff);
        if (!path.reachable) continue;
        if (best === null || path.totalCost < best.cost) best = { id: n.id, name: n.name, cost: path.totalCost };
      }
      if (best) picks.push({ nodeId: best.id, name: best.name, categoryId: p.categoryId });
      if (picks.length >= MAX_UNLOCK) break;
    }
    out.unlock = picks;
  }
  return out;
}
