// Pipeline step 5 — market (docs/specs/market.md §5): segment sizes with era drift, awareness, utility,
// logit share with awareness as consideration, unconstrained demand, fulfillment capacity (player
// channels / rival aggregate capacity) capping realized revenue, user stocks, platform fees, COGS,
// stockout reputation, compute/data, victory share EMAs, lifecycle labels. One O(products) pass plus
// one O(products × segments) pool pass; no randomness.
import { computeShortfallFrac } from '../economy';
import { buildMarketView, awarenessDrivers, constUtility, logitShares, nextAwareness, ownerServes } from '../market';
import type { ConstUtility, MarketEntry, MarketView } from '../market';
import { clamp } from '../math';
import { modOf } from '../modifiers';
import type { MarketBalance } from '../products';
import {
  channelLoadFactor,
  channelOf,
  eraAt,
  isUserStock,
  lifecycleStage,
  maintenanceRevenue,
  platformFeeRate,
  revenuePerUserWeek,
} from '../products';
import { CHANNELS } from '../types';
import type {
  Channel,
  ChannelCapacity,
  GameState,
  LogEntry,
  MarketResult,
  MarketState,
  ProductState,
  RivalProduct,
  RivalState,
  System,
} from '../types';

const CHANNEL_INDEX: Readonly<Record<Channel, number>> = { ops: 0, sales: 1, support: 2 };
/**
 * Scratch buffers reused across calls (an allocation saving only: the system is synchronous, every
 * buffer is zeroed when taken, and none is stored in state). `zeros` hands out the next one.
 */
const scratch: Float64Array[] = [];
let scratchNext = 0;
const MIN_SCRATCH = 64;
function zeros(n: number): Float64Array {
  let b = scratch[scratchNext];
  if (!b || b.length < n) {
    b = new Float64Array(Math.max(n, MIN_SCRATCH, 2 * (b?.length ?? 0)));
    scratch[scratchNext] = b;
  } else {
    b.fill(0, 0, n);
  }
  scratchNext += 1;
  return b;
}
/** Shares/EMAs below this are dropped from the owner maps (keeps them small; not a tunable). */
const SHARE_EPS = 1e-9;

