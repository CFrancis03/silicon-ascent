// Product formulas (docs/specs/market.md §4, §5.1, §5.6, §5.8, §6): content lookups, design validation,
// development work (Brooks's law, debt drag, modes), launch quality, obsolescence-adjusted feature
// scores, unit cost, business-model revenue rules and fulfillment channels. Pure functions shared by the
// development and market systems, the product actions, selectors and (M4) rivals. No state changes here.
import * as formatModule from './format';
import * as mathModule from './math';
import * as modifiersModule from './modifiers';
import * as typesModule from './types';
import type {
  Balance,
  BusinessModel,
  Channel,
  Component,
  DeepReadonly,
  DevMode,
  FeatureDim,
  GameData,
  GameState,
  MarketResult,
  ModifierTable,
  ProductCategory,
  ProductDesign,
  ProductStage,
  ProductState,
  Segment,
  WorldState,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { formatMoney } = formatModule;
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { DEV_MODES, FEATURE_DIMS } = typesModule;

export type ProductsBalance = DeepReadonly<Balance['products']>;
export type MarketBalance = DeepReadonly<Balance['market']>;
type Mods = Readonly<Partial<ModifierTable>>;

/** Owner id of the player's products in the market. */
export const PLAYER_ID = 'player';

// --- content index ---------------------------------------------------------------------------------

export interface ContentIndex {
  categories: ReadonlyMap<string, ProductCategory>;
  components: ReadonlyMap<string, Component>;
  segments: ReadonlyMap<string, Segment>;
}

const CONTENT_CACHE = new WeakMap<object, ContentIndex>();

/** id → category / component / segment lookups for a content set (built once per GameData object). */
export function contentIndex(data: GameData): ContentIndex {
  const cached = CONTENT_CACHE.get(data);
  if (cached) return cached;
  const index: ContentIndex = {
    categories: new Map(data.categories.map((c) => [c.id, c])),
    components: new Map(data.components.map((c) => [c.id, c])),
    segments: new Map(data.segments.map((s) => [s.id, s])),
  };
  CONTENT_CACHE.set(data, index);
  return index;
}

/** Components of a product, in its order (unknown ids, e.g. from older content, are skipped). */
export function componentsOf(componentIds: readonly string[], index: ContentIndex): Component[] {
  const out: Component[] = [];
  for (const id of componentIds) {
    const c = index.components.get(id);
    if (c) out.push(c);
  }
  return out;
}

/** Value of a per-era array for `era` (clamped to its ends). */
export function eraAt<T>(values: readonly T[], era: number): T {
  return values[clamp(Math.floor(era) - 1, 0, values.length - 1)] as T;
}

// --- stages ------------------------------------------------------------------------------------------

/** On the market: launch, growth, maturity or decline. */
export function isLiveStage(stage: ProductStage): boolean {
  return stage !== 'development' && stage !== 'retired';
}

/** Sellable while eraFrom ≤ era ≤ eraTo (market.md §2). */
export function categoryInEra(cat: ProductCategory, era: number): boolean {
  return era >= cat.eraFrom && (cat.eraTo === null || era <= cat.eraTo);
}

/** eraF = world.era + world.eraProgress. */
export function eraFraction(world: Pick<WorldState, 'era' | 'eraProgress'>): number {
  return world.era + world.eraProgress;
}

// --- obsolescence & features (§5.1) -----------------------------------------------------------------

/** obsFactor(e) = max(obsFloor, 1 − obsRate × M_owner('obsolescence') × max(0, eraF − e − obsGrace)). */
export function obsFactor(componentEra: number, eraF: number, obsolescence: number, K: MarketBalance): number {
  return Math.max(K.obsFloor, 1 - K.obsRate * obsolescence * Math.max(0, eraF - componentEra - K.obsGrace));
}

/** dims_d = Σ_c score_{c,d} × obsFactor(c.era): obsolescence-adjusted feature scores of a build. */
export function featureDims(
  comps: readonly Component[],
  eraF: number,
  obsolescence: number,
  K: MarketBalance,
): Record<FeatureDim, number> {
  const out = {} as Record<FeatureDim, number>;
  for (const d of FEATURE_DIMS) out[d] = 0;
  for (const c of comps) {
    const f = obsFactor(c.era, eraF, obsolescence, K);
    for (const d of FEATURE_DIMS) {
      const v = c.scores[d];
      if (v !== undefined) out[d] += v * f;
    }
  }
  return out;
}

/** unitCost = Σ comp.unitCost × costDecline^(eraF − comp.era) × M('unitCost'). */
export function unitCostOf(comps: readonly Component[], eraF: number, unitCostMod: number, K: MarketBalance): number {
  let cost = 0;
  for (const c of comps) if (c.unitCost > 0) cost += c.unitCost * K.costDecline ** Math.max(0, eraF - c.era);
  return cost * unitCostMod;
}

// --- development (§4) ------------------------------------------------------------------------------

/**
 * Required DP: (cat.baseDP × devEraMult[cat.eraFrom] + Σ comp.difficulty × devEraMult[comp.era])
 * × (qualityCostBase + qualityTarget / 100).
 */
export function devRequiredFor(
  cat: ProductCategory,
  comps: readonly Component[],
  qualityTarget: number,
  P: ProductsBalance,
): number {
  let dp = cat.baseDP * eraAt(P.devEraMult, cat.eraFrom);
  for (const c of comps) dp += c.difficulty * eraAt(P.devEraMult, c.era);
  return dp * (P.qualityCostBase + qualityTarget / P.qualityTargetMax);
}

/** Brooks's law: max(1, n)^(−brooksAlpha × M('brooksOverhead')) per engineer. */
export function brooksFactor(engineers: number, brooksOverhead: number, P: ProductsBalance): number {
  return Math.max(1, engineers) ** (-P.brooksAlpha * brooksOverhead);
}

export interface DevWork {
  /** dp × brooks × drag × mode × M('devSpeed') */
  work: number;
  /** Share of work diverted to tech-debt paydown. */
  paydown: number;
  /** work − paydown: what the product gets. */
  progress: number;
  /** Tech debt removed by the paydown. */
  debtRemoved: number;
  /** Tech debt added by the progress. */
  debtAdded: number;
}

/** One week of team work on a product in development or updating (market.md §4 steps 1–5). */
export function devWork(
  dpRaw: number,
  engineers: number,
  debtRatio: number,
  debtPaydownFrac: number,
  mode: DevMode,
  mods: Mods,
  P: ProductsBalance,
): DevWork {
  const dp = dpRaw * P.dpPerOut;
  const brooks = brooksFactor(engineers, modOf(mods, 'brooksOverhead'), P);
  const drag = 1 / (1 + P.debtDragK * Math.max(0, debtRatio));
  const work = dp * brooks * drag * P.modeSpeed[mode] * modOf(mods, 'devSpeed');
  const paydown = work * debtPaydownFrac;
  const progress = work - paydown;
  return {
    work,
    paydown,
    progress,
    debtRemoved: paydown * P.paydownRate * modOf(mods, 'debtPaydown'),
    debtAdded: progress * P.debtPerDP * P.modeDebt[mode] * modOf(mods, 'techDebtGain'),
  };
}

/** Design coverage at launch: min(1, qpAccum / (devRequired × designRatio)). */
export function designCoverage(qpAccum: number, devRequired: number, P: ProductsBalance): number {
  const need = devRequired * P.designRatio;
  return need > 0 ? Math.min(1, qpAccum / need) : 1;
}

/**
 * Launch quality: clamp(target × (qualityFloor + (1 − qualityFloor) × coverage) + modeQuality
 * + M('qualityBonus') − debtQualityK × debtRatio, qualityMin, qualityMax).
 */
export function launchQuality(
  qualityTarget: number,
  coverage: number,
  mode: DevMode,
  qualityBonus: number,
  debtRatio: number,
  P: ProductsBalance,
): number {
  const q =
    qualityTarget * (P.qualityFloor + (1 - P.qualityFloor) * coverage) +
    P.modeQuality[mode] +
    qualityBonus -
    P.debtQualityK * Math.max(0, debtRatio);
  return clamp(q, P.qualityMin, P.qualityMax);
}

/** Work for an update or port: devRequired × updateFrac × M('updateCost'). */
export function updateRequired(devRequired: number, mods: Mods, P: ProductsBalance): number {
  return devRequired * P.updateFrac * modOf(mods, 'updateCost');
}

/**
 * Lifecycle label of a live product (market.md §5.10): 'launch' for launchWeeks after launch; 'decline'
 * when stale (freshness < declineFreshness) or outclassed (F/F_max < declineRel in its target pool);
 * 'growth' while the target-share EMA is rising; else 'maturity'. Lifecycle is emergent: updates and
 * new versions restore it.
 */
export function lifecycleStage(
  launchedTick: number,
  tick: number,
  freshness: number,
  relFeatures: number,
  prevShareEma: number,
  shareEma: number,
  P: ProductsBalance,
): ProductStage {
  if (tick - launchedTick < P.launchWeeks) return 'launch';
  if (freshness < P.declineFreshness || relFeatures < P.declineRel) return 'decline';
  if (shareEma > prevShareEma * (1 + P.growthRiseFrac)) return 'growth';
  return 'maturity';
}

/** One EMA step: prev + a × (value − prev). */
export function emaStep(prev: number, value: number, a: number): number {
  return prev + a * (value - prev);
}

/**
 * M39 B2 lifecycle by revenue (m39-living-market.md §B): 'launch' for launchWeeks; 'growth' when the fast revenue EMA
 * is at least (1 + band) × the slow one; 'decline' when it is at most (1 − band) × the slow one; else 'maturity'.
 * Freshness and features do not enter (staleness is the separate "Outdated" badge). A product with no revenue history
 * reads maturity.
 */
export function revenueStage(launchedTick: number, tick: number, revFast: number, revSlow: number, P: ProductsBalance): ProductStage {
  if (tick - launchedTick < P.launchWeeks) return 'launch';
  const band = P.stage.band;
  if (revFast > 0 && revFast >= revSlow * (1 + band)) return 'growth';
  if (revSlow > 0 && revFast <= revSlow * (1 - band)) return 'decline';
  return 'maturity';
}

/** True if a live product's features are under products.declineRel of the pool's reference (the "Outdated" badge). */
export function isOutdated(p: Pick<ProductState, 'stage' | 'last'>, P: ProductsBalance): boolean {
  return isLiveStage(p.stage) && p.last.targetSegmentId !== null && p.last.featureRel < P.declineRel;
}

// --- business models (§5.6, §5.7) ---------------------------------------------------------------------

/** Subscription, freemium and ads products hold a stock of users; the others sell units. */
export function isUserStock(model: BusinessModel): boolean {
  return model === 'subscription' || model === 'freemium' || model === 'ads';
}

/**
 * Fulfillment channel (§5.6b): ops for hardware; support for user-stock models; sales for other b2b
 * products; ops (at softLoad) for consumer one-time/licensing software and services.
 */
export function channelOf(cat: ProductCategory, model: BusinessModel): Channel {
  if (cat.kind === 'hardware') return 'ops';
  if (isUserStock(model)) return 'support';
  return cat.b2b ? 'sales' : 'ops';
}

/** Load factor on the channel: softLoad for consumer software/services shipped through ops, else 1. */
export function channelLoadFactor(cat: ProductCategory, model: BusinessModel, K: MarketBalance): number {
  return cat.kind !== 'hardware' && channelOf(cat, model) === 'ops' ? K.softLoad : 1;
}

/** The price buyers weigh: price; × freemiumPriceWeight for freemium; 0 for ads. */
export function effectivePrice(model: BusinessModel, price: number, K: MarketBalance): number {
  if (model === 'ads') return 0;
  if (model === 'freemium') return price * K.freemiumPriceWeight;
  return price;
}

/** Highest list price allowed in an era: maxPriceMult × the category's refPrice (designs, setPrice, revenue). */
export function maxPriceOf(cat: ProductCategory, era: number, K: MarketBalance): number {
  return K.maxPriceMult * eraAt(cat.refPrice, era);
}

/**
 * Price the revenue rules see: min(price, maxPriceMult × ref). Guards user-stock and licensing revenue,
 * which multiply an existing user stock / installed base by the price (a save or a stale era could
 * otherwise turn a huge price into huge revenue).
 */
export function billablePrice(price: number, ref: number, K: MarketBalance): number {
  return Math.min(price, K.maxPriceMult * ref);
}

/**
 * Fraction of a user stock or licensed installed base lost to a price rise from `oldPrice` to `newPrice`:
 * min(1, priceRaiseChurn × (new/old − 1)); 0 for cuts; everything when going from free to paid.
 */
export function priceRaiseLoss(oldPrice: number, newPrice: number, K: MarketBalance): number {
  if (!(newPrice > oldPrice)) return 0;
  if (!(oldPrice > 0)) return 1;
  return Math.min(1, K.priceRaiseChurn * (newPrice / oldPrice - 1));
}

/**
 * Revenue per user-week of a user-stock product: subscription price/52; freemium freemiumConv × price/52;
 * ads ref × adArpuFrac × (1 + adDataWeight × log10(1 + ownerData / dataRef)) × M('adRevenue') / 52.
 * 0 for unit-selling models. Prices are capped at maxPriceMult × ref (`billablePrice`).
 */
export function revenuePerUserWeek(
  model: BusinessModel,
  price: number,
  ref: number,
  ownerData: number,
  adRevenue: number,
  K: MarketBalance,
  dataRef: number,
  weeksPerYear: number,
): number {
  switch (model) {
    case 'subscription':
      return billablePrice(price, ref, K) / weeksPerYear;
    case 'freemium':
      return (K.freemiumConv * billablePrice(price, ref, K)) / weeksPerYear;
    case 'ads':
      return (
        (ref * K.adArpuFrac * (1 + K.adDataWeight * Math.log10(1 + Math.max(0, ownerData) / dataRef)) * adRevenue) /
        weeksPerYear
      );
    default:
      return 0;
  }
}

/**
 * Licensing maintenance per week on the installed base (not capacity-gated): IB × price × maintenanceRate / 52,
 * with the price capped at maxPriceMult × ref (`billablePrice`).
 */
export function maintenanceRevenue(
  model: BusinessModel,
  installedBase: number,
  price: number,
  ref: number,
  K: MarketBalance,
  weeksPerYear: number,
): number {
  return model === 'licensing' ? (installedBase * billablePrice(price, ref, K) * K.maintenanceRate) / weeksPerYear : 0;
}

/** Fee share a platform takes from hosted third-party revenue: clamp(baseFee + M_host('platformFee'), 0, maxFee). */
export function platformFeeRate(hostCat: ProductCategory, hostPlatformFee: number, K: MarketBalance): number {
  return clamp(hostCat.platformBaseFee + hostPlatformFee, 0, K.maxFee);
}

export function emptyMarketResult(): MarketResult {
  return {
    units: 0,
    revenue: 0,
    feeRevenue: 0,
    feesPaid: 0,
    cogs: 0,
    demand: 0,
    fill: 1,
    shareBySegment: {},
    computeDemand: 0,
    dataGained: 0,
    targetSegmentId: null,
    targetShare: 0,
    featureRel: 0,
  };
}

// --- hosts ----------------------------------------------------------------------------------------------

export interface HostInfo {
  id: string;
  ownerId: string;
  categoryId: string;
  installedBase: number;
  users: number;
}

/** A live product (player or active rival) by id, as a potential host. Null if missing or not live. */
export function findLiveProduct(state: Pick<GameState, 'products' | 'rivals'>, id: string): HostInfo | null {
  for (const p of state.products) {
    if (p.id === id) {
      return isLiveStage(p.stage)
        ? { id, ownerId: PLAYER_ID, categoryId: p.categoryId, installedBase: p.installedBase, users: p.users }
        : null;
    }
  }
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) {
      if (p.id === id) {
        return p.status === 'live'
          ? { id, ownerId: r.id, categoryId: p.categoryId, installedBase: p.installedBase, users: p.users }
          : null;
      }
    }
  }
  return null;
}

