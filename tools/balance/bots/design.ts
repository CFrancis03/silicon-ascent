// Product design search `designBest(category, segment, model)` (docs/specs/bots.md §2.3).
// Components: per slot argmax of segment-weighted features minus cost aversion. Quality: the phase target, stepped
// down until it fits the era's dev-time budget. Price: the grid point maximizing share^(1+σ) × unit margin. Go/no-go:
// expected contribution and payback. Everything is read through public selectors (designOptionsFor, previewProduct).
//
// Cost control (≤ 0.3 s of bot time per game): one `previewProduct` per design with the planned team. The price
// grid and the quality step-down are then evaluated analytically from that preview: the logit share of a draft at
// price p is s(p) = 1 / (1 + (1/s₀ − 1)·e^(U₀ − U(p))), because only the draft's own utility changes (its price and
// quality terms) while every other product and the outside option stay put. A test checks it against previewProduct.
import {
  FEATURE_DIMS,
  choosePlatform,
  designOptionsFor,
  effectivePrice,
  mod,
  previewProduct,
  segmentParams,
} from '../../../src/sim';
import type {
  BusinessModel,
  CategoryDesignOptions,
  Channel,
  ComponentOption,
  DevMode,
  FeatureDim,
  GameState,
  ProductDesign,
  ProductPreview,
  SegmentAttractiveness,
  TickContext,
} from '../../../src/sim';
import { FRAMEWORK } from './policy';
import type { Phase } from './policy';

/** Segment feature weights now (drifted). */
export function segmentWeights(state: GameState, ctx: TickContext, segmentId: string): Record<FeatureDim, number> | null {
  const seg = ctx.data.segments.find((s) => s.id === segmentId);
  if (!seg || seg.eras.length === 0) return null;
  return segmentParams(seg, state.world.era, state.world.eraProgress, ctx.balance.market).featureWeights;
}

/** Pool (segment, category) weekly spend $ this tick. */
export function poolWeekly(state: GameState, ctx: TickContext, segmentId: string, categoryId: string): number {
  const seg = ctx.data.segments.find((s) => s.id === segmentId);
  const size = state.market.segments[segmentId]?.size ?? 0;
  if (!seg || seg.eras.length === 0 || size <= 0) return 0;
  const p = segmentParams(seg, state.world.era, state.world.eraProgress, ctx.balance.market);
  return (size * (p.categoryMix[categoryId] ?? 0)) / ctx.balance.time.weeksPerYear;
}

/** F = Σ_d w_d × dims_d. */
export function featureValue(weights: Readonly<Record<FeatureDim, number>>, dims: Readonly<Record<FeatureDim, number>>): number {
  let f = 0;
  for (const d of FEATURE_DIMS) f += (weights[d] ?? 0) * (dims[d] ?? 0);
  return f;
}

function componentFeature(weights: Readonly<Record<FeatureDim, number>>, c: ComponentOption): number {
  let f = 0;
  for (const d of FEATURE_DIMS) f += (weights[d] ?? 0) * (c.scores[d] ?? 0) * c.obsFactor;
  return f;
}

export interface ComponentChoice {
  ids: string[];
  /** Obsolescence-adjusted dims of the build. */
  dims: Record<FeatureDim, number>;
  feature: number;
  unitCost: number;
}

/**
 * §2.3 step 1: each required slot takes argmax(Σ w·score·obs − costAversion × unitCost/ref); an optional slot is
 * filled only if it raises the build's feature sum by ≥ 10% and (hardware) adds ≤ 10% of ref to unit cost.
 * Null when a required slot has no unlocked component.
 */
export function chooseComponents(
  opts: CategoryDesignOptions,
  weights: Readonly<Record<FeatureDim, number>>,
  costAversion: number,
): ComponentChoice | null {
  const ref = Math.max(1e-9, opts.refPrice);
  const score = (c: ComponentOption): number => componentFeature(weights, c) - (costAversion * c.unitCost) / ref;
  const best = (list: readonly ComponentOption[]): ComponentOption | null => {
    let out: ComponentOption | null = null;
    let s = Number.NEGATIVE_INFINITY;
    for (const c of list) {
      const v = score(c);
      if (v > s || (v === s && out !== null && c.id < out.id)) {
        s = v;
        out = c;
      }
    }
    return out;
  };
  const chosen: ComponentOption[] = [];
  for (const slot of opts.slots) {
    if (!slot.required) continue;
    const c = best(slot.components);
    if (!c) return null;
    chosen.push(c);
  }
  let feature = chosen.reduce((a, c) => a + componentFeature(weights, c), 0);
  for (const slot of opts.slots) {
    if (slot.required) continue;
    const c = best(slot.components);
    if (!c || score(c) <= 0) continue;
    const gain = componentFeature(weights, c);
    if (gain < FRAMEWORK.optionalGain * Math.max(1e-9, feature)) continue;
    if (opts.kind === 'hardware' && c.unitCost > FRAMEWORK.optionalCostFrac * ref) continue;
    chosen.push(c);
    feature += gain;
  }
  const dims = {} as Record<FeatureDim, number>;
  for (const d of FEATURE_DIMS) dims[d] = 0;
  for (const c of chosen) for (const d of FEATURE_DIMS) dims[d] += (c.scores[d] ?? 0) * c.obsFactor;
  return { ids: chosen.map((c) => c.id), dims, feature, unitCost: chosen.reduce((a, c) => a + c.unitCost, 0) };
}

