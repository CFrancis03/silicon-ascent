// M39 B display (m39-living-market.md §B UI): how old a live product is against the state of the art, its revenue
// trend, and the three answers (Milk, Remaster, Sequel) with what each costs. Pure, display only.
import { BALANCE } from '../data/balance';
import type { Balance } from '../data/balance';
import { gameData } from '../data';
import { computeSegmentViews } from './market';
import { modOf } from './modifiers';
import { milkBlock, remasterWork } from './productActions';
import { componentsOf, contentIndex, eraFraction, isLiveStage, isOutdated, obsFactor } from './products';
import { FEATURE_DIMS } from './types';
import type { Component, DeepReadonly, GameData, GameState } from './types';

export interface ProductAge {
  /** Start year of the era of the product's oldest component ("built on 1981 parts"). */
  partsYear: number | null;
  /** F / F_ref in its effective target pool (1 = the best on offer). */
  featureRel: number;
  /** featureRel < products.declineRel. */
  outdated: boolean;
  /** Revenue trend from the fast and slow revenue EMAs, per year (−0.12 = −12%/yr); null without history. */
  revenuePerYear: number | null;
  milk: boolean;
  /** Why milking cannot be switched on now (null = it can); a milked product always may stop. */
  milkBlocked: string | null;
  /** Why an update / remaster is refused because of milking (null = not blocked). */
  updateBlocked: string | null;
  remaster: RemasterPlan;
}

export interface RemasterPlan {
  /** The best unlocked part per slot for the target segment (required slots and slots filled now). */
  componentIds: string[];
  /** Dev points of the remaster (0 when refused). */
  work: number;
  /** The refusal ("No newer components.", in flight, milked ...), null when it can start. */
  error: string | null;
}

/** Start year of an era from the era table (null if unknown). */
function eraYear(era: number, data: GameData): number | null {
  return data.eras.find((e) => e.era === era)?.startYear ?? null;
}

/**
 * Annual revenue trend from the EMAs: their centroids lag (1 − a) / a weeks, so ln(fast / slow) over the lag gap is
 * the weekly log growth.
 */
export function revenueTrendPerYear(revFast: number, revSlow: number, balance: DeepReadonly<Balance> = BALANCE): number | null {
  if (!(revFast > 0 && revSlow > 0)) return null;
  const S = balance.products.stage;
  const lagGap = (1 - S.slowA) / S.slowA - (1 - S.fastA) / S.fastA;
  if (!(lagGap > 0)) return null;
  return Math.exp((balance.time.weeksPerYear * Math.log(revFast / revSlow)) / lagGap) - 1;
}

/** The best remaster build for a product: per slot, the unlocked part with the highest feature score in its target segment. */
export function remasterPlan(state: GameState, productId: string, data: GameData = gameData, balance: DeepReadonly<Balance> = BALANCE): RemasterPlan | null {
  const p = state.products.find((x) => x.id === productId);
  if (!p) return null;
  const index = contentIndex(data);
  const cat = index.categories.get(p.categoryId);
  const seg = computeSegmentViews(state, data, balance).find((s) => s.id === p.targetSegmentId);
  if (!cat || !seg) return { componentIds: [...p.componentIds], work: 0, error: 'Unknown product category.' };
  const eraF = eraFraction(state.world);
  const obs = modOf(state.research.modifiers, 'obsolescence');
  const unlocked = new Set(state.research.unlocked.components);
  const filled = new Set(componentsOf(p.componentIds, index).map((c) => c.slot));
  const score = (c: Component): number => {
    const f = obsFactor(c.era, eraF, obs, balance.market);
    let v = 0;
    for (let d = 0; d < FEATURE_DIMS.length; d++) v += (seg.fw[d] as number) * (c.scores[FEATURE_DIMS[d] as (typeof FEATURE_DIMS)[number]] ?? 0) * f;
    return v;
  };
  const ids: string[] = [];
  for (const slot of cat.slots) {
    if (!slot.required && !filled.has(slot.id)) continue;
    let best: Component | null = null;
    let bestScore = -Infinity;
    for (const c of data.components) {
      if (c.slot !== slot.id || !c.categories.includes(cat.id) || !unlocked.has(c.id)) continue;
      const v = score(c);
      if (v > bestScore || (v === bestScore && best !== null && c.era > best.era)) {
        best = c;
        bestScore = v;
      }
    }
    if (best) ids.push(best.id);
  }
  if (!isLiveStage(p.stage)) return { componentIds: ids, work: 0, error: 'Only a product on the market can be remastered.' };
  if (p.update !== null) return { componentIds: ids, work: 0, error: `${p.name} already has an update in progress.` };
  const blocked = milkBlock(state, p);
  if (blocked) return { componentIds: ids, work: 0, error: blocked };
  const w = remasterWork(state, p, ids, { data, balance: balance });
  return 'error' in w ? { componentIds: ids, work: 0, error: w.error } : { componentIds: w.componentIds, work: w.required, error: null };
}

/** The product's age card (null for a product that is not on the market). */
export function productAge(state: GameState, productId: string, data: GameData = gameData, balance: DeepReadonly<Balance> = BALANCE): ProductAge | null {
  const p = state.products.find((x) => x.id === productId);
  if (!p || !isLiveStage(p.stage)) return null;
  const comps = componentsOf(p.componentIds, contentIndex(data));
  const oldest = comps.length > 0 ? Math.min(...comps.map((c) => c.era)) : null;
  let milkBlocked: string | null = null;
  if (!p.milk) {
    if (p.update !== null) milkBlocked = `${p.name} has work in progress.`;
    else if (state.products.some((x) => x.predecessorId === p.id && x.stage === 'development')) milkBlocked = `A new version of ${p.name} is in development.`;
  }
  return {
    partsYear: oldest === null ? null : eraYear(oldest, data),
    featureRel: p.last.featureRel,
    outdated: isOutdated(p, balance.products),
    revenuePerYear: revenueTrendPerYear(p.revFast, p.revSlow, balance),
    milk: p.milk,
    milkBlocked,
    updateBlocked: milkBlock(state, p),
    remaster: remasterPlan(state, productId, data, balance) ?? { componentIds: [], work: 0, error: 'No such product.' },
  };
}

/** "Age: built on 1981 parts · features 45% of state of the art · revenue −12%/yr" (parts left out when unknown). */
export function productAgeText(a: ProductAge): string {
  const parts: string[] = [];
  if (a.partsYear !== null) parts.push(`built on ${String(a.partsYear)} parts`);
  parts.push(`features ${String(Math.round(a.featureRel * 100))}% of state of the art`);
  if (a.revenuePerYear !== null) {
    const pct = Math.round(a.revenuePerYear * 100);
    parts.push(`revenue ${pct >= 0 ? '+' : '−'}${String(Math.abs(pct))}%/yr`);
  }
  return `Age: ${parts.join(' · ')}`;
}