/** Every live product (any owner) that can host a product of `cat`. */
export function hostCandidates(state: Pick<GameState, 'products' | 'rivals'>, cat: ProductCategory): HostInfo[] {
  if (cat.hostCategories.length === 0) return [];
  const out: HostInfo[] = [];
  for (const p of state.products) {
    if (isLiveStage(p.stage) && cat.hostCategories.includes(p.categoryId)) {
      out.push({ id: p.id, ownerId: PLAYER_ID, categoryId: p.categoryId, installedBase: p.installedBase, users: p.users });
    }
  }
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) {
      if (p.status === 'live' && cat.hostCategories.includes(p.categoryId)) {
        out.push({ id: p.id, ownerId: r.id, categoryId: p.categoryId, installedBase: p.installedBase, users: p.users });
      }
    }
  }
  return out;
}

// --- design validation (§6) --------------------------------------------------------------------------

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Non-retired player products (what maxProducts counts). */
export function activeProductCount(products: readonly ProductState[]): number {
  let n = 0;
  for (const p of products) if (p.stage !== 'retired') n += 1;
  return n;
}

/**
 * Why `design` can't be built right now, or null if it can (market.md §6 designProduct validation):
 * category unlocked and in era; one unlocked, category-legal component per filled slot and every
 * required slot filled; model allowed for the category and unlocked; segment targetable; host given
 * iff the category is hosted, and a live product of a host category; quality target, price, marketing
 * and dev mode in range. (The product-count limit is checked by the actions.)
 */
