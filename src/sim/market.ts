// Market model (docs/specs/market.md §5): segment parameters with era drift, the per-tick view of every
// live product (player products mapped into the MarketProduct shape, rival products as stored),
// awareness dynamics, utility terms, the logit with awareness as consideration, and platform choice.
// Pure helpers shared by the market system, selectors and (M4) rivals. Scratch objects built here are
// tick-local; nothing in GameState is mutated.
import * as frontierModule from './frontier';
import type { FrontierTable } from './frontier';
import * as mathModule from './math';
import * as modifiersModule from './modifiers';
import * as productsModule from './products';
import type { ContentIndex, MarketBalance } from './products';
import * as typesModule from './types';
import type {
  Balance,
  BusinessModel,
  DeepReadonly,
  FeatureDim,
  GameData,
  GameState,
  ModifierTable,
  ProductCategory,
  Segment,
  SegmentEra,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { featureRef, frontierFracOf, frontierOf, frontierTable } = frontierModule;
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { PLAYER_ID, categoryInEra, componentsOf, contentIndex, effectivePrice, eraAt, eraFraction, hostCandidates, isLiveStage, platformFeeRate, unitCostOf } = productsModule;
const { FEATURE_DIMS } = typesModule;

type Mods = Readonly<Partial<ModifierTable>>;
type Track = 'consumer' | 'enterprise';
const NDIM = FEATURE_DIMS.length;

// --- segments (§5.2) ----------------------------------------------------------------------------------

/** The segment parameters in force: lerp(eras[E], eras[E+1], driftBlend × eraProgress) (era 6 uses itself). */
export interface SegmentParams {
  categoryMix: Record<string, number>;
  priceSensitivity: number;
  featureWeights: Record<FeatureDim, number>;
  qualityWeight: number;
  brandWeight: number;
  brandTrack: Track;
  outsideUtility: number;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Drifted parameters of a segment (size and growth are not drifted; see segmentSize). */
export function segmentParams(seg: Segment, era: number, eraProgress: number, K: MarketBalance): SegmentParams {
  const cur = eraAt<SegmentEra>(seg.eras, era);
  const next = seg.eras[Math.floor(era)] ?? cur;
  const t = K.driftBlend * clamp(eraProgress, 0, 1);
  if (t === 0 || next === cur) {
    return {
      categoryMix: cur.categoryMix,
      priceSensitivity: cur.priceSensitivity,
      featureWeights: cur.featureWeights,
      qualityWeight: cur.qualityWeight,
      brandWeight: cur.brandWeight,
      brandTrack: cur.brandTrack,
      outsideUtility: cur.outsideUtility,
    };
  }
  const categoryMix: Record<string, number> = {};
  for (const c of Object.keys(cur.categoryMix)) categoryMix[c] = lerp(cur.categoryMix[c] ?? 0, next.categoryMix[c] ?? 0, t);
  for (const c of Object.keys(next.categoryMix)) {
    if (categoryMix[c] === undefined) categoryMix[c] = lerp(0, next.categoryMix[c] ?? 0, t);
  }
  const featureWeights = {} as Record<FeatureDim, number>;
  for (const d of FEATURE_DIMS) featureWeights[d] = lerp(cur.featureWeights[d], next.featureWeights[d], t);
  return {
    categoryMix,
    priceSensitivity: lerp(cur.priceSensitivity, next.priceSensitivity, t),
    featureWeights,
    qualityWeight: lerp(cur.qualityWeight, next.qualityWeight, t),
    brandWeight: lerp(cur.brandWeight, next.brandWeight, t),
    brandTrack: cur.brandTrack,
    outsideUtility: lerp(cur.outsideUtility, next.outsideUtility, t),
  };
}

/** size_s = era.size × (1 + era.growth)^(weeksInEra / 52) × macroDemand ($/year). */
export function segmentSize(seg: Segment, era: number, weeksInEra: number, macroDemand: number, weeksPerYear: number): number {
  const def = eraAt(seg.eras, era) as SegmentEra | undefined;
  if (!def) return 0;
  return def.size * (1 + def.growth) ** (weeksInEra / weeksPerYear) * macroDemand;
}

export interface SegmentView {
  idx: number;
  id: string;
  name: string;
  requiresUnlock: boolean;
  /** Annual $ this tick. */
  size: number;
  growth: number;
  weeksInEra: number;
  mix: Readonly<Record<string, number>>;
  /** Categories this segment buys (mix > 0), in mix order. */
  cats: readonly string[];
  /** Feature weights in FEATURE_DIMS order. */
  fw: readonly number[];
  /** The non-zero feature weights (`fwNz[q]` is the weight of dim `fwIdx[q]`). */
  fwNz: readonly number[];
  fwIdx: readonly number[];
  betaP: number;
  qW: number;
  bW: number;
  track: Track;
  outsideUtility: number;
  /** U0 = outsideUtility + K.outsideBase. */
  U0: number;
}

/** Drifted parameters change only with the era and eraProgress: memoized per segment (pure cache). */
interface DriftCache {
  K: MarketBalance;
  era: number;
  eraProgress: number;
  p: SegmentParams;
  fw: number[];
  fwNz: number[];
  fwIdx: number[];
  cats: string[];
}
const driftCache = new WeakMap<Segment, DriftCache>();

/** Drifted segment parameters, memoized per (segment, era, eraProgress): cheap to call every tick. */
export function driftedParams(seg: Segment, era: number, eraProgress: number, K: MarketBalance): SegmentParams {
  return driftOf(seg, era, eraProgress, K).p;
}

function driftOf(seg: Segment, era: number, eraProgress: number, K: MarketBalance): DriftCache {
  const hit = driftCache.get(seg);
  if (hit && hit.K === K && hit.era === era && hit.eraProgress === eraProgress) return hit;
  const p = segmentParams(seg, era, eraProgress, K);
  const fw: number[] = [];
  for (let d = 0; d < NDIM; d++) fw.push(p.featureWeights[FEATURE_DIMS[d] as FeatureDim] ?? 0);
  const fwIdx: number[] = [];
  const fwNz: number[] = [];
  for (let d = 0; d < NDIM; d++) {
    if ((fw[d] as number) !== 0) {
      fwIdx.push(d);
      fwNz.push(fw[d] as number);
    }
  }
  const cats = Object.keys(p.categoryMix).filter((c) => (p.categoryMix[c] ?? 0) > 0);
  const out: DriftCache = { K, era, eraProgress, p, fw, fwNz, fwIdx, cats };
  driftCache.set(seg, out);
  return out;
}

/**
 * Every segment's view this tick (size from `weeksInEra` in market state, drifted parameters). The UI
 * should use the `segmentViews(state, ctx)` selector (productSelectors.ts).
 */
export function computeSegmentViews(
  state: Pick<GameState, 'world' | 'market'>,
  data: GameData,
  balance: DeepReadonly<Balance>,
): SegmentView[] {
  const K = balance.market;
  const { era, eraProgress, macroDemand } = state.world;
  const out: SegmentView[] = [];
  for (let i = 0; i < data.segments.length; i++) {
    const seg = data.segments[i] as Segment;
    if (seg.eras.length === 0) continue;
    const weeksInEra = state.market.segments[seg.id]?.weeksInEra ?? 0;
    const { p, fw, fwNz, fwIdx, cats } = driftOf(seg, era, eraProgress, K);
    out.push({
      idx: out.length,
      id: seg.id,
      name: seg.name,
      requiresUnlock: seg.requiresUnlock,
      size: segmentSize(seg, era, weeksInEra, macroDemand, balance.time.weeksPerYear),
      growth: eraAt<SegmentEra>(seg.eras, era).growth,
      weeksInEra,
      mix: p.categoryMix,
      cats,
      fw,
      fwNz,
      fwIdx,
      betaP: p.priceSensitivity,
      qW: p.qualityWeight,
      bW: p.brandWeight,
      track: p.brandTrack,
      outsideUtility: p.outsideUtility,
      U0: p.outsideUtility + K.outsideBase,
    });
  }
  return out;
}

// --- owners ---------------------------------------------------------------------------------------------

/** The owner modifiers the market reads, resolved once per tick. */
export interface OwnerMarketMods {
  marketingEff: number;
  priceSensitivity: number;
  networkEffect: number;
  salesEff: number;
  churn: number;
  adRevenue: number;
  platformFee: number;
  computeNeed: number;
  dataGain: number;
  softwareRevenueShare: number;
}

export function ownerMarketMods(mods: Mods): OwnerMarketMods {
  return {
    marketingEff: modOf(mods, 'marketingEff'),
    priceSensitivity: modOf(mods, 'priceSensitivity'),
    networkEffect: modOf(mods, 'networkEffect'),
    salesEff: modOf(mods, 'salesEff'),
    churn: modOf(mods, 'churn'),
    adRevenue: modOf(mods, 'adRevenue'),
    platformFee: modOf(mods, 'platformFee'),
    computeNeed: modOf(mods, 'computeNeed'),
    dataGain: modOf(mods, 'dataGain'),
    softwareRevenueShare: modOf(mods, 'softwareRevenueShare'),
  };
}

export interface OwnerView {
  idx: number;
  id: string;
  name: string;
  isPlayer: boolean;
  /** -1 for the player. */
  rivalIdx: number;
  mods: Mods;
  /** M_owner(key) for the market's keys. */
  m: OwnerMarketMods;
  segments: readonly string[];
  /** May collect platform fees (business model `platformFees` unlocked). */
  collectsFees: boolean;
  /** Data pool behind ad ARPU (rivals: none yet). */
  data: number;
  /** Rivals: aggregate fulfillment capacity, $/week. */
  capacity: number;
  liveProducts: number;
}

// --- the market view of every live product ------------------------------------------------------------------

/** One live product as the market sees it this tick (scratch; the system updates some fields in place). */
export interface MarketEntry {
  idx: number;
  id: string;
  name: string;
  owner: OwnerView;
  isPlayer: boolean;
  /** Index in state.products (player) or in its rival's products. */
  productIdx: number;
  cat: ProductCategory;
  catId: string;
  model: BusinessModel;
  price: number;
  quality: number;
  targetSegmentId: string;
  platformId: string | null;
  marketingBudget: number;
  launchedTick: number | null;
  awareness: number;
  freshness: number;
  installedBase: number;
  users: number;
  /** Share in the target pool last tick (word of mouth). */
  lastTargetShare: number;
  brand: { consumer: number; enterprise: number };
  brandMod: { consumer: number; enterprise: number };
  salesPower: number;
  marketingPower: number;
  unitCost: number;
  /** Obsolescence-adjusted feature scores in FEATURE_DIMS order (shared; don't mutate). */
  dims: readonly number[];
  /** Category sellable in this era. */
  sellable: boolean;
  /** M39 D2: utility added in its target pool (a locked channel: rivals.follow.lockUtility while tick < lockUntil). */
  lockBonus: number;
  /** M39 D2: a locked-out fast follow gets no launch buzz. */
  noBuzz: boolean;
  /** M39 B3: a milked player product (ages and churns faster); always false for rivals. */
  milk: boolean;
}

export interface MarketView {
  era: number;
  eraF: number;
  tick: number;
  segments: SegmentView[];
  segmentById: Map<string, SegmentView>;
  owners: OwnerView[];
  entries: MarketEntry[];
  byId: Map<string, MarketEntry>;
  byCategory: Map<string, MarketEntry[]>;
  /** Live products hosted on each platform id (any owner). */
  hostedCount: Map<string, number>;
  index: ContentIndex;
  /** M39 B1: the state-of-the-art table (segment → category → F_front), null when frontier.frac is 0. */
  frontier: FrontierTable | null;
  /** frontier.frac × M('frontierFrac'): F_ref = max(F_max, frontierFrac × F_front). */
  frontierFrac: number;
}

// Pure memo caches keyed by objects that survive the market's shallow product copies: a rival product's
// `dims` record, and a player product's `componentIds` array (with the inputs of the computation).
const rivalDims = new WeakMap<object, number[]>();
interface BuildCache {
  eraF: number;
  obs: number;
  unitCostMod: number;
  K: MarketBalance;
  index: ContentIndex;
  dims: number[];
  unitCost: number;
}
const buildCache = new WeakMap<readonly string[], BuildCache>();

function dimsOf(record: Readonly<Partial<Record<FeatureDim, number>>>): number[] {
  const hit = rivalDims.get(record);
  if (hit) return hit;
  const out: number[] = [];
  for (let d = 0; d < NDIM; d++) out.push(record[FEATURE_DIMS[d] as FeatureDim] ?? 0);
  rivalDims.set(record, out);
  return out;
}

/** Obsolescence-adjusted dims (FEATURE_DIMS order) and unit cost of a player build. */
function buildOf(componentIds: readonly string[], eraF: number, obs: number, unitCostMod: number, K: MarketBalance, index: ContentIndex): BuildCache {
  const hit = buildCache.get(componentIds);
  if (hit && hit.eraF === eraF && hit.obs === obs && hit.unitCostMod === unitCostMod && hit.K === K && hit.index === index) return hit;
  const comps = componentsOf(componentIds, index);
  const dims: number[] = [];
  for (let d = 0; d < NDIM; d++) dims.push(0);
  for (const c of comps) {
    const f = Math.max(K.obsFloor, 1 - K.obsRate * obs * Math.max(0, eraF - c.era - K.obsGrace));
    for (let d = 0; d < NDIM; d++) {
      const v = c.scores[FEATURE_DIMS[d] as FeatureDim];
      if (v !== undefined) dims[d] = (dims[d] as number) + v * f;
    }
  }
  const out: BuildCache = { eraF, obs, unitCostMod, K, index, dims, unitCost: unitCostOf(comps, eraF, unitCostMod, K) };
  buildCache.set(componentIds, out);
  return out;
}

/**
 * Builds the market view: segments, owners (player first, then active rivals in order) and every live
 * product with obsolescence-adjusted features (player products computed here with the player's
 * M('obsolescence'); rival products carry their own `dims`).
 */
export function buildMarketView(state: GameState, data: GameData, balance: DeepReadonly<Balance>): MarketView {
  const K = balance.market;
  const index = contentIndex(data);
  const era = state.world.era;
  const eraF = eraFraction(state.world);
  const segments = computeSegmentViews(state, data, balance);
  const segmentById = new Map(segments.map((s) => [s.id, s]));
  const co = state.company;
  const pmods = state.research.modifiers;

  const player: OwnerView = {
    idx: 0,
    id: PLAYER_ID,
    name: co.name,
    isPlayer: true,
    rivalIdx: -1,
    mods: pmods,
    m: ownerMarketMods(pmods),
    segments: state.research.unlocked.segments,
    collectsFees: state.research.unlocked.businessModels.includes('platformFees'),
    data: co.data.amount,
    capacity: 0,
    liveProducts: 0,
  };
  const owners: OwnerView[] = [player];
  const entries: MarketEntry[] = [];
  const byId = new Map<string, MarketEntry>();
  const byCategory = new Map<string, MarketEntry[]>();
  const add = (e: MarketEntry): void => {
    entries.push(e);
    byId.set(e.id, e);
    const list = byCategory.get(e.catId);
    if (list) list.push(e);
    else byCategory.set(e.catId, [e]);
    e.owner.liveProducts += 1;
  };

  const brandMod = { consumer: modOf(pmods, 'brandConsumer'), enterprise: modOf(pmods, 'brandEnterprise') };
  const obs = modOf(pmods, 'obsolescence');
  const unitCostMod = modOf(pmods, 'unitCost');
  const lockUtility = balance.rivals.follow.lockUtility;
  for (let i = 0; i < state.products.length; i++) {
    const p = state.products[i];
    if (!p || !isLiveStage(p.stage)) continue;
    const cat = index.categories.get(p.categoryId);
    if (!cat) continue;
    const build = buildOf(p.componentIds, eraF, obs, unitCostMod, K, index);
    add({
      idx: entries.length,
      id: p.id,
      name: p.name,
      owner: player,
      isPlayer: true,
      productIdx: i,
      cat,
      catId: cat.id,
      model: p.businessModel,
      price: p.price,
      quality: p.quality,
      targetSegmentId: p.targetSegmentId,
      platformId: p.platformId,
      marketingBudget: p.marketingBudget,
      launchedTick: p.launchedTick,
      awareness: p.awareness,
      freshness: p.freshness,
      installedBase: p.installedBase,
      users: p.users,
      lastTargetShare: p.last.targetShare, // A2: share in the effective target segment
      brand: co.reputation,
      brandMod,
      salesPower: co.functions.sales,
      marketingPower: co.functions.marketing,
      unitCost: build.unitCost,
      dims: build.dims,
      sellable: categoryInEra(cat, era),
      lockBonus: state.tick < p.lockUntil ? lockUtility : 0,
      noBuzz: false,
      milk: p.milk === true,
    });
  }

  for (let r = 0; r < state.rivals.length; r++) {
    const rival = state.rivals[r];
    if (!rival || rival.status !== 'active') continue;
    const owner: OwnerView = {
      idx: owners.length,
      id: rival.id,
      name: rival.name,
      isPlayer: false,
      rivalIdx: r,
      mods: rival.modifiers,
      m: ownerMarketMods(rival.modifiers),
      segments: rival.unlocked.segments,
      collectsFees: rival.unlocked.businessModels.includes('platformFees'),
      data: 0,
      capacity: rival.capacity,
      liveProducts: 0,
    };
    owners.push(owner);
    for (let i = 0; i < rival.products.length; i++) {
      const p = rival.products[i];
      if (!p || p.status !== 'live') continue;
      const cat = index.categories.get(p.categoryId);
      if (!cat) continue;
      add({
        idx: entries.length,
        id: p.id,
        name: p.name,
        owner,
        isPlayer: false,
        productIdx: i,
        cat,
        catId: cat.id,
        model: p.businessModel,
        price: p.price,
        quality: p.quality,
        targetSegmentId: p.targetSegmentId,
        platformId: p.platformId,
        marketingBudget: p.marketingBudget,
        launchedTick: p.launchedTick,
        awareness: p.awareness,
        freshness: p.freshness,
        installedBase: p.installedBase,
        users: p.users,
        lastTargetShare: p.last.targetShare, // A2: share in the effective target segment
        brand: p.brand,
        brandMod: p.brandMod,
        salesPower: p.salesPower,
        marketingPower: p.marketingPower,
        unitCost: p.unitCost,
        dims: dimsOf(p.dims),
        sellable: categoryInEra(cat, era),
        lockBonus: 0,
        noBuzz: p.followLocked,
        milk: false,
      });
    }
  }

  const hostedCount = new Map<string, number>();
  for (const e of entries) if (e.platformId !== null) hostedCount.set(e.platformId, (hostedCount.get(e.platformId) ?? 0) + 1);
  const frontierFrac = frontierFracOf(state, balance);
  const frontier = frontierFrac > 0 ? frontierTable(state, data, balance, (seg, e, prog) => segmentParams(seg, e, prog, K)) : null;
  return { era, eraF, tick: state.tick, segments, segmentById, owners, entries, byId, byCategory, hostedCount, index, frontier, frontierFrac };
}

/** True if the owner may sell into segment `seg` (segments that require an unlock). */
export function ownerServes(owner: OwnerView, seg: SegmentView): boolean {
  return !seg.requiresUnlock || owner.segments.includes(seg.id);
}

// --- awareness (§5.3) ------------------------------------------------------------------------------------

/** Weekly $ of a product's target pool: size_s × mix_c / 52 (0 if the segment doesn't buy the category). */
export function targetPoolWeekly(view: MarketView, e: MarketEntry, weeksPerYear: number): number {
  const seg = view.segmentById.get(e.targetSegmentId);
  return seg ? (seg.size * (seg.mix[e.catId] ?? 0)) / weeksPerYear : 0;
}

export interface AwarenessDrivers {
  /** Share of voice: spend + marketing power vs the pool's size. */
  sov: number;
  brand: number;
  wom: number;
  buzz: number;
  /** x = wSpend × sov + wBrand × (brand/100)² + wWom × lastTargetShare + buzz */
  x: number;
}

/** The inputs of this week's awareness step for a product (tooltips; the market system uses `awarenessDriversInto`). */
export function awarenessDrivers(view: MarketView, e: MarketEntry, balance: DeepReadonly<Balance>): AwarenessDrivers {
  const out: AwarenessDrivers = { sov: 0, brand: 0, wom: 0, buzz: 0, x: 0 };
  return awarenessDriversInto(view, e, view.segmentById.get(e.targetSegmentId), balance, out);
}

/** `awarenessDrivers` written into `out` (no allocation); `seg` is the entry's target segment view, if any. */
export function awarenessDriversInto(
  view: MarketView,
  e: MarketEntry,
  seg: SegmentView | undefined,
  balance: DeepReadonly<Balance>,
  out: AwarenessDrivers,
): AwarenessDrivers {
  const K = balance.market;
  const scale = balance.economy.scaleMax;
  const brandRep = seg ? e.brand[seg.track] : e.brand.consumer;
  const poolWeekly = seg ? (seg.size * (seg.mix[e.catId] ?? 0)) / balance.time.weeksPerYear : 0;
  const power = (e.marketingPower * eraAt(K.mktPowerDollars, view.era)) / Math.max(1, e.owner.liveProducts);
  const sov = poolWeekly > 0 ? (e.marketingBudget * e.owner.m.marketingEff + power) / (K.sovRef * poolWeekly) : 0;
  const age = e.launchedTick === null || e.noBuzz ? K.buzzWeeks : view.tick - e.launchedTick;
  const buzz =
    K.launchBuzz * (e.quality / balance.products.qualityMax) * (1 + brandRep / scale) * Math.max(0, 1 - age / K.buzzWeeks);
  const brand = K.wBrand * (brandRep / scale) ** 2;
  const wom = K.wWom * e.lastTargetShare;
  out.sov = sov;
  out.brand = brand;
  out.wom = wom;
  out.buzz = buzz;
  out.x = K.wSpend * sov + brand + wom + buzz;
  return out;
}

/** awareness' = clamp(a + awareGain × (1 − a) × (1 − e^(−x)) − awareDecay × a, awarenessMin, 1). */
export function nextAwareness(a: number, x: number, K: MarketBalance): number {
  return clamp(a + K.awareGain * (1 - a) * (1 - Math.exp(-Math.max(0, x))) - K.awareDecay * a, K.awarenessMin, 1);
}

// --- utility (§5.4) --------------------------------------------------------------------------------------

/** Segment-independent utility terms of a product. */
export interface ConstUtility {
  /** −M('priceSensitivity') × ln(max(effPrice, floor × ref) / ref); × βP of the segment. */
  pricePerBeta: number;
  fresh: number;
  network: number;
  ecosystem: number;
  host: number;
  sales: number;
  ads: number;
  total: number;
}

/** Fresh, platform network/ecosystem, host, b2b sales and ad-nuisance terms, plus the price factor. */
export function constUtility(view: MarketView, e: MarketEntry, K: MarketBalance): ConstUtility {
  const out: ConstUtility = { pricePerBeta: 0, fresh: 0, network: 0, ecosystem: 0, host: 0, sales: 0, ads: 0, total: 0 };
  return constUtilityInto(view, e, K, out);
}

/** `constUtility` written into `out` (no allocation). */
export function constUtilityInto(view: MarketView, e: MarketEntry, K: MarketBalance, out: ConstUtility): ConstUtility {
  const era = view.era;
  const m = e.owner.m;
  const ref = eraAt(e.cat.refPrice, era);
  const eff = effectivePrice(e.model, e.price, K);
  const pricePerBeta = ref > 0 ? -m.priceSensitivity * Math.log(Math.max(eff, K.priceFloorFrac * ref) / ref) : 0;
  const fresh = K.betaFresh * e.freshness;
  let network = 0;
  let ecosystem = 0;
  if (e.cat.isPlatform) {
    network = K.betaNet * m.networkEffect * Math.log(1 + (e.installedBase + e.users) / eraAt(e.cat.netRef, era));
    ecosystem = K.betaEco * Math.log(1 + (view.hostedCount.get(e.id) ?? 0));
  }
  let host = 0;
  if (e.platformId !== null) {
    const h = view.byId.get(e.platformId);
    host = h ? K.betaHost * Math.log(1 + (h.installedBase + h.users) / eraAt(h.cat.netRef, era)) : -K.orphanPenalty;
  }
  const sales = e.cat.b2b ? K.betaSales * Math.log(1 + (e.salesPower * m.salesEff) / eraAt(K.salesRef, era)) : 0;
  const ads = e.model === 'ads' ? -K.adNuisance : 0;
  out.pricePerBeta = pricePerBeta;
  out.fresh = fresh;
  out.network = network;
  out.ecosystem = ecosystem;
  out.host = host;
  out.sales = sales;
  out.ads = ads;
  out.total = fresh + network + ecosystem + host + sales + ads;
  return out;
}

/** F = Σ_d w_d × dims_d for a segment's feature weights. */
export function featureScore(seg: SegmentView, e: MarketEntry): number {
  let f = 0;
  for (let d = 0; d < NDIM; d++) f += (seg.fw[d] as number) * (e.dims[d] as number);
  return f;
}

/** A product's utility in one pool, term by term (tooltips; the system computes the same sum). */
export interface UtilityParts {
  feature: number;
  quality: number;
  brand: number;
  price: number;
  fresh: number;
  network: number;
  ecosystem: number;
  host: number;
  sales: number;
  offTarget: number;
  ads: number;
  /** Σ of the terms, plus the M39 D2 locked-channel edge in the target pool (MarketEntry.lockBonus; not a row yet). */
  total: number;
  /** F / F_ref in the pool (F_ref = max(F_max, frontier.frac × F_front); F_max with the frontier off). */
  featureRel: number;
}

export function utilityParts(
  seg: SegmentView,
  e: MarketEntry,
  /** The pool's feature reference F_ref (the best F in the pool with the frontier off). */
  fMax: number,
  cu: ConstUtility,
  balance: DeepReadonly<Balance>,
): UtilityParts {
  const K = balance.market;
  const scale = balance.economy.scaleMax;
  const featureRel = fMax > 0 ? featureScore(seg, e) / fMax : 0;
  const feature = K.betaFeature * featureRel;
  const quality = (seg.qW * e.quality) / balance.products.qualityMax;
  const brand = (seg.bW * e.brand[seg.track]) / scale + e.brandMod[seg.track];
  const price = seg.betaP * cu.pricePerBeta;
  const onTarget = e.targetSegmentId === seg.id;
  const offTarget = onTarget ? 0 : -K.offTarget;
  const lock = onTarget ? e.lockBonus : 0;
  const total = feature + quality + brand + price + offTarget + lock + cu.total;
  return {
    feature,
    quality,
    brand,
    price,
    fresh: cu.fresh,
    network: cu.network,
    ecosystem: cu.ecosystem,
    host: cu.host,
    sales: cu.sales,
    offTarget,
    ads: cu.ads,
    total,
    featureRel,
  };
}

/**
 * Logit with awareness as consideration (§5.5): share_p = a_p e^{U_p} / (awarenessRef e^{U0} + Σ a_q e^{U_q}).
 * Writes shares into `out` (same order as `utilities`; the first `count` entries); returns Σ inside share.
 */
export function logitShares(
  utilities: ArrayLike<number>,
  awareness: ArrayLike<number>,
  U0: number,
  K: MarketBalance,
  out: Float64Array | number[],
  count: number = utilities.length,
): number {
  const n = count;
  let uMax = U0;
  for (let i = 0; i < n; i++) if ((utilities[i] as number) > uMax) uMax = utilities[i] as number;
  let denom = K.awarenessRef * Math.exp(U0 - uMax);
  for (let i = 0; i < n; i++) {
    const w = (awareness[i] as number) * Math.exp((utilities[i] as number) - uMax);
    out[i] = w;
    denom += w;
  }
  let inside = 0;
  for (let i = 0; i < n; i++) {
    const s = (out[i] as number) / denom;
    out[i] = s;
    inside += s;
  }
  return inside;
}

// --- platforms (§5.7) ------------------------------------------------------------------------------------

/** Owner modifiers by owner id ('player' or a rival id); neutral for unknown owners. */
export function ownerModsOf(state: Pick<GameState, 'research' | 'rivals'>, ownerId: string): Mods {
  if (ownerId === PLAYER_ID) return state.research.modifiers;
  return state.rivals.find((r) => r.id === ownerId)?.modifiers ?? {};
}

function ownerCollectsFees(state: Pick<GameState, 'research' | 'rivals'>, ownerId: string): boolean {
  if (ownerId === PLAYER_ID) return state.research.unlocked.businessModels.includes('platformFees');
  return state.rivals.find((r) => r.id === ownerId)?.unlocked.businessModels.includes('platformFees') ?? false;
}

/**
 * Fee share a product owned by `payerId` would pay to host `hostId` (0 on its own platform, or when the
 * host's owner hasn't unlocked platform fees).
 */
export function hostFeeRate(
  state: Pick<GameState, 'research' | 'rivals' | 'products'>,
  data: GameData,
  K: MarketBalance,
  host: { ownerId: string; categoryId: string },
  payerId: string,
): number {
  if (host.ownerId === payerId || !ownerCollectsFees(state, host.ownerId)) return 0;
  const cat = contentIndex(data).categories.get(host.categoryId);
  return cat ? platformFeeRate(cat, modOf(ownerModsOf(state, host.ownerId), 'platformFee'), K) : 0;
}

/**
 * Host choice shared with rivals (§5 step 7, M16 host families): live hosts are grouped by
 * (owner, host category); the family with the largest
 * (Σ installedBase + users)^hostIBExp × (1 − fee)^feeElasticity × M_host('platformAttract') wins, and the
 * pick is that family's member with the largest installedBase + users. Ties go to the first candidate
 * (player products first, then rivals in order). Null if no host is live.
 */
export function choosePlatform(
  state: Pick<GameState, 'research' | 'rivals' | 'products'>,
  data: GameData,
  K: MarketBalance,
  categoryId: string,
  ownerId: string,
): string | null {
  const cat = contentIndex(data).categories.get(categoryId);
  if (!cat) return null;
  interface Family { ownerId: string; categoryId: string; base: number; bestId: string; bestBase: number }
  const families: Family[] = [];
  const byKey = new Map<string, Family>();
  for (const h of hostCandidates(state, cat)) {
    const b = Math.max(0, h.installedBase + h.users);
    const key = `${h.ownerId}\u0000${h.categoryId}`;
    const f = byKey.get(key);
    if (!f) {
      const nf: Family = { ownerId: h.ownerId, categoryId: h.categoryId, base: b, bestId: h.id, bestBase: b };
      byKey.set(key, nf);
      families.push(nf);
    } else {
      f.base += b;
      if (b > f.bestBase) {
        f.bestBase = b;
        f.bestId = h.id;
      }
    }
  }
  let best: string | null = null;
  let bestScore = -1;
  for (const f of families) {
    const fee = hostFeeRate(state, data, K, f, ownerId);
    const score = f.base ** K.hostIBExp * (1 - fee) ** K.feeElasticity * modOf(ownerModsOf(state, f.ownerId), 'platformAttract');
    if (score > bestScore) {
      bestScore = score;
      best = f.bestId;
    }
  }
  return best;
}

// --- pool breakdown (selectors, previews) -------------------------------------------------------------------

export interface PoolBreakdown {
  segment: SegmentView;
  categoryId: string;
  /** Annual $ of the pool (size_s × mix_c). */
  spend: number;
  entries: MarketEntry[];
  parts: UtilityParts[];
  shares: number[];
  /** Best F among the pool's products. */
  fMax: number;
  /** M39 B1: the state of the art F_front for the pool (0 with the frontier off). */
  fFront: number;
  /** The feature reference the utilities use: max(fMax, frontierFrac × fFront). */
  fRef: number;
  /** Σ inside share (1 − outside option). */
  inside: number;
}

/**
 * The pool (segment, category) as the market computes it, with per-product utility terms, optionally
 * with extra (hypothetical) entries; `awarenessOf` overrides awareness per entry (previews).
 */
export function poolBreakdown(
  view: MarketView,
  seg: SegmentView,
  categoryId: string,
  balance: DeepReadonly<Balance>,
  extra: readonly MarketEntry[] = [],
  awarenessOf: (e: MarketEntry) => number = (e) => e.awareness,
): PoolBreakdown {
  const K = balance.market;
  const list = [...(view.byCategory.get(categoryId) ?? []), ...extra].filter((e) => e.sellable && ownerServes(e.owner, seg));
  let fMax = 0;
  for (const e of list) fMax = Math.max(fMax, featureScore(seg, e));
  const fFront = frontierOf(view.frontier, seg.id, categoryId);
  const fRef = featureRef(fMax, fFront, view.frontierFrac);
  const parts = list.map((e) => utilityParts(seg, e, fRef, constUtility(view, e, K), balance));
  const shares = new Array<number>(list.length).fill(0);
  const inside = logitShares(
    parts.map((p) => p.total),
    list.map(awarenessOf),
    seg.U0,
    K,
    shares,
  );
  return { segment: seg, categoryId, spend: seg.size * (seg.mix[categoryId] ?? 0), entries: list, parts, shares, fMax, fFront, fRef, inside };
}
