// M39 B1 (m39-living-market.md §B, market.md §5 step 4): the world's state of the art. Every pool's feature reference
// is bounded below by `K.frontier.frac × F_front(s, c)`, the best feature score the required slots of category c could
// reach in segment s with the components anyone has unlocked so far (player owned ∪ research.observed), each aged by
// its own obsolescence factor. An uncontested product is no longer its own yardstick, so its features age.
//
// Pure: the table is a function of (the frontier component set, era, eraProgress rounded down to R.dimsEraStep).
// It is memoized on those inputs, so it is recomputed only when someone completes a component node or the era
// fraction crosses a step (the same step rival products age in). The world's obsolescence is neutral (×1): a
// company's own M('obsolescence') ages its own builds, not the state of the art.
// No import of market.ts (it builds the view from this module): the drifted segment weights come in as a callback.
import type { MarketBalance } from './products';
import * as typesModule from './types';
import type { Balance, Component, DeepReadonly, FeatureDim, GameData, GameState, Segment } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { FEATURE_DIMS } = typesModule;

/** Per category: its required slots, each with the components that fit it (any era). */
interface SlotIndex {
  /** component id → the tech node that unlocks it. */
  nodeOf: Map<string, string>;
  /** category id → required slots → candidate components. */
  slots: Map<string, Component[][]>;
  /** category id → required slots → indices of the candidate components in `data.components`. */
  slotIdx: Map<string, number[][]>;
  /** segment id → the categories any of its eras buys (the only pools it can ever have). */
  segCats: Map<string, string[]>;
}
const slotIndexCache = new WeakMap<GameData, SlotIndex>();

function slotIndex(data: GameData): SlotIndex {
  const hit = slotIndexCache.get(data);
  if (hit) return hit;
  const nodeOf = new Map<string, string>();
  for (const n of data.techTree) for (const e of n.effects) if (e.kind === 'unlockComponent' && !nodeOf.has(e.componentId)) nodeOf.set(e.componentId, n.id);
  const slots = new Map<string, Component[][]>();
  const slotIdx = new Map<string, number[][]>();
  const indexOf = new Map<Component, number>();
  data.components.forEach((c, i) => indexOf.set(c, i));
  for (const cat of data.categories) {
    const list: Component[][] = [];
    for (const s of cat.slots) {
      if (!s.required) continue;
      list.push(data.components.filter((c) => c.slot === s.id && c.categories.includes(cat.id)));
    }
    slots.set(cat.id, list);
    slotIdx.set(cat.id, list.map((comps) => comps.map((c) => indexOf.get(c) ?? -1)));
  }
  const segCats = new Map<string, string[]>();
  for (const seg of data.segments) {
    const cats = new Set<string>();
    for (const e of seg.eras) for (const c of Object.keys(e.categoryMix)) cats.add(c);
    segCats.set(seg.id, data.categories.filter((c) => cats.has(c.id)).map((c) => c.id));
  }
  const out = { nodeOf, slots, slotIdx, segCats };
  slotIndexCache.set(data, out);
  return out;
}

/** Components on the frontier: unlocked by a node the player owns or any rival has completed (`research.observed`). */
export function frontierComponents(state: Pick<GameState, 'research'>, data: GameData): Set<string> {
  const { nodeOf } = slotIndex(data);
  const owned = state.research.owned;
  const observed = state.research.observed;
  const out = new Set<string>();
  for (const c of data.components) {
    const node = nodeOf.get(c.id);
    if (node !== undefined && (owned[node] !== undefined || observed[node] !== undefined)) out.add(c.id);
  }
  return out;
}

/** The frontier set as a bit string in content order (a cheap, exact memo key). */
function frontierKey(state: Pick<GameState, 'research'>, data: GameData): string {
  const { nodeOf } = slotIndex(data);
  const owned = state.research.owned;
  const observed = state.research.observed;
  let key = '';
  for (const c of data.components) {
    const node = nodeOf.get(c.id);
    key += node !== undefined && (owned[node] !== undefined || observed[node] !== undefined) ? '1' : '0';
  }
  return key;
}

/** The era fraction the frontier is evaluated at: era + eraProgress rounded down to `step` (no tick-by-tick churn). */
export function frontierEraProgress(eraProgress: number, step: number): number {
  return step > 0 ? Math.floor(eraProgress / step + 1e-9) * step : eraProgress;
}

/** obsFactor(comp.era) at era fraction `eraF` for the world (neutral obsolescence modifier). */
function worldObsFactor(compEra: number, eraF: number, K: MarketBalance): number {
  return Math.max(K.obsFloor, 1 - K.obsRate * Math.max(0, eraF - compEra - K.obsGrace));
}

/**
 * Per required slot of the category (content order): the best component of `onFrontier` for a segment's weights and
 * its score Σ_d w_d(s) × score_{comp,d} × obsFactor(comp.era). Null and 0 when none of them fits the slot.
 */
