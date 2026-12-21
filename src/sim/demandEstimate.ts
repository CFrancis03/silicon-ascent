// Display-only demand and revenue estimates (M26 M1): the one estimator behind every forward-looking revenue
// figure (marketing preview, designer quote, successor table, price preview). It follows the market system's
// own path (systems/market.ts `marketSystem` + `runPools`) for one product, week by week:
//   1. awareness steps with `nextAwareness` (spend, brand, word of mouth, launch buzz), freshness decays;
//   2. every segment that buys the category and that the owner serves prices the product in its pool
//      (`poolBreakdown`: the same utility terms and logit), off-target segments included;
//   3. the pool's $ is turned into units (or users) with Q = size × mix / (ref × baseInsideShare), and the
//      product sells at its own price (or earns its revenue per user);
//   4. the channel's fulfillment capacity caps what is sold, with the other products' load held at last week's (a
//      fulfilment contract ramps toward its target as in the market step, and its fee joins the cost of sales);
//   5. user stocks adopt / churn toward the wanted users, the installed base decays and grows.
// Everything else on the market (rivals, segment sizes, the player's other products) is held as it is now, so
// this is an estimate, not a forecast. Pure; scratch copies only, nothing in the view or the state is mutated.
import type { Balance } from '../data/balance';
import { awarenessDriversInto, nextAwareness, ownerServes, poolBreakdown } from './market';
import type { AwarenessDrivers, MarketEntry, MarketView } from './market';
import { computeShortfallFrac } from './economy';
import { modOf } from './modifiers';
import { channelLoadFactor, channelOf, contentIndex, eraAt, isLiveStage, isUserStock, maintenanceRevenue, platformFeeRate, revenuePerUserWeek } from './products';
import type { BusinessModel, Channel, DeepReadonly, GameData, GameState, ProductCategory } from './types';

/** One projected week of one product. */
export interface WeekEstimate {
  awareness: number;
  /** Share of the target segment's pool. */
  targetShare: number;
  /** Units per week (unit sales) or users (user stock) buyers want, before the capacity cap. */
  wanted: number;
  /** Unconstrained $/week (the market's `demand`: wanted × price, or wanted users × revenue per user). */
  demand: number;
  /** Share of the demand the channel can fulfil (1 = all). */
  fill: number;
  /** Revenue booked that week: units sold × price (+ licensing maintenance), or users × revenue per user. */
  revenue: number;
  /** Revenue once a user stock has caught up with the wanted users (= `revenue` for unit sales). */
  settled: number;
  /** Units sold that week (0 for user stocks). */
  units: number;
  /** Cost of sales that week: units × unit cost + fulfillment + platform fees paid (the market's `cogs`). */
  cogs: number;
  /** revenue − cogs − the marketing budget. */
  profit: number;
  /** Users at the end of that week (user stocks; unit sales keep their users). */
  users: number;
}

/** A channel's fulfilment contract as the market step will ramp it (midlate-game.md §3), $/week of capacity. */
export interface ContractRoom {
  inHouse: number;
  /** Contracted capacity last week. */
  cap: number;
  target: number;
  /** Most it can reach (held at last week's in-house capacity × maxMult). */
  limit: number;
  ramp: number;
  /** Fee on the contract-carried share of sales. */
  fee: number;
}

/** The fulfillment channel the product sells through: capacity and the load of every other product on it ($/week). */
export interface ChannelRoom {
  cap: number;
  otherLoad: number;
  /** The channel's contract, when it has one (cap then = inHouse + the ramped contract each week). */
  contract?: ContractRoom;
  /**
   * M39 C (support, market.service on): no fill cap; the load beyond `inHouse` (the others' reference load plus this
   * product's users × reference revenue per user) is outsourced at `over` per $ (service.over × M('serviceOverflowCost')).
   */
  service?: { inHouse: number; over: number };
}

export interface EstimateOptions {
  /** Weeks to project (default 1: next week). */
  weeks?: number;
  /** Hold awareness at this value instead of stepping it (marketing preview "at awareness X"). */
  awareness?: number;
  /** The entry is hypothetical (a draft): it is added to its pools instead of replacing itself. */
  isExtra?: boolean;
  /** A draft launches now: launch buzz from week 0, and it counts as one more live product of its owner. */
  launching?: boolean;
  /** Capacity of its channel; null = no cap (fill 1). */
  channel?: ChannelRoom | null;
  /** Compute-capped share for user stocks that need compute (1 = none short). */
  computeOk?: number;
}

/**
 * The channel a (category, model) sells through: last week's capacity and the load of every live player product
 * on it except `exclude` (the product being estimated, or a predecessor it replaces).
 */
