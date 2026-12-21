// Pipeline step 5 — market (docs/specs/market.md §5): segment sizes with era drift, awareness, utility,
// logit share with awareness as consideration, unconstrained demand, fulfillment capacity (player
// channels / rival aggregate capacity) capping realized revenue, user stocks, platform fees, COGS,
// stockout reputation, compute/data, victory share EMAs, lifecycle labels. A few O(products) passes plus
// one pass over the (segment, category) pools; no randomness.
//
// Performance: this runs every tick for every live product (player and rivals), so the per-product work
// lives in flat scratch arrays, segment participation is recorded once by the pool pass, and helpers from
// other modules are called once per product rather than once per (product, segment).
import * as economyModule from '../economy';
import * as marketModule from '../market';
import type { AwarenessDrivers, ConstUtility, MarketView } from '../market';
import * as mathModule from '../math';
import * as modifiersModule from '../modifiers';
import type { MarketBalance } from '../products';
import * as productsModule from '../products';
import * as typesModule from '../types';
import type {
  Burn,
  Channel,
  ChannelCapacity,
  ChannelContract,
  ComputeState,
  GameState,
  LogEntry,
  MarketResult,
  MarketState,
  ProductState,
  RivalProduct,
  RivalState,
  System,
} from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { computeShortfallFrac } = economyModule;
const { awarenessDriversInto, buildMarketView, constUtilityInto, logitShares, nextAwareness, ownerServes } = marketModule;
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { channelLoadFactor, channelOf, emaStep, eraAt, isUserStock, lifecycleStage, maintenanceRevenue, platformFeeRate, revenuePerUserWeek, revenueStage } = productsModule;
const { CHANNELS } = typesModule;

