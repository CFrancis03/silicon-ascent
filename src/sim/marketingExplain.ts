// Display-only marketing budget preview (M24 F14): where awareness settles for a given weekly budget, roughly how
// long that takes, and the revenue estimate at that awareness. Uses the closed form behind `nextAwareness`
// (a* = g y / (g y + d), y = 1 - e^-x) with today's brand and word of mouth, without the launch buzz that fades.
// Revenue comes from the shared market-path estimator (demandEstimate.ts, M26 M1): every segment, the market's
// unit conversion, the product's own price and its channel's capacity.
import type { Balance } from '../data/balance';
import { projectRevenue } from './demandEstimate';
import type { EstimateOptions } from './demandEstimate';
import { awarenessDrivers } from './market';
import type { MarketEntry, MarketView } from './market';
import type { DeepReadonly } from './types';

export interface MarketingPreview {
  budget: number;
  awarenessNow: number;
  /** Awareness it settles near (launch buzz excluded: it fades). */
  awarenessSteady: number;
  /** Weeks to cover 90% of the way from now to steady state; 0 when already there. */
  weeksToSettle: number;
  poolWeekly: number;
  /**
   * Estimated revenue per week on the market's demand path (all segments, units x price, capacity cap): next week
   * at today's awareness, and at the steady-state awareness once users have caught up (user stocks).
   */
  revenueNow: number;
  revenueSteady: number;
  /** x terms of the awareness step: spend (share of voice x weight), brand, word of mouth. */
  spendTerm: number;
  brandTerm: number;
  womTerm: number;
}

/**
 * `entry` is the product (live: in the view; draft: pass `isExtra`). The view's other products are unchanged.
 * `room` is its channel's capacity and the compute share (see `channelRoom`); without it there is no cap.
 */
export function marketingOutlook(
  view: MarketView,
  entry: MarketEntry,
  balance: DeepReadonly<Balance>,
  budget: number,
  isExtra: boolean,
  room: Pick<EstimateOptions, 'channel' | 'computeOk'> = {},
): MarketingPreview | null {
  const K = balance.market;
  const seg = view.segmentById.get(entry.targetSegmentId);
  if (!seg) return null;
  const e: MarketEntry = { ...entry, marketingBudget: Math.max(0, budget) };
  const d = awarenessDrivers(view, e, balance);
  const spendTerm = K.wSpend * d.sov;
  const xSteady = Math.max(0, spendTerm + d.brand + d.wom);
  const y = 1 - Math.exp(-xSteady);
  const rate = K.awareGain * y + K.awareDecay;
  const aSteady = Math.min(1, Math.max(K.awarenessMin, (K.awareGain * y) / rate));
  const a0 = e.awareness;
  const gap = Math.abs(aSteady - a0);
  const weeksToSettle = gap < 1e-3 || rate >= 1 ? 0 : Math.ceil(Math.log(0.1) / Math.log(1 - rate));
  const at = (awareness: number) => projectRevenue(view, e, balance, { awareness, isExtra, ...room })[0];
  return {
    budget: e.marketingBudget,
    awarenessNow: a0,
    awarenessSteady: aSteady,
    weeksToSettle,
    poolWeekly: seg.size * (seg.mix[e.catId] ?? 0) / balance.time.weeksPerYear,
    revenueNow: at(a0)?.revenue ?? 0,
    revenueSteady: at(aSteady)?.settled ?? 0,
    spendTerm,
    brandTerm: d.brand,
    womTerm: d.wom,
  };
}