/** Per-unit (or per user-year) revenue v and margin m of a price (§2.3 step 3). */
export interface Unit {
  value: number;
  margin: number;
}

export function unitEconomics(
  model: BusinessModel,
  price: number,
  ref: number,
  unitCost: number,
  channel: Channel,
  feeRate: number,
  ctx: TickContext,
): Unit {
  const K = ctx.balance.market;
  const value = model === 'ads' ? ref * K.adArpuFrac : model === 'freemium' ? K.freemiumConv * price : price;
  const cost = model === 'oneTime' || model === 'licensing' ? unitCost : 0;
  return { value, margin: value * (1 - K.fulfillCost[channel] - feeRate) - cost };
}

/** Price term of the utility (per the market's constUtility), for the analytic price grid. */
export function priceUtility(model: BusinessModel, price: number, ref: number, betaP: number, priceSens: number, ctx: TickContext): number {
  if (ref <= 0) return 0;
  const K = ctx.balance.market;
  const eff = effectivePrice(model, price, K);
  return -betaP * priceSens * Math.log(Math.max(eff, K.priceFloorFrac * ref) / ref);
}

/** Share at reference awareness after changing the draft's own utility by dU (logit, see the header note). */
export function shiftShare(s0: number, dU: number): number {
  if (!(s0 > 0)) return 0;
  if (s0 >= 1) return 1;
  return 1 / (1 + (1 / s0 - 1) * Math.exp(-dU));
}

export interface PriceChoice {
  price: number;
  share: number;
  unit: Unit;
  objective: number;
}

/** Best grid price: argmax share^(1+σ) × max(0, margin). Null if every grid point has a non-positive margin. */
export function bestGridPrice(
  grid: readonly number[],
  ref: number,
  model: BusinessModel,
  shareAt: (price: number) => number,
  unitAt: (price: number) => Unit,
  sigma: number,
): PriceChoice | null {
  const xs = model === 'ads' ? [0] : grid;
  let best: PriceChoice | null = null;
  for (const x of xs) {
    const price = model === 'ads' ? 0 : Math.max(0.01, x * ref);
    const unit = unitAt(price);
    if (unit.margin <= 0) continue;
    const share = shareAt(price);
    const objective = share ** (1 + sigma) * unit.margin;
    if (best === null || objective > best.objective) best = { price, share, unit, objective };
  }
  return best;
}

export interface DesignRequest {
  name: string;
  category: string;
  segment: string;
  /** Preferred models in order; the first allowed + unlocked one is used. */
  models: readonly BusinessModel[];
  phase: Phase;
  quality: number;
  priceGrid: readonly number[];
  sigma: number;
  costAversion: number;
  /** Era-indexed max dev weeks (E1..E6). */
  maxDevWeeks: readonly number[];
  /** Planned team (employee ids): engineers first. */
  team: string[];
  /** Host rule for hosted categories: 'own' = only own platforms; otherwise own first, then the best rival host. */
  host: 'own' | 'ownOrBest' | null;
  devMode: DevMode;
  /** a / awarenessRef scaling of the expected share (planAwareness[phase]). */
  planAwareness: number;
  marketing: number;
  /** Weekly salary of the team (payback test). */
  teamSalary: number;
  paybackWeeks: number;
}

export interface DesignResult {
  design: ProductDesign;
  estWeeks: number;
  share: number;
  unit: Unit;
  /** R̂: expected weekly revenue at plan awareness. */
  revenue: number;
  /** Ĉ: expected weekly contribution after marketing. */
  contribution: number;
  feature: number;
  dims: Record<FeatureDim, number>;
  go: boolean;
  /** Why not (debugging). */
  reason: string;
}

function pickModel(opts: CategoryDesignOptions, prefs: readonly BusinessModel[]): BusinessModel | null {
  const unlocked = opts.businessModels.filter((m) => m.unlocked).map((m) => m.model);
  for (const m of prefs) if (unlocked.includes(m)) return m;
  return unlocked[0] ?? null;
}

function pickHost(state: GameState, ctx: TickContext, opts: CategoryDesignOptions, rule: DesignRequest['host']): string | null | undefined {
  if (opts.platforms === null) return null;
  const own = opts.platforms.filter((p) => p.ownerId === 'player').sort((a, b) => b.installedBase + b.users - (a.installedBase + a.users));
  if (own[0]) return own[0].id;
  if (rule === 'own') return undefined;
  return choosePlatform(state, ctx.data, ctx.balance.market, opts.id, 'player') ?? undefined;
}

/**
 * §2.3: the best design for (category, segment) with the planned team, or a result with `go: false` and a reason.
 * Null when the category can't be designed at all right now (locked, out of era, no host, no component).
 */