const CHANNEL_INDEX: Readonly<Record<Channel, number>> = { ops: 0, sales: 1, support: 2 };
const SUPPORT = CHANNEL_INDEX.support;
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
/** Scratch records for the per-product helpers (overwritten for every product, never stored). */
const AWARE: AwarenessDrivers = { sov: 0, brand: 0, wom: 0, buzz: 0, x: 0 };
const CONST_U: ConstUtility = { pricePerBeta: 0, fresh: 0, network: 0, ecosystem: 0, host: 0, sales: 0, ads: 0, total: 0 };
/** Shares/EMAs below this are dropped from the owner maps (keeps them small; not a tunable). */
const SHARE_EPS = 1e-9;
/** $/week: a contract ramp closer than this to its target lands on it (float tidiness, not a tunable). */
const CONTRACT_SNAP = 1;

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
  const fulfillCost = CHANNELS.map((ch) => K.fulfillCost[ch]);

  // 3. Awareness (from last week's target share) and freshness decay; 4. segment-independent utility
  // terms and the per-product scalars the pool loop reads. (Const utility reads only the product's own
  // freshness and its host's stocks, so one pass does both.)
  const qTerm = zeros(n);
  const brandC = zeros(n);
  const brandE = zeros(n);
  const modC = zeros(n);
  const modE = zeros(n);
  const priceB = zeros(n);
  const constU = zeros(n);
  const lockU = zeros(n);
  const aware = zeros(n);
  const target = zeros(n);
  const stockFlag = zeros(n);
  const ref = zeros(n);
  const chan = zeros(n);
  for (const e of entries) {
    const i = e.idx;
    const seg = view.segmentById.get(e.targetSegmentId);
    e.awareness = nextAwareness(e.awareness, awarenessDriversInto(view, e, seg, B, AWARE).x, K);
    // M39 B3: a milked product goes stale milk.freshMult × faster.
    e.freshness *= 1 - K.freshDecay * (e.milk ? P.milk.freshMult : 1);
    const c = constUtilityInto(view, e, K, CONST_U);
    qTerm[i] = e.quality / qMax;
    brandC[i] = e.brand.consumer / scale;
    brandE[i] = e.brand.enterprise / scale;
    modC[i] = e.brandMod.consumer;
    modE[i] = e.brandMod.enterprise;
    priceB[i] = c.pricePerBeta;
    constU[i] = c.total;
    lockU[i] = e.lockBonus;
    aware[i] = e.awareness;
    target[i] = seg?.idx ?? -1;
    stockFlag[i] = isUserStock(e.model) ? 1 : 0;
    ref[i] = eraAt(e.cat.refPrice, era);
    chan[i] = CHANNEL_INDEX[channelOf(e.cat, e.model)];
  }

  // 4–6. Pools (segment × category): utility, logit share, desired units/users.
  const share = zeros(n * nSeg);
  const contrib = zeros(n * nSeg);
  const parts = zeros(n * nSeg);
  const nParts = zeros(n);
  const desired = zeros(n);
  const targetShare = zeros(n);
  const relF = zeros(n);
  const effTarget = zeros(n);
  runPools(
    view,
    K,
    W,
    { qTerm, brandC, brandE, modC, modE, priceB, constU, lockU, aware, target, stockFlag, ref },
    { share, contrib, parts, nParts, desired, targetShare, relF, effTarget },
  );

  // 6. Demand (unconstrained weekly revenue) and channel loads.
  // M39 C (service.enabled): the player's support channel no longer gates fill. Its load is L_ref, the users each
  // product starts the week with × revenue per user at the category's reference price (`lref`).
  const S = K.service;
  const svcOn = S.enabled;
  const rpu = zeros(n);
  const demand = zeros(n);
  const lref = zeros(n);
  const load = [0, 0, 0];
  const ownerDemand = zeros(owners.length);
  for (const e of entries) {
    const i = e.idx;
    if (stockFlag[i] === 1) {
      rpu[i] = revenuePerUserWeek(e.model, e.price, ref[i] as number, e.owner.data, e.owner.m.adRevenue, K, B.economy.dataRef, W);
      demand[i] = (desired[i] as number) * rpu[i];
    } else {
      demand[i] = (desired[i] as number) * e.price;
    }
    if (e.isPlayer) {
      const c = chan[i] as number;
      if (svcOn && c === SUPPORT) {
        const r = ref[i] as number;
        lref[i] = e.users * revenuePerUserWeek(e.model, r, r, e.owner.data, e.owner.m.adRevenue, K, B.economy.dataRef, W);
        load[c] = (load[c] as number) + lref[i];
      } else {
        load[c] = (load[c] as number) + demand[i] * channelLoadFactor(e.cat, e.model, K);
      }
    }
    ownerDemand[e.owner.idx] = (ownerDemand[e.owner.idx] as number) + demand[i];
  }

  // 6b. Fulfillment capacity: player channels (in-house, then fulfilment contracts, midlate-game.md §3); rivals one
  // aggregate capacity each.
  const pmods = state.research.modifiers;
  const capMods = [modOf(pmods, 'opsCapacity'), modOf(pmods, 'salesEff'), modOf(pmods, 'supportCapacity')];
  const capPerOut = eraAt(K.capPerOut, era);
  const C = K.contracts;
  const contractMult = era >= C.minEra ? C.maxMult : 0;
  // M39 G: × what bought-in service costs (the dear-outsourcing twist; neutral 1 elsewhere).
  const svcCost = modOf(pmods, 'serviceOverflowCost');
  const capacity = {} as Record<Channel, ChannelCapacity>;
  const chFill = [1, 1, 1];
  /** Fee per $ of a channel's realized sales: the contract-carried share × the channel's fee. */
  const contractFeeRate = [0, 0, 0];
  const contracts = {} as Record<Channel, ChannelContract>;
  let contractsChanged = false;
  let retainer = 0;
  /** M39 C: outsourced share o of the support load, and the outsourced cost per $ of reference load (over × M × o). */
  let outsourced = 0;
  let overRate = 0;
  for (const ch of CHANNELS) {
    const c = CHANNEL_INDEX[ch];
    const inHouse = (K.founderCap + co.functions[ch]) * capPerOut * K.channelMult[ch] * (capMods[c] as number);
    if (svcOn && c === SUPPORT) {
      // Outsourcing is automatic and unlimited: no support contract, no fill cap; the cost is booked per product below.
      const l = load[c] as number;
      outsourced = Math.max(0, 1 - inHouse / Math.max(1, l));
      overRate = S.over * svcCost * outsourced;
      const k = co.contracts[ch];
      if (k.target !== 0 || k.cap !== 0) contractsChanged = true;
      contracts[ch] = k.target === 0 && k.cap === 0 ? k : { target: 0, cap: 0 };
      capacity[ch] = { cap: inHouse, inHouse, contract: 0, limit: 0, fee: 0, load: l, fill: 1, outsourced, serviceCost: 0, outsourcedCost: 0 };
      continue;
    }
    const limit = contractMult * inHouse;
    const k = co.contracts[ch];
    let ramped = k.cap + C.ramp * (k.target - k.cap);
    if (Math.abs(k.target - ramped) < CONTRACT_SNAP) ramped = k.target;
    const contract = Math.max(0, Math.min(limit, ramped));
    if (contract !== k.cap) contractsChanged = true;
    contracts[ch] = contract === k.cap ? k : { target: k.target, cap: contract };
    retainer += contract * C.retainer * svcCost;
    const cap = inHouse + contract;
    const l = load[c] as number;
    const fill = Math.min(1, cap / Math.max(1, l));
    chFill[c] = fill;
    const served = fill * l;
    if (contract > 0) contractFeeRate[c] = (Math.max(0, served - inHouse) / Math.max(1, served)) * C.fee[ch] * svcCost;
    capacity[ch] = { cap, inHouse, contract, limit, fee: 0, load: l, fill, outsourced: 0, serviceCost: 0, outsourcedCost: 0 };
  }
  const contractFees = [0, 0, 0];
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
  // M39 C: churn × (1 + churnK × o) on the served support products; B3: a milked product churns milk.churnMult × faster.
  const svcChurn = 1 + S.churnK * outsourced;
  // M39 C (service.shareInHouse): the outsourced share of a served product's revenue does not count toward segment
  // shares (Dominance) or hosted revenue (Legacy); its users still pay. 1 everywhere with the knob off.
  const countW = zeros(n).fill(1);
  const inHouseW = svcOn && S.shareInHouse ? 1 - outsourced : 1;
  let serviceCost = 0;
  let outsourcedCost = 0;
  for (const e of entries) {
    const i = e.idx;
    const c = chan[i] as number;
    const stock = stockFlag[i] === 1;
    const served = svcOn && e.isPlayer && c === SUPPORT;
    if (served) countW[i] = inHouseW;
    let f = e.isPlayer ? (chFill[c] as number) : (ownerFill[e.owner.idx] as number);
    if (e.isPlayer && stock && e.cat.computePerKUser > 0) f = Math.min(f, computeOk);
    fill[i] = f;
    ownerServed[e.owner.idx] = (ownerServed[e.owner.idx] as number) + (demand[i] as number) * f;
    const decay = 1 - 1 / Math.max(1, e.cat.lifespanWeeks);
    let sales: number;
    if (stock) {
      const want = (desired[i] as number) * f;
      const churn = K.churnRate * e.owner.m.churn * (served ? svcChurn : 1) * (e.milk ? P.milk.churnMult : 1);
      const rate = want > e.users ? K.adoptRate : churn;
      users[i] = Math.max(0, e.users + (want - e.users) * rate);
      ib[i] = e.installedBase * decay;
      sales = users[i] * (rpu[i] as number);
      revenue[i] = sales;
    } else {
      units[i] = (desired[i] as number) * f;
      users[i] = e.users;
      sales = units[i] * e.price;
      revenue[i] = sales + maintenanceRevenue(e.model, e.installedBase, e.price, ref[i] as number, K, W);
      ib[i] = e.installedBase * decay + units[i];
    }
    // M39 G: an owner's softwareRevenueShare < 1 (a weekly twist) books only that share of its software revenue.
    const share = e.owner.m.softwareRevenueShare;
    if (share !== 1 && e.cat.kind === 'software') {
      sales *= share;
      revenue[i] *= share;
    }
    if (served) {
      // M39 C: service cost = base × revenue + over × M('serviceOverflowCost') × o × L_ref (this product's part).
      const out = overRate * (lref[i] as number);
      const svc = sales * S.base + out;
      cogs[i] = (units[i] as number) * e.unitCost + svc;
      serviceCost += svc;
      outsourcedCost += out;
    } else {
      cogs[i] = (units[i] as number) * e.unitCost + sales * (fulfillCost[c] as number);
    }
    if (e.isPlayer && (contractFeeRate[c] as number) > 0) {
      const fee = sales * (contractFeeRate[c] as number);
      cogs[i] += fee;
      contractFees[c] = (contractFees[c] as number) + fee;
    }
  }
  for (const ch of CHANNELS) {
    const fee = contractFees[CHANNEL_INDEX[ch]] as number;
    if (fee > 0) capacity[ch] = { ...capacity[ch], fee };
  }
  if (svcOn) capacity.support = { ...capacity.support, serviceCost, outsourcedCost };

  // 7. Platform fees (hosted on someone else's platform whose owner collects fees).
  // 9b. Hosted revenue per platform owner (Legacy victory).
  const hostedByOwner = zeros(owners.length);
  let hostedTotal = 0;
  let revenueAll = 0;
  for (const e of entries) {
    const i = e.idx;
    const counted = (revenue[i] as number) * (countW[i] as number);
    revenueAll += counted;
    if (e.cat.hostCategories.length > 0) hostedTotal += counted;
    if (e.platformId === null) continue;
    const host = view.byId.get(e.platformId);
    if (!host) continue;
    hostedByOwner[host.owner.idx] = (hostedByOwner[host.owner.idx] as number) + counted * (countW[host.idx] as number);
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
  // M39 C: support is always served, so its unfilled share no longer feeds the EMA; the outsourced share drains instead.
  const repDrain =
    K.stockoutRep * Math.max(0, playerEma - K.stockoutTolerance) + (svcOn ? K.stockoutRep * Math.max(0, outsourced - K.stockoutTolerance) : 0);

  let revenueTotal = 0;
  let cogsTotal = 0;
  let marketingTotal = 0;
  // A1 (held-fixes.md): no compute economy before computeUnlockEra; from it, hosted user-stock products ask for compute.
  const computeEra = era >= B.economy.computeUnlockEra;
  const features = state.research.unlocked.features;
  // Until a rent/own compute feature is unlocked, what is served is bought for you (`compute.bundled`).
  const bundling = computeEra && !features.includes('rentCompute') && !features.includes('ownCompute');
  let computeDemand = computeEra ? state.research.computeDemand : 0;
  let computeServed = computeDemand;
  let dataGained = 0;
  let winsLosses = co.winsLosses;
  const computeNeed = modOf(pmods, 'computeNeed');
  const dataGain = modOf(pmods, 'dataGain');
  const products: ProductState[] = state.products.slice();
  const rivalProducts = new Map<number, RivalProduct[]>();
  // 9. Victory metrics: a product's realized revenue is attributed to segments in proportion to its
  // desired units/users there (segment revenue shares; EMAs below).
  const ownerSegRev = zeros(owners.length * nSeg);
  const segRev = zeros(nSeg);

  for (const e of entries) {
    const i = e.idx;
    const at = i * nSeg;
    const np = nParts[i] as number;
    const shareBySegment: Record<string, number> = {};
    let t = 0;
    for (let q = 0; q < np; q++) {
      const j = parts[at + q] as number;
      const s = share[at + j] as number;
      if (s > 0) shareBySegment[(segments[j] as (typeof segments)[number]).id] = s;
      t += contrib[at + j] as number;
    }
    if (t > 0) {
      const perUnit = ((revenue[i] as number) * (countW[i] as number)) / t;
      const ob = e.owner.idx * nSeg;
      for (let q = 0; q < np; q++) {
        const j = parts[at + q] as number;
        const r = (contrib[at + j] as number) * perUnit;
        if (r === 0) continue;
        ownerSegRev[ob + j] = (ownerSegRev[ob + j] as number) + r;
        segRev[j] = (segRev[j] as number) + r;
      }
    }
    // consumes_i = user stock ∧ computePerKUser > 0 (A1): desired users of a hosted product draw compute. Unit-sale
    // products draw K.deviceComputeMult × their installed base's need instead (chunk D round 2); they are never
    // throttled (the fill cap above is for user stock only), so a shortfall only bites hosted products and data RP.
    const compute =
      stockFlag[i] === 1
        ? ((desired[i] as number) / K.usersPerK) * e.cat.computePerKUser
        : ((ib[i] as number) / K.usersPerK) * e.cat.computePerKUser * K.deviceComputeMult;
    const data = ((users[i] as number) / K.usersPerK) * e.cat.dataPerKUser;
    const eff = effTarget[i] as number;
    const ts = targetShare[i] as number;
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
      targetSegmentId: eff < 0 ? null : eff === target[i] ? e.targetSegmentId : (segments[eff] as (typeof segments)[number]).id,
      targetShare: ts,
      featureRel: eff < 0 ? 0 : (relF[i] as number),
    };
    if (e.isPlayer) {
      const p = products[e.productIdx] as ProductState;
      revenueTotal += last.revenue + last.feeRevenue;
      cogsTotal += last.cogs;
      marketingTotal += p.marketingBudget;
      if (computeEra) {
        computeDemand += compute * computeNeed;
        // Hosted products are served at their fill; devices are never throttled, so all their compute is served.
        computeServed += compute * computeNeed * (stockFlag[i] === 1 ? last.fill : 1);
      }
      dataGained += data * dataGain;
      const shareEma = p.shareEma + K.shareEma * (ts - p.shareEma);
      let wonShare = p.wonShare;
      if (!wonShare && ts > K.winShare) {
        wonShare = true;
        winsLosses += K.winMorale;
        logs.push({ tick, kind: 'good', text: `${p.name} is a hit: it leads its market.` });
      }
      if (p.launchedTick !== null && tick - p.launchedTick === P.launchWeeks && ts < K.flopShare) {
        winsLosses -= K.flopMorale;
        logs.push({
          tick,
          kind: 'bad',
          text: `${p.name} is off to a slow start (${(ts * 100).toFixed(0)}% share after ${String(P.launchWeeks)} weeks; team morale -${String(K.flopMorale)}). Awareness ${(e.awareness * 100).toFixed(0)}%: marketing lifts it.`,
        });
      }
      // M39 B2: revenue EMAs (sales + fees) and, with products.stage on, the lifecycle label from them.
      const rev = last.revenue + last.feeRevenue;
      // Both start at the first week with revenue: from 0, the fast one outruns the slow one for a year.
      const unseeded = p.revFast === 0 && p.revSlow === 0;
      const revFast = unseeded ? rev : emaStep(p.revFast, rev, P.stage.fastA);
      const revSlow = unseeded ? rev : emaStep(p.revSlow, rev, P.stage.slowA);
      products[e.productIdx] = {
        ...p,
        awareness: e.awareness,
        freshness: e.freshness,
        users: users[i] as number,
        installedBase: ib[i] as number,
        shareEma,
        wonShare,
        stage: P.stage.enabled
          ? revenueStage(p.launchedTick ?? tick, tick, revFast, revSlow, P)
          : lifecycleStage(p.launchedTick ?? tick, tick, e.freshness, relF[i] as number, p.shareEma, shareEma, P),
        last,
        revFast,
        revSlow,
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

  // 9. Segment revenue shares and Legacy hosted shares (EMAs of realized revenue).
  const segmentShares: Record<string, Record<string, number>> = {};
  for (const seg of segments) {
    segmentShares[seg.id] = emaShares(state.market.segmentShares[seg.id], owners, ownerSegRev, seg.idx, nSeg, segRev[seg.idx] as number, K.shareEma);
  }
  const legacyShare = emaShares(state.market.legacyShare, owners, hostedByOwner, 0, 1, hostedTotal, K.shareEma);
  const hostedRevenue: Record<string, number> = {};
  for (const o of owners) if ((hostedByOwner[o.idx] as number) > 0) hostedRevenue[o.id] = hostedByOwner[o.idx] as number;
  // The player's realized revenue by segment (history.market); read-only bookkeeping, no feedback.
  const playerSegmentRevenue: Record<string, number> = {};
  for (const o of owners) {
    if (!o.isPlayer) continue;
    for (const seg of segments) {
      const r = ownerSegRev[o.idx * nSeg + seg.idx] as number;
      if (r > 0) playerSegmentRevenue[seg.id] = r;
    }
  }

  const marketSegments: MarketState['segments'] = {};
  for (const seg of segments) marketSegments[seg.id] = { size: seg.size, weeksInEra: seg.weeksInEra + 1 };

  const reputation =
    repDrain > 0 ? { ...co.reputation, consumer: clamp(co.reputation.consumer - repDrain, 0, scale) } : co.reputation;
  // The retainer is opex: it rides in burn (finance 7a books burn.total), replacing last week's part.
  const b = co.burn;
  const burn: Burn =
    retainer === b.contracts ? b : { ...b, contracts: retainer, total: b.salaries + b.rent + b.compute + b.other + retainer };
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
      revenueAll,
      playerSegmentRevenue,
    },
    company: {
      ...co,
      reputation,
      burn,
      contracts: contractsChanged ? contracts : co.contracts,
      contractRetainerLastWeek: retainer,
      revenueLastWeek: revenueTotal,
      cogsLastWeek: cogsTotal,
      marketingLastWeek: marketingTotal,
      compute: computeOf(co.compute, computeDemand, bundling ? computeServed : 0),
      data: dataGained > 0 ? { ...co.data, amount: co.data.amount + dataGained } : co.data,
      winsLosses: clamp(winsLosses, -B.economy.winsLossesMax, B.economy.winsLossesMax),
    },
  };
  return logs.length > 0 ? { ...next, log: state.log.concat(logs) } : next;
};