export function designError(
  state: Pick<GameState, 'research' | 'world' | 'products' | 'rivals'>,
  design: ProductDesign,
  data: GameData,
  balance: DeepReadonly<Balance>,
): string | null {
  const P = balance.products;
  if (typeof design !== 'object' || design === null) return 'Malformed design.';
  if (typeof design.name !== 'string' || design.name.trim().length === 0) return 'Give the product a name.';
  if (design.name.trim().length > P.maxNameLength) return `Product names must be at most ${P.maxNameLength} characters.`;
  const index = contentIndex(data);
  const unlocked = state.research.unlocked;
  const cat = typeof design.categoryId === 'string' ? index.categories.get(design.categoryId) : undefined;
  if (!cat) return 'Unknown product category.';
  if (!unlocked.categories.includes(cat.id)) return `${cat.name} is not unlocked yet.`;
  if (!categoryInEra(cat, state.world.era)) {
    return state.world.era < cat.eraFrom ? `${cat.name} can't be sold before era ${cat.eraFrom}.` : `${cat.name} is obsolete in this era.`;
  }

  if (!Array.isArray(design.componentIds)) return 'Malformed component list.';
  const filled = new Set<string>();
  for (const id of design.componentIds) {
    const comp = typeof id === 'string' ? index.components.get(id) : undefined;
    if (!comp) return 'Unknown component.';
    if (!unlocked.components.includes(comp.id)) return `${comp.name} is not unlocked yet.`;
    if (!comp.categories.includes(cat.id) || !cat.slots.some((s) => s.id === comp.slot)) {
      return `${comp.name} can't be used in a ${cat.name}.`;
    }
    if (filled.has(comp.slot)) return `Only one component per slot (${comp.slot}).`;
    filled.add(comp.slot);
  }
  for (const slot of cat.slots) if (slot.required && !filled.has(slot.id)) return `A ${cat.name} needs a ${slot.id} component.`;

  const model = design.businessModel;
  if (model === 'platformFees' || !cat.businessModels.includes(model)) return `A ${cat.name} can't use that business model.`;
  if (!unlocked.businessModels.includes(model)) return 'That business model is not unlocked yet.';

  const seg = typeof design.targetSegmentId === 'string' ? index.segments.get(design.targetSegmentId) : undefined;
  if (!seg) return 'Unknown target segment.';
  if (seg.requiresUnlock && !unlocked.segments.includes(seg.id)) return `${seg.name} can't be targeted yet.`;

  if (cat.hostCategories.length > 0) {
    if (typeof design.platformId !== 'string') return `A ${cat.name} must run on a platform.`;
    const host = findLiveProduct(state, design.platformId);
    if (!host || !cat.hostCategories.includes(host.categoryId)) return `A ${cat.name} can't run on that platform.`;
  } else if (design.platformId !== null) {
    return `A ${cat.name} doesn't run on a platform.`;
  }

  if (!isNum(design.qualityTarget) || design.qualityTarget < P.qualityTargetMin || design.qualityTarget > P.qualityTargetMax) {
    return `Quality target must be between ${P.qualityTargetMin} and ${P.qualityTargetMax}.`;
  }
  if (!isNum(design.price) || design.price < 0 || (model !== 'ads' && design.price === 0)) {
    return model === 'ads' ? 'Price must be 0 or more.' : 'Price must be a positive amount.';
  }
  const maxPrice = maxPriceOf(cat, state.world.era, balance.market);
  if (model !== 'ads' && design.price > maxPrice) return priceTooHigh(maxPrice, balance.market);
  if (!isNum(design.marketingBudget) || design.marketingBudget < 0) return 'Marketing budget must be 0 or more.';
  if (!(DEV_MODES as readonly string[]).includes(design.devMode)) return 'Unknown development mode.';
  return null;
}

/** Error text for a price above maxPriceOf. */
export function priceTooHigh(maxPrice: number, K: MarketBalance): string {
  return `Price can be at most ${formatMoney(maxPrice)} (${K.maxPriceMult}× the going rate).`;
}

/** The design fields of a product (for edits and previews). */
export function designOf(p: ProductDesign): ProductDesign {
  return {
    name: p.name,
    categoryId: p.categoryId,
    componentIds: [...p.componentIds],
    qualityTarget: p.qualityTarget,
    price: p.price,
    businessModel: p.businessModel,
    targetSegmentId: p.targetSegmentId,
    marketingBudget: p.marketingBudget,
    platformId: p.platformId,
    devMode: p.devMode,
  };
}

/** True if two designs differ in what gets built (category, components, quality target or host). */
export function buildChanged(a: ProductDesign, b: ProductDesign): boolean {
  if (a.categoryId !== b.categoryId || a.qualityTarget !== b.qualityTarget || a.platformId !== b.platformId) return true;
  if (a.componentIds.length !== b.componentIds.length) return true;
  const set = new Set(a.componentIds);
  return b.componentIds.some((id) => !set.has(id));
}