export const marketSystem: System = (state, ctx) => {
  scratchNext = 0;
  const B = ctx.balance;
  const K = B.market;
  const P = B.products;
  const W = B.time.weeksPerYear;
  const scale = B.economy.scaleMax;
  const qMax = P.qualityMax;
  const tick = state.tick;
  const co = state.company;
  const view = buildMarketView(state, ctx.data, B);
  const { entries, segments, owners } = view;
  const era = view.era;
  const n = entries.length;
  const nSeg = segments.length;

  // 3. Awareness (from last week's target share) and freshness decay.
  for (const e of entries) {
    e.awareness = nextAwareness(e.awareness, awarenessDrivers(view, e, B).x, K);
    e.freshness *= 1 - K.freshDecay;
  }

  // 4. Segment-independent utility terms, and per-product scalars the pool loop reads.
  const cu: ConstUtility[] = entries.map((e) => constUtility(view, e, K));
  const qTerm = zeros(n);
  const brandC = zeros(n);
  const brandE = zeros(n);
  const priceB = zeros(n);
  const constU = zeros(n);
  const aware = zeros(n);
  const target = zeros(n);
  const stockFlag = zeros(n);
  for (const e of entries) {
    const i = e.idx;
    const c = cu[i] as ConstUtility;
    qTerm[i] = e.quality / qMax;
    brandC[i] = e.brand.consumer / scale;
    brandE[i] = e.brand.enterprise / scale;
    priceB[i] = c.pricePerBeta;
    constU[i] = c.total;
    aware[i] = e.awareness;
    target[i] = view.segmentById.get(e.targetSegmentId)?.idx ?? -1;
    stockFlag[i] = isUserStock(e.model) ? 1 : 0;
  }

  // 4–6. Pools (segment × category): utility, logit share, desired units/users.
  const share = zeros(n * nSeg);
  const contrib = zeros(n * nSeg);
  const desired = zeros(n);
  const targetShare = zeros(n);
  const relF = zeros(n);
  runPools(view, K, W, { qTerm, brandC, brandE, priceB, constU, aware, target, stockFlag }, { share, contrib, desired, targetShare, relF });

  // 6. Demand (unconstrained weekly revenue) and channel loads.
  const rpu = zeros(n);
  const demand = zeros(n);
  const chan = zeros(n);
  const load = [0, 0, 0];
  const ownerDemand = zeros(owners.length);
  for (const e of entries) {
    const i = e.idx;
    const ch = channelOf(e.cat, e.model);
    chan[i] = CHANNEL_INDEX[ch];
    if (isUserStock(e.model)) {
      rpu[i] = revenuePerUserWeek(e.model, e.price, eraAt(e.cat.refPrice, era), e.owner.data, e.owner.m.adRevenue, K, B.economy.dataRef, W);
      demand[i] = (desired[i] as number) * (rpu[i]);
    } else {
      demand[i] = (desired[i] as number) * e.price;
    }
    if (e.isPlayer) load[CHANNEL_INDEX[ch]] = (load[CHANNEL_INDEX[ch]] as number) + (demand[i]) * channelLoadFactor(e.cat, e.model, K);
    ownerDemand[e.owner.idx] = (ownerDemand[e.owner.idx] as number) + (demand[i]);
  }

  // 6b. Fulfillment capacity: player channels; rivals one aggregate capacity each.
  const pmods = state.research.modifiers;
  const capMods = [modOf(pmods, 'opsCapacity'), modOf(pmods, 'salesEff'), modOf(pmods, 'supportCapacity')];
  const capPerOut = eraAt(K.capPerOut, era);
  const capacity = {} as Record<Channel, ChannelCapacity>;
  const chFill = [1, 1, 1];
  for (const ch of CHANNELS) {
    const c = CHANNEL_INDEX[ch];
    const cap = (K.founderCap + co.functions[ch]) * capPerOut * K.channelMult[ch] * (capMods[c] as number);
    const l = load[c] as number;
    const fill = Math.min(1, cap / Math.max(1, l));
    chFill[c] = fill;
    capacity[ch] = { cap, load: l, fill };
  }
  const computeOk = 1 - computeShortfallFrac(co.compute);
  const ownerFill = owners.map((o) => (o.isPlayer ? 1 : Math.min(1, o.capacity / Math.max(1, ownerDemand[o.idx] as number))));

  // Realized sales, user stocks, installed base, fulfillment cost.
  const fill = zeros(n);
  const units = zeros(n);
  const users = zeros(n);
  const ib = zeros(n);
  const revenue = zeros(n);
  const cogs = zeros(n);
  const feeRevenue = zeros(n);
  const feesPaid = zeros(n);
  const ownerServed = zeros(owners.length);
  for (const e of entries) {
    const i = e.idx;
    const c = chan[i] as number;
    let f = e.isPlayer ? (chFill[c] as number) : (ownerFill[e.owner.idx] as number);
    if (e.isPlayer && isUserStock(e.model) && e.cat.computePerKUser > 0) f = Math.min(f, computeOk);
    fill[i] = f;
    ownerServed[e.owner.idx] = (ownerServed[e.owner.idx] as number) + (demand[i] as number) * f;
    const decay = 1 - 1 / Math.max(1, e.cat.lifespanWeeks);
    let sales: number;
    if (isUserStock(e.model)) {
      const target = (desired[i] as number) * f;
      const rate = target > e.users ? K.adoptRate : K.churnRate * e.owner.m.churn;
      users[i] = Math.max(0, e.users + (target - e.users) * rate);
      ib[i] = e.installedBase * decay;
      sales = (users[i]) * (rpu[i] as number);
      revenue[i] = sales;
    } else {
      units[i] = (desired[i] as number) * f;
      users[i] = e.users;
      sales = (units[i]) * e.price;
      revenue[i] = sales + maintenanceRevenue(e.model, e.installedBase, e.price, eraAt(e.cat.refPrice, era), K, W);
      ib[i] = e.installedBase * decay + (units[i]);
    }
    cogs[i] = (units[i] as number) * e.unitCost + sales * K.fulfillCost[CHANNELS[c] as Channel];
  }

  // 7. Platform fees (hosted on someone else's platform whose owner collects fees).
  // 9b. Hosted revenue per platform owner (Legacy victory).
  const hostedByOwner = zeros(owners.length);
  let hostedTotal = 0;
  for (const e of entries) {
    const i = e.idx;
    if (e.cat.hostCategories.length > 0) hostedTotal += revenue[i] as number;
    if (e.platformId === null) continue;
    const host = view.byId.get(e.platformId);
    if (!host) continue;
    hostedByOwner[host.owner.idx] = (hostedByOwner[host.owner.idx] as number) + (revenue[i] as number);
    if (host.owner === e.owner || !host.owner.collectsFees) continue;
    const fee = (revenue[i] as number) * platformFeeRate(host.cat, host.owner.m.platformFee, K);
    feeRevenue[host.idx] = (feeRevenue[host.idx] as number) + fee;
    feesPaid[i] = (feesPaid[i] as number) + fee;
    cogs[i] = (cogs[i] as number) + fee;
  }

  // 8. Stockouts (per owner EMA of unfilled demand); player-level results.
  const stockoutEma: Record<string, number> = {};
  for (const o of owners) {
    const d = ownerDemand[o.idx] as number;
    const unfilled = (d - (ownerServed[o.idx] as number)) / Math.max(1, d);
    const prev = state.market.stockoutEma[o.id] ?? 0;
    stockoutEma[o.id] = prev + K.stockoutAlpha * (unfilled - prev);
  }
  const logs: LogEntry[] = [];
  const playerEma = stockoutEma.player ?? 0;
  const repDrain = K.stockoutRep * Math.max(0, playerEma - K.stockoutTolerance);

  let revenueTotal = 0;
  let cogsTotal = 0;
  let marketingTotal = 0;
  let computeDemand = state.research.computeDemand;
  let dataGained = 0;
  let winsLosses = co.winsLosses;
  const computeNeed = modOf(pmods, 'computeNeed');
  const dataGain = modOf(pmods, 'dataGain');
  const products: ProductState[] = state.products.slice();
  const rivalProducts = new Map<number, RivalProduct[]>();

  for (const e of entries) {
    const i = e.idx;
    const shareBySegment: Record<string, number> = {};
    for (const seg of segments) {
      const s = share[i * nSeg + seg.idx] as number;
      if (s > 0) shareBySegment[seg.id] = s;
    }
    const stock = isUserStock(e.model);
    const compute = ((((stock ? (desired[i] as number) : 0) + (ib[i] as number)) / K.usersPerK) * e.cat.computePerKUser);
    const data = ((users[i] as number) / K.usersPerK) * e.cat.dataPerKUser;
    const last: MarketResult = {
      units: units[i] as number,
      revenue: revenue[i] as number,
      feeRevenue: feeRevenue[i] as number,
      feesPaid: feesPaid[i] as number,
      cogs: cogs[i] as number,
      demand: demand[i] as number,
      fill: fill[i] as number,
      shareBySegment,
      computeDemand: compute * e.owner.m.computeNeed,
      dataGained: data * e.owner.m.dataGain,
    };
    if (e.isPlayer) {
      const p = products[e.productIdx] as ProductState;
      revenueTotal += last.revenue + last.feeRevenue;
      cogsTotal += last.cogs;
      marketingTotal += p.marketingBudget;
      computeDemand += compute * computeNeed;
      dataGained += data * dataGain;
      const ts = targetShare[i] as number;
      const shareEma = p.shareEma + K.shareEma * (ts - p.shareEma);
      let wonShare = p.wonShare;
      if (!wonShare && ts > K.winShare) {
        wonShare = true;
        winsLosses += K.winMorale;
        logs.push({ tick, kind: 'good', text: `${p.name} is a hit: it leads its market.` });
      }
      if (p.launchedTick !== null && tick - p.launchedTick === P.launchWeeks && ts < K.flopShare) {
        winsLosses -= K.flopMorale;
        logs.push({ tick, kind: 'bad', text: `${p.name} flopped: hardly anyone is buying it.` });
      }
      products[e.productIdx] = {
        ...p,
        awareness: e.awareness,
        freshness: e.freshness,
        users: users[i] as number,
        installedBase: ib[i] as number,
        shareEma,
        wonShare,
        stage: lifecycleStage(p.launchedTick ?? tick, tick, e.freshness, relF[i] as number, p.shareEma, shareEma, P),
        last,
      };
    } else {
      const r = e.owner.rivalIdx;
      let list = rivalProducts.get(r);
      if (!list) {
        list = (state.rivals[r] as RivalState).products.slice();
        rivalProducts.set(r, list);
      }
      const rp = list[e.productIdx] as RivalProduct;
      list[e.productIdx] = {
        ...rp,
        awareness: e.awareness,
        freshness: e.freshness,
        users: users[i] as number,
        installedBase: ib[i] as number,
        last,
      };
    }
  }
  let rivals = state.rivals;
  if (rivalProducts.size > 0) {
    rivals = state.rivals.map((r, idx) => {
      const list = rivalProducts.get(idx);
      return list ? { ...r, products: list } : r;
    });
  }

  // 9. Victory metrics: segment revenue shares and Legacy hosted shares (EMAs, realized revenue).
  // A product's revenue is attributed to segments in proportion to its desired units/users there.
  const segmentShares: Record<string, Record<string, number>> = {};
  const ownerSegRev = zeros(owners.length * nSeg);
  const segRev = zeros(nSeg);
  for (const e of entries) {
    const at = e.idx * nSeg;
    let t = 0;
    for (let j = 0; j < nSeg; j++) t += contrib[at + j] as number;
    if (t <= 0) continue;
    const perUnit = (revenue[e.idx] as number) / t;
    const ob = e.owner.idx * nSeg;
    for (let j = 0; j < nSeg; j++) {
      const r = (contrib[at + j] as number) * perUnit;
      if (r === 0) continue;
      ownerSegRev[ob + j] = (ownerSegRev[ob + j] as number) + r;
      segRev[j] = (segRev[j] as number) + r;
    }
  }
  for (const seg of segments) {
    segmentShares[seg.id] = emaShares(state.market.segmentShares[seg.id], owners, ownerSegRev, seg.idx, nSeg, segRev[seg.idx] as number, K.shareEma);
  }
  const legacyShare = emaShares(state.market.legacyShare, owners, hostedByOwner, 0, 1, hostedTotal, K.shareEma);
  const hostedRevenue: Record<string, number> = {};
  for (const o of owners) if ((hostedByOwner[o.idx] as number) > 0) hostedRevenue[o.id] = hostedByOwner[o.idx] as number;

  const marketSegments: MarketState['segments'] = {};
  for (const seg of segments) marketSegments[seg.id] = { size: seg.size, weeksInEra: seg.weeksInEra + 1 };

  const reputation =
    repDrain > 0 ? { ...co.reputation, consumer: clamp(co.reputation.consumer - repDrain, 0, scale) } : co.reputation;
  const next: GameState = {
    ...state,
    products,
    rivals,
    market: {
      segments: marketSegments,
      segmentShares,
      legacyShare,
      stockoutEma,
      capacity,
      hostedRevenue,
      hostedTotal,
    },
    company: {
      ...co,
      reputation,
      revenueLastWeek: revenueTotal,
      cogsLastWeek: cogsTotal,
      marketingLastWeek: marketingTotal,
      compute: computeDemand === co.compute.demand ? co.compute : { ...co.compute, demand: computeDemand },
      data: dataGained > 0 ? { ...co.data, amount: co.data.amount + dataGained } : co.data,
      winsLosses: clamp(winsLosses, -B.economy.winsLossesMax, B.economy.winsLossesMax),
    },
  };
  return logs.length > 0 ? { ...next, log: state.log.concat(logs) } : next;
};