/** The compute state with this tick's demand and bundled (served) units; unchanged object when both are. */
function computeOf(c: ComputeState, demand: number, bundled: number): ComputeState {
  return demand === c.demand && bundled === c.bundled ? c : { ...c, demand, bundled };
}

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
  modC: Float64Array;
  modE: Float64Array;
  priceB: Float64Array;
  constU: Float64Array;
  /** M39 D2: utility added in the entry's target pool only (a locked channel). */
  lockU: Float64Array;
  aware: Float64Array;
  target: Float64Array;
  stockFlag: Float64Array;
  /** The category's refPrice this era. */
  ref: Float64Array;
}

/**
 * Pool outputs: share/contrib are [entry × segment]; `parts[entry × nSeg + q]` is the q-th segment index
 * the entry was priced in (ascending; `nParts[entry]` of them); the rest per entry. Zeroed by the caller.
 */
interface PoolOutputs {
  share: Float64Array;
  contrib: Float64Array;
  parts: Float64Array;
  nParts: Float64Array;
  desired: Float64Array;
  targetShare: Float64Array;
  relF: Float64Array;
  /**
   * Effective target segment index (A2, held-fixes.md): the target while its pool holds the category, else the segment
   * with the largest contribution (ties: lower index); −1 when the product sells nowhere.
   */
  effTarget: Float64Array;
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
  const { qTerm, priceB, constU, lockU, aware, target, stockFlag, ref } = inp;
  const { share, contrib, parts, nParts, desired, targetShare, relF, effTarget } = out;
  const offTarget = K.offTarget;
  const betaFeature = K.betaFeature;
  for (const e of entries) {
    relF[e.idx] = e.sellable ? 1 : 0;
    effTarget[e.idx] = -1;
  }
  // Fallback (A2): the best-selling segment so far for products whose target pool does not hold the category.
  const bestC = zeros(n);
  const bestShare = zeros(n);
  const bestRelF = zeros(n);
  const bestSeg = zeros(n);
  bestSeg.fill(-1, 0, n);
  const pIdx = zeros(n);
  const F = zeros(n);
  const U = zeros(n);
  const A = zeros(n);
  const S = zeros(n);
  const serves = zeros(owners.length);
  for (const seg of segments) {
    const consumer = seg.track === 'consumer';
    const brand = consumer ? inp.brandC : inp.brandE;
    const mod = consumer ? inp.modC : inp.modE;
    const fw = seg.fwNz;
    const fwIdx = seg.fwIdx;
    const nfw = fwIdx.length;
    const sIdx = seg.idx;
    const qW = seg.qW;
    const bW = seg.bW;
    const betaP = seg.betaP;
    for (const o of owners) serves[o.idx] = ownerServes(o, seg) ? 1 : 0;
    // M39 B1: the state of the art bounds every pool's feature reference (null with frontier.frac 0).
    const frontRow = view.frontier?.get(seg.id);
    const frontFrac = view.frontierFrac;
    for (const catId of seg.cats) {
      const list = view.byCategory.get(catId);
      if (!list) continue;
      let m = 0;
      let fMax = 0;
      for (const e of list) {
        if (!e.sellable || serves[e.owner.idx] === 0) continue;
        const dims = e.dims;
        let f = 0;
        for (let q = 0; q < nfw; q++) f += (fw[q] as number) * (dims[fwIdx[q] as number] as number);
        pIdx[m] = e.idx;
        F[m] = f;
        m += 1;
        if (f > fMax) fMax = f;
      }
      if (m === 0) continue;
      const fRef = frontRow ? Math.max(fMax, frontFrac * (frontRow.get(catId) ?? 0)) : fMax;
      const featK = fRef > 0 ? betaFeature / fRef : 0;
      for (let k = 0; k < m; k++) {
        const i = pIdx[k] as number;
        U[k] =
          featK * (F[k] as number) +
          qW * (qTerm[i] as number) +
          (bW * (brand[i] as number) + (mod[i] as number)) +
          betaP * (priceB[i] as number) +
          (constU[i] as number) +
          (target[i] === sIdx ? (lockU[i] as number) : -offTarget);
        A[k] = aware[i] as number;
      }
      logitShares(U, A, seg.U0, K, S, m);
      const r = ref[pIdx[0] as number] as number;
      const Q = r > 0 ? (seg.size * (seg.mix[catId] ?? 0)) / (r * K.baseInsideShare) : 0; // units/yr or users
      const QW = Q / W;
      for (let k = 0; k < m; k++) {
        const i = pIdx[k] as number;
        const sh = S[k] as number;
        const amount = stockFlag[i] === 1 ? Q * sh : QW * sh;
        const at = i * nSeg;
        share[at + sIdx] = sh;
        contrib[at + sIdx] = amount;
        const np = nParts[i] as number;
        parts[at + np] = sIdx;
        nParts[i] = np + 1;
        desired[i] = (desired[i] as number) + amount;
        if (target[i] === sIdx) {
          targetShare[i] = sh;
          relF[i] = fRef > 0 ? (F[k] as number) / fRef : 0;
          effTarget[i] = sIdx;
        } else if (amount > (bestC[i] as number)) {
          bestC[i] = amount;
          bestShare[i] = sh;
          bestRelF[i] = fRef > 0 ? (F[k] as number) / fRef : 0;
          bestSeg[i] = sIdx;
        }
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if ((effTarget[i] as number) >= 0 || (bestSeg[i] as number) < 0) continue;
    effTarget[i] = bestSeg[i] as number;
    targetShare[i] = bestShare[i] as number;
    relF[i] = bestRelF[i] as number;
  }
}