export function channelRoom(
  state: GameState,
  data: GameData,
  balance: DeepReadonly<Balance>,
  cat: ProductCategory,
  model: BusinessModel,
  exclude: readonly string[],
): ChannelRoom & { channel: Channel } {
  const K = balance.market;
  const channel = channelOf(cat, model);
  const cap = state.market.capacity[channel];
  const idx = contentIndex(data);
  let own = 0;
  for (const p of state.products) {
    if (!exclude.includes(p.id) || !isLiveStage(p.stage)) continue;
    const pc = idx.categories.get(p.categoryId);
    if (pc && channelOf(pc, p.businessModel) === channel) own += p.last.demand * channelLoadFactor(pc, p.businessModel, K);
  }
  if (channel === 'support' && K.service.enabled) {
    // M39 C: the market measures the support load at reference prices (capacity.load is L_ref).
    let ownRef = 0;
    for (const p of state.products) {
      if (!exclude.includes(p.id) || !isLiveStage(p.stage)) continue;
      const pc = idx.categories.get(p.categoryId);
      if (!pc || channelOf(pc, p.businessModel) !== channel) continue;
      const r = eraAt(pc.refPrice, state.world.era);
      ownRef += p.users * revenuePerUserWeek(p.businessModel, r, r, state.company.data.amount, modOf(state.research.modifiers, 'adRevenue'), K, balance.economy.dataRef, balance.time.weeksPerYear);
    }
    const over = K.service.over * modOf(state.research.modifiers, 'serviceOverflowCost');
    return { channel, cap: cap.inHouse, otherLoad: Math.max(0, cap.load - ownRef), service: { inHouse: cap.inHouse, over } };
  }
  const k = state.company.contracts[channel];
  const C = K.contracts;
  const contract: ContractRoom | undefined =
    k.cap > 0 || k.target > 0 ? { inHouse: cap.inHouse, cap: k.cap, target: k.target, limit: cap.limit, ramp: C.ramp, fee: C.fee[channel] } : undefined;
  return { channel, cap: cap.cap, otherLoad: Math.max(0, cap.load - own), ...(contract ? { contract } : {}) };
}

/** Share of compute-hungry user-stock demand that compute can serve this week (1 = no shortfall). */
export function computeOkOf(state: GameState): number {
  return 1 - computeShortfallFrac(state.company.compute);
}

const AWARE: AwarenessDrivers = { sov: 0, brand: 0, wom: 0, buzz: 0, x: 0 };

/**
 * Projects one product `opts.weeks` weeks ahead along the market system's demand path (see the header). Week 0 is
 * the next market step from the view's state. `entry` is not modified.
 */