/**
 * EMA of each owner's share `value[offset + o.idx × stride] / total` (0 when total is 0), over the
 * owners seen before and now. Owners whose EMA has decayed to nothing are dropped.
 */
function emaShares(
  prev: Readonly<Record<string, number>> | undefined,
  owners: readonly { idx: number; id: string }[],
  value: Float64Array,
  offset: number,
  stride: number,
  total: number,
  alpha: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of owners) {
    const target = total > 0 ? (value[offset + o.idx * stride] as number) / total : 0;
    const old = prev?.[o.id] ?? 0;
    const v = old + alpha * (target - old);
    if (v > SHARE_EPS) out[o.id] = v;
  }
  if (prev) {
    for (const id in prev) {
      if (out[id] !== undefined || isOwner(owners, id)) continue;
      const v = (prev[id] ?? 0) * (1 - alpha);
      if (v > SHARE_EPS) out[id] = v;
    }
  }
  return out;
}

function isOwner(owners: readonly { id: string }[], id: string): boolean {
  for (const o of owners) if (o.id === id) return true;
  return false;
}

/** Per-product scalars the pool loop reads (indexed by MarketEntry.idx). */
interface PoolInputs {
  qTerm: Float64Array;
  brandC: Float64Array;
  brandE: Float64Array;
  priceB: Float64Array;
  constU: Float64Array;
  aware: Float64Array;
  target: Float64Array;
  stockFlag: Float64Array;
}