export function frontierBest(
  weights: Readonly<Record<FeatureDim, number>>,
  categoryId: string,
  onFrontier: ReadonlySet<string>,
  eraF: number,
  data: GameData,
  K: MarketBalance,
): { component: Component | null; score: number }[] {
  return (slotIndex(data).slots.get(categoryId) ?? []).map((comps) => {
    let component: Component | null = null;
    let best = 0;
    for (const c of comps) {
      if (!onFrontier.has(c.id)) continue;
      const f = worldObsFactor(c.era, eraF, K);
      let v = 0;
      for (const d of FEATURE_DIMS) {
        const w = weights[d];
        const s = c.scores[d];
        if (w !== undefined && s !== undefined) v += w * s * f;
      }
      if (v > best) {
        best = v;
        component = c;
      }
    }
    return { component, score: best };
  });
}

/**
 * F_front(s, c) = Σ_required slots max_{comp on the frontier fitting the slot} Σ_d w_d(s) × score_{comp,d} × obsFactor(comp.era).
 * A slot with no frontier component adds 0; optional slots are ignored.
 */
export function frontierScore(
  weights: Readonly<Record<FeatureDim, number>>,
  categoryId: string,
  onFrontier: ReadonlySet<string>,
  eraF: number,
  data: GameData,
  K: MarketBalance,
): number {
  return frontierBest(weights, categoryId, onFrontier, eraF, data, K).reduce((total, b) => total + b.score, 0);
}

/** segment id → category id → F_front (unscaled), for every category. */
export type FrontierTable = ReadonlyMap<string, ReadonlyMap<string, number>>;

/** The drifted feature weights of a segment at (era, eraProgress) (market.ts `segmentParams`). */
export type SegmentWeightsAt = (seg: Segment, era: number, eraProgress: number) => { featureWeights: Readonly<Record<FeatureDim, number>> };

interface FrontierMemo {
  data: GameData;
  K: MarketBalance;
  owned: object;
  observed: object;
  key: string;
  era: number;
  progQ: number;
  table: FrontierTable;
}
let memo: FrontierMemo | null = null;

/**
 * The frontier table for the world in `state` (memoized; pure). Segment weights are the drifted ones at the rounded
 * era fraction, so the table only moves when the frontier set grows or the era fraction crosses a step.
 */
export function frontierTable(
  state: Pick<GameState, 'research' | 'world'>,
  data: GameData,
  balance: DeepReadonly<Balance>,
  weightsAt: SegmentWeightsAt,
): FrontierTable {
  const K = balance.market;
  const era = state.world.era;
  const progQ = frontierEraProgress(state.world.eraProgress, balance.rivals.dimsEraStep);
  const { owned, observed } = state.research;
  if (memo && memo.data === data && memo.K === K && memo.owned === owned && memo.observed === observed && memo.era === era && memo.progQ === progQ) return memo.table;
  const key = frontierKey(state, data);
  if (memo && memo.data === data && memo.K === K && memo.key === key && memo.era === era && memo.progQ === progQ) {
    memo = { ...memo, owned, observed };
    return memo.table;
  }
  const set = frontierComponents(state, data);
  const eraF = era + progQ;
  const { slotIdx, segCats } = slotIndex(data);
  const comps = data.components;
  // Per component, its world obsolescence factor (0 off the frontier); per segment, its weighted score.
  const obs = new Float64Array(comps.length);
  for (let i = 0; i < comps.length; i++) {
    const c = comps[i];
    if (c !== undefined && set.has(c.id)) obs[i] = worldObsFactor(c.era, eraF, K);
  }
  const vals = new Float64Array(comps.length);
  const table = new Map<string, Map<string, number>>();
  for (const seg of data.segments) {
    if (seg.eras.length === 0) continue;
    const w = weightsAt(seg, era, progQ).featureWeights;
    for (let i = 0; i < comps.length; i++) {
      const c = comps[i];
      const f = obs[i] ?? 0;
      let v = 0;
      if (c !== undefined && f > 0) {
        for (const d of FEATURE_DIMS) {
          const sc = c.scores[d];
          if (sc !== undefined) v += w[d] * sc * f;
        }
      }
      vals[i] = v;
    }
    // Every category any era of the segment buys, not only those it buys at the rounded era fraction: a mix
    // drifting up from 0 between steps must not see a missing frontier. Same sum as `frontierScore`.
    const row = new Map<string, number>();
    for (const catId of segCats.get(seg.id) ?? []) {
      let total = 0;
      for (const idx of slotIdx.get(catId) ?? []) {
        let best = 0;
        for (const i of idx) {
          const v = vals[i] ?? 0;
          if (v > best) best = v;
        }
        total += best;
      }
      row.set(catId, total);
    }
    table.set(seg.id, row);
  }
  memo = { data, K, owned, observed, key, era, progQ, table };
  return table;
}

/** K.frontier.frac × the player's M('frontierFrac') (a weekly twist's world tweak; neutral 1 elsewhere). */
export function frontierFracOf(state: Pick<GameState, 'research'>, balance: DeepReadonly<Balance>): number {
  const m = state.research.modifiers.frontierFrac;
  return balance.market.frontier.frac * (typeof m === 'number' ? m : 1);
}

/** F_ref = max(F_max in the pool, frac × F_front(s, c)). */
export function featureRef(fMax: number, fFront: number, frac: number): number {
  return Math.max(fMax, frac * fFront);
}

/** F_front for a segment and category from a table (0 when absent). */
export function frontierOf(table: FrontierTable | null, segmentId: string, categoryId: string): number {
  return table?.get(segmentId)?.get(categoryId) ?? 0;
}