export function projectRevenue(
  view: MarketView,
  entry: MarketEntry,
  balance: DeepReadonly<Balance>,
  opts: EstimateOptions = {},
): WeekEstimate[] {
  const K = balance.market;
  const P = balance.products;
  const W = balance.time.weeksPerYear;
  const weeks = Math.max(1, Math.floor(opts.weeks ?? 1));
  const owner = opts.launching ? { ...entry.owner, liveProducts: entry.owner.liveProducts + 1 } : entry.owner;
  const e: MarketEntry = { ...entry, owner, ...(opts.launching ? { launchedTick: view.tick } : {}) };
  // A private view in which `e` stands in for the entry (or joins its pools, for a draft) and the other products
  // in its category are scratch copies whose awareness and freshness step each week as the market's do.
  const others = (view.byCategory.get(e.catId) ?? []).filter((x) => x.id !== e.id).map((x) => ({ ...x }));
  const byCategory = new Map(view.byCategory);
  byCategory.set(e.catId, [...others, e]);
  const byId = new Map(view.byId);
  for (const x of others) byId.set(x.id, x);
  byId.set(e.id, e);
  let hostedCount = view.hostedCount;
  if (opts.isExtra && e.platformId !== null) {
    hostedCount = new Map(hostedCount);
    hostedCount.set(e.platformId, (hostedCount.get(e.platformId) ?? 0) + 1);
  }
  const v: MarketView = { ...view, byCategory, byId, hostedCount };
  const otherTarget = others.map((x) => v.segmentById.get(x.targetSegmentId));
  const otherShare = others.map((x) => x.lastTargetShare);
  const target = v.segmentById.get(e.targetSegmentId);
  const ref = eraAt(e.cat.refPrice, v.era);
  const stock = isUserStock(e.model);
  const loadFactor = channelLoadFactor(e.cat, e.model, K);
  const decay = 1 - 1 / Math.max(1, e.cat.lifespanWeeks);
  const computeOk = stock && e.cat.computePerKUser > 0 ? (opts.computeOk ?? 1) : 1;
  const fulfill = K.fulfillCost[channelOf(e.cat, e.model)];
  const host = e.platformId === null ? undefined : v.byId.get(e.platformId);
  const feeRate = host && host.owner.id !== e.owner.id && host.owner.collectsFees ? platformFeeRate(host.cat, host.owner.m.platformFee, K) : 0;
  const segs = v.segments.filter((s) => (s.mix[e.catId] ?? 0) > 0 && ownerServes(e.owner, s));
  const room = opts.channel ?? null;
  const k0 = room?.contract;
  let contracted = k0?.cap ?? 0;
  const out: WeekEstimate[] = [];
  for (let k = 0; k < weeks; k++) {
    for (let j = 0; j < others.length; j++) {
      const x = others[j] as MarketEntry;
      x.awareness = nextAwareness(x.awareness, awarenessDriversInto(v, x, otherTarget[j], balance, AWARE).x, K);
      x.freshness *= 1 - K.freshDecay * (x.milk ? P.milk.freshMult : 1);
    }
    e.awareness = opts.awareness ?? nextAwareness(e.awareness, awarenessDriversInto(v, e, target, balance, AWARE).x, K);
    e.freshness *= 1 - K.freshDecay * (e.milk ? P.milk.freshMult : 1);
    let wanted = 0;
    let targetShare = 0;
    if (e.sellable && ref > 0) {
      for (const seg of segs) {
        const pb = poolBreakdown(v, seg, e.catId, balance);
        const i = pb.entries.indexOf(e);
        if (i < 0) continue;
        const sh = pb.shares[i] as number;
        for (let j = 0; j < others.length; j++) {
          if (otherTarget[j] !== seg) continue;
          const q = pb.entries.indexOf(others[j] as MarketEntry);
          if (q >= 0) otherShare[j] = pb.shares[q] as number;
        }
        const Q = (seg.size * (seg.mix[e.catId] ?? 0)) / (ref * K.baseInsideShare);
        wanted += stock ? Q * sh : (Q / W) * sh;
        if (seg.id === e.targetSegmentId) targetShare = sh;
      }
    }
    const rpu = stock ? revenuePerUserWeek(e.model, e.price, ref, e.owner.data, e.owner.m.adRevenue, K, balance.economy.dataRef, W) : 0;
    const rpuRef = room?.service ? revenuePerUserWeek(e.model, ref, ref, e.owner.data, e.owner.m.adRevenue, K, balance.economy.dataRef, W) : 0;
    const demand = stock ? wanted * rpu : wanted * e.price;
    let cap = room ? room.cap : 0;
    if (k0) {
      contracted = Math.max(0, Math.min(k0.limit, contracted + k0.ramp * (k0.target - contracted)));
      cap = k0.inHouse + contracted;
    }
    // M39 C: a served support product is never capped by support; it pays for the outsourced part of its load instead.
    const svc = room?.service;
    const lrefE = svc ? e.users * rpuRef : 0;
    const outsourced = svc ? Math.max(0, 1 - svc.inHouse / Math.max(1, (room?.otherLoad ?? 0) + lrefE)) : 0;
    const load = room && !svc ? room.otherLoad + demand * loadFactor : 0;
    const chFill = room && !svc ? Math.min(1, cap / Math.max(1, load)) : 1;
    const fill = Math.min(computeOk, chFill);
    const served = chFill * load;
    const contractFee = k0 && contracted > 0 ? (Math.max(0, served - k0.inHouse) / Math.max(1, served)) * k0.fee : 0;
    let revenue: number;
    let settled: number;
    let units = 0;
    let sales: number;
    if (stock) {
      const want = wanted * fill;
      const churn = K.churnRate * e.owner.m.churn * (svc ? 1 + K.service.churnK * outsourced : 1) * (e.milk ? P.milk.churnMult : 1);
      const rate = want > e.users ? K.adoptRate : churn;
      e.users = Math.max(0, e.users + (want - e.users) * rate);
      e.installedBase *= decay;
      revenue = e.users * rpu;
      sales = revenue;
      settled = want * rpu;
    } else {
      units = wanted * fill;
      sales = units * e.price;
      revenue = sales + maintenanceRevenue(e.model, e.installedBase, e.price, ref, K, W);
      settled = revenue;
      e.installedBase = e.installedBase * decay + units;
    }
    // M39 G: as the market, only softwareRevenueShare of a software product's revenue is booked.
    const share = e.owner.m.softwareRevenueShare;
    if (share !== 1 && e.cat.kind === 'software') {
      sales *= share;
      revenue *= share;
      settled *= share;
    }
    e.lastTargetShare = targetShare;
    for (let j = 0; j < others.length; j++) (others[j] as MarketEntry).lastTargetShare = otherShare[j] as number;
    const serviceOut = svc ? svc.over * outsourced * lrefE : 0;
    const cogs = units * e.unitCost + sales * ((svc ? K.service.base : fulfill) + contractFee) + serviceOut + revenue * feeRate;
    out.push({ awareness: e.awareness, targetShare, wanted, demand, fill, revenue, settled, units, users: e.users, cogs, profit: revenue - cogs - e.marketingBudget });
  }
  return out;
}

/** Mean revenue over projected weeks (0 for none). */
export function meanRevenue(weeks: readonly WeekEstimate[]): number {
  if (weeks.length === 0) return 0;
  let t = 0;
  for (const w of weeks) t += w.revenue;
  return t / weeks.length;
}