export function designBest(state: GameState, ctx: TickContext, req: DesignRequest, optsIn?: CategoryDesignOptions | null): DesignResult | null {
  const opts = optsIn ?? designOptionsFor(state, req.category, ctx);
  if (!opts || !opts.available) return null;
  const seg = opts.segments.find((x) => x.id === req.segment);
  if (!seg || !seg.targetable || !seg.buysCategory) return null;
  const weights = segmentWeights(state, ctx, req.segment);
  if (!weights) return null;
  const model = pickModel(opts, req.models);
  if (model === null) return null;
  const host = pickHost(state, ctx, opts, req.host);
  if (host === undefined) return null;
  const comps = chooseComponents(opts, weights, req.costAversion);
  if (!comps) return null;
  const ref = opts.refPrice;
  const q0 = req.quality;
  const draft: ProductDesign = {
    name: req.name,
    categoryId: req.category,
    componentIds: comps.ids,
    qualityTarget: q0,
    price: model === 'ads' ? 0 : Math.max(0.01, ref),
    businessModel: model,
    targetSegmentId: req.segment,
    marketingBudget: req.marketing,
    platformId: host,
    devMode: req.devMode,
  };
  const pv: ProductPreview = previewProduct(state, draft, ctx, req.team);
  if (pv.error !== null) return null;
  const target: SegmentAttractiveness | undefined = pv.attractiveness.find((a) => a.isTarget);
  const fail = (reason: string): DesignResult => ({
    design: draft,
    estWeeks: pv.estWeeks ?? Number.POSITIVE_INFINITY,
    share: target?.shareAtRefAwareness ?? 0,
    unit: { value: 0, margin: 0 },
    revenue: 0,
    contribution: 0,
    feature: comps.feature,
    dims: comps.dims,
    go: false,
    reason,
  });
  if (!target || pv.estWeeks === null) return fail('no share or no dev output');

  // Step 2: quality steps down by 10 (floor 40) until the dev time fits the era budget (devRequired ∝ qcb + q/100).
  const P = ctx.balance.products;
  const era = state.world.era;
  const maxWeeks = req.maxDevWeeks[Math.min(req.maxDevWeeks.length, Math.max(1, era)) - 1] ?? 52;
  const weeksAt = (q: number): number => (pv.estWeeks ?? 0) * ((P.qualityCostBase + q / 100) / (P.qualityCostBase + q0 / 100));
  let q = q0;
  while (q > FRAMEWORK.qualityFloor && weeksAt(q) > maxWeeks) q = Math.max(FRAMEWORK.qualityFloor, q - FRAMEWORK.qualityStep);
  const estWeeks = Math.max(1, Math.ceil(weeksAt(q)));
  if (estWeeks > maxWeeks * 1.5) return fail(`too slow (${estWeeks} wk)`);

  // Step 3: analytic price grid at the chosen quality.
  const segP = ctx.data.segments.find((x) => x.id === req.segment);
  const params = segP ? segmentParams(segP, era, state.world.eraProgress, ctx.balance.market) : null;
  const betaP = params?.priceSensitivity ?? 1;
  const qW = params?.qualityWeight ?? 1;
  const priceSens = mod(state, 'priceSensitivity');
  const estQ = pv.estQuality * (q / q0);
  const dUq = (qW * (estQ - pv.estQuality)) / P.qualityMax;
  const u0 = priceUtility(model, draft.price, ref, betaP, priceSens, ctx);
  const shareAt = (price: number): number =>
    shiftShare(target.shareAtRefAwareness, priceUtility(model, price, ref, betaP, priceSens, ctx) - u0 + dUq);
  const feeRate = host !== null ? (opts.platforms?.find((p) => p.id === host)?.feeRate ?? 0) : 0;
  const unitAt = (price: number): Unit => unitEconomics(model, price, ref, pv.unitCost, pv.channel, feeRate, ctx);
  const choice = bestGridPrice(req.priceGrid, ref, model, shareAt, unitAt, req.sigma);
  if (!choice) return fail('no positive margin on the grid');

  // Step 4: go/no-go. R̂ = share × (a/aRef) × pool × v / (ref × baseInsideShare); Ĉ = R̂ × m/v − marketing.
  const K = ctx.balance.market;
  const pool = target.poolWeekly;
  const awarenessScale = req.planAwareness / K.awarenessRef;
  const revenue = choice.share * awarenessScale * pool * (choice.unit.value / Math.max(1e-9, ref * K.baseInsideShare));
  const contribution = revenue * (choice.unit.margin / Math.max(1e-9, choice.unit.value)) - req.marketing;
  const design: ProductDesign = { ...draft, qualityTarget: q, price: choice.price };
  const base = { design, estWeeks, share: choice.share, unit: choice.unit, revenue, contribution, feature: comps.feature, dims: comps.dims };
  if (!(contribution > 0)) return { ...base, go: false, reason: 'no contribution' };
  const payback = (estWeeks * req.teamSalary) / contribution;
  if (payback > req.paybackWeeks) return { ...base, go: false, reason: `payback ${Math.round(payback)} wk` };
  return { ...base, go: true, reason: 'go' };
}