/** Pool outputs: share/contrib are [entry × segment]; the rest per entry. Zeroed by the caller. */
interface PoolOutputs {
  share: Float64Array;
  contrib: Float64Array;
  desired: Float64Array;
  targetShare: Float64Array;
  relF: Float64Array;
}

/**
 * §5.4–5.6 for every (segment, category) pool: utility, logit share with awareness, desired units
 * (one-time/licensing, per week) or users (user stock). Kept separate from the system body so the JIT
 * optimizes this hot loop on its own.
 */
function runPools(view: MarketView, K: MarketBalance, W: number, inp: PoolInputs, out: PoolOutputs): void {
  const { entries, segments, owners } = view;
  const n = entries.length;
  const nSeg = segments.length;
  const era = view.era;
  const { qTerm, brandC, brandE, priceB, constU, aware, target, stockFlag } = inp;
  const { share, contrib, desired, targetShare, relF } = out;
  for (const e of entries) relF[e.idx] = e.sellable ? 1 : 0;
  const pIdx = zeros(n);
  const F = zeros(n);
  const U = zeros(n);
  const A = zeros(n);
  const S = zeros(n);
  const serves = zeros(owners.length);
  for (const seg of segments) {
    const consumer = seg.track === 'consumer';
    const fw = seg.fwNz;
    const fwIdx = seg.fwIdx;
    for (const o of owners) serves[o.idx] = ownerServes(o, seg) ? 1 : 0;
    for (const catId of seg.cats) {
      const list = view.byCategory.get(catId);
      if (!list) continue;
      let m = 0;
      let fMax = 0;
      for (const e of list) {
        if (!e.sellable || serves[e.owner.idx] === 0) continue;
        const dims = e.dims;
        let f = 0;
        for (let q = 0; q < fwIdx.length; q++) f += (fw[q] as number) * (dims[fwIdx[q] as number] as number);
        pIdx[m] = e.idx;
        F[m] = f;
        m += 1;
        if (f > fMax) fMax = f;
      }
      if (m === 0) continue;
      const featK = fMax > 0 ? K.betaFeature / fMax : 0;
      for (let k = 0; k < m; k++) {
        const i = pIdx[k] as number;
        U[k] =
          featK * (F[k] as number) +
          seg.qW * (qTerm[i] as number) +
          (consumer
            ? seg.bW * (brandC[i] as number) + (entries[i] as MarketEntry).brandMod.consumer
            : seg.bW * (brandE[i] as number) + (entries[i] as MarketEntry).brandMod.enterprise) +
          seg.betaP * (priceB[i] as number) +
          (constU[i] as number) -
          (target[i] === seg.idx ? 0 : K.offTarget);
        A[k] = aware[i] as number;
      }
      logitShares(U, A, seg.U0, K, S, m);
      const ref = eraAt((entries[pIdx[0] as number] as MarketEntry).cat.refPrice, era);
      const Q = ref > 0 ? (seg.size * (seg.mix[catId] ?? 0)) / (ref * K.baseInsideShare) : 0; // units/yr or users
      const QW = Q / W;
      for (let k = 0; k < m; k++) {
        const i = pIdx[k] as number;
        const sh = S[k] as number;
        const amount = stockFlag[i] === 1 ? Q * sh : QW * sh;
        const at = i * nSeg + seg.idx;
        share[at] = sh;
        contrib[at] = amount;
        desired[i] = (desired[i] as number) + amount;
        if (target[i] === seg.idx) {
          targetShare[i] = sh;
          relF[i] = fMax > 0 ? (F[k] as number) / fMax : 0;
        }
      }
    }
  }

}
