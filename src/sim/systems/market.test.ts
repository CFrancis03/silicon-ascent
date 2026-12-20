// Market (docs/specs/market.md §5, §11 cases 1–4, 6–8, 11–14): logit share with awareness, the outside
// option, obsolescence, platforms and fees, user stocks, era drift, awareness dynamics, fulfillment
// capacity, compute and stockouts. Fixture content (MARKET_DATA) except the garage integration test,
// which uses the real content. Determinism and performance (§11.10, plus interleaved games) live in
// market.perf.test.ts; Brooks & modes (§11.5) and design validation (§11.9) in development.test.ts.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { applyAction, createGame, makeContext, segmentDrift, segmentViews as segmentViewsSel, step } from '../index';
import { awarenessDrivers, buildMarketView, nextAwareness, poolBreakdown, segmentParams } from '../market';
import type { MarketView } from '../market';
import { emptyMarketResult, obsFactor } from '../products';
import {
  MARKET_DATA,
  deepFreeze,
  dimsRecord as dimsOf,
  liveProduct as live,
  makeEmployee,
  makeRival as rival,
  makeRivalProduct as rivalProduct,
  marketGame as base,
  productById as prod,
  rivalProductById as rprod,
  runMarket as mkt,
  segEra,
  withCompany,
} from '../test-utils';
import type {
  Action,
  Balance,
  GameData,
  GameState,
  ProductState,
  RivalProduct,
  RivalState,
  Segment,
  SegmentEra,
} from '../types';
import { marketSystem } from './market';

const K = BALANCE.market;
const W = BALANCE.time.weeksPerYear;

type MarketBalanceOver = Partial<Balance['market']>;
const withMarket = (over: MarketBalanceOver): Balance => ({ ...BALANCE, market: { ...BALANCE.market, ...over } });
/** Awareness and freshness frozen: shares depend only on the products themselves. */
const STATIC = withMarket({ awareGain: 0, awareDecay: 0, freshDecay: 0 });

/** MARKET_DATA reduced to one segment ('home', $1M/week) so pools are easy to reason about. */
function oneSegment(over: Partial<SegmentEra> = {}): GameData {
  const e = segEra(over);
  const seg: Segment = { id: 'home', name: 'Home', requiresUnlock: false, eras: [e, e, e, e, e, e] };
  return { ...MARKET_DATA, segments: [seg] };
}

const homeShare = (p: { last: { shareBySegment: Record<string, number> } }): number => p.last.shareBySegment.home ?? 0;

describe('market §11.1 better product gains share', () => {
  it('higher quality wins share from an identical rival and grows the inside market', () => {
    const data = oneSegment();
    const before = mkt(base(data, [live({ id: 'a' }), live({ id: 'b' })]), 1, data);
    const a0 = homeShare(prod(before, 'a'));
    expect(a0).toBeCloseTo(homeShare(prod(before, 'b')), 12);
    const after = mkt(base(data, [live({ id: 'a', quality: 70 }), live({ id: 'b' })]), 1, data);
    const a1 = homeShare(prod(after, 'a'));
    const b1 = homeShare(prod(after, 'b'));
    expect(a1).toBeGreaterThan(b1);
    expect(a1).toBeGreaterThan(a0);
    expect(a1 + b1).toBeGreaterThan(2 * a0);
  });

  it('a better feature build beats a weaker one', () => {
    const data = oneSegment();
    const s = mkt(base(data, [live({ id: 'a', componentIds: ['cpu2', 'mem1'] }), live({ id: 'b' })]), 1, data);
    expect(homeShare(prod(s, 'a'))).toBeGreaterThan(homeShare(prod(s, 'b')));
  });
});

describe('market §11.2 cheaper product gains share', () => {
  it('0.8× ref beats 1.0× ref, and sells more units than at ref', () => {
    const data = oneSegment();
    const baseline = mkt(base(data, [live({ id: 'a' }), live({ id: 'b' })]), 1, data);
    const s = mkt(base(data, [live({ id: 'a', price: 480 }), live({ id: 'b' })]), 1, data);
    expect(homeShare(prod(s, 'a'))).toBeGreaterThan(homeShare(prod(s, 'b')));
    expect(prod(s, 'a').last.units).toBeGreaterThan(prod(baseline, 'a').last.units);
  });

  it('with βP = 0 price does not matter', () => {
    const data = oneSegment({ priceSensitivity: 0 });
    const s = mkt(base(data, [live({ id: 'a', price: 480 }), live({ id: 'b' })]), 1, data);
    expect(homeShare(prod(s, 'a'))).toBeCloseTo(homeShare(prod(s, 'b')), 12);
  });
});

describe('market §11.3 outside option & calibration', () => {
  it('tripling every price shrinks the inside share', () => {
    const data = oneSegment();
    const inside = (price: number): number => {
      const s = mkt(base(data, [live({ id: 'a', price }), live({ id: 'b', price })]), 1, data);
      return homeShare(prod(s, 'a')) + homeShare(prod(s, 'b'));
    };
    expect(inside(1800)).toBeLessThan(inside(600));
  });

  it('at ref prices, awarenessRef awareness and U0 tuned to baseInsideShare, revenue = poolSpend / 52', () => {
    const data = oneSegment();
    const s0 = base(data, [live({ id: 'a', awareness: K.awarenessRef }), live({ id: 'b', awareness: K.awarenessRef })]);
    // Utility of the (identical) products as the market computes it, then U0 = U + ln n.
    const probe = mkt(s0, 1, data, STATIC);
    const view = buildMarketView(probe, data, STATIC);
    const seg = view.segmentById.get('home');
    if (!seg) throw new Error('home');
    const U = poolBreakdown(view, seg, 'kit', STATIC).parts[0]?.total ?? NaN;
    const tuned = withMarket({ awareGain: 0, awareDecay: 0, freshDecay: 0, outsideBase: U + Math.log(2) - seg.outsideUtility });
    const s = mkt(s0, 1, data, tuned);
    const insideShare = homeShare(prod(s, 'a')) + homeShare(prod(s, 'b'));
    expect(insideShare).toBeCloseTo(K.baseInsideShare, 9);
    const poolSpend = 52e6 * 0.5;
    const revenue = prod(s, 'a').last.revenue + prod(s, 'b').last.revenue;
    expect(Math.abs(revenue / (poolSpend / W) - 1)).toBeLessThan(0.01);
  });
});

describe('market §11.4 obsolescence', () => {
  it('obsFactor: 0.475 for an era-1 part at eraF 3.0, floored at obsFloor', () => {
    expect(obsFactor(1, 3.0, 1, K)).toBeCloseTo(1 - 0.35 * 1.5, 12);
    expect(obsFactor(1, 20, 1, K)).toBe(K.obsFloor);
  });

  it('an all-era-1 product loses share over 200 ticks against a static modern rival', () => {
    const data = oneSegment();
    const rp = rivalProduct({ id: 'r1-kit', dims: dimsOf({ performance: 8, capability: 4 }) });
    let s = base(data, [live({ id: 'a' })], [rival('r1', [rp])]);
    s = { ...s, world: { ...s.world, era: 2, eraProgress: 0 } };
    s = mkt(s, 1, data, STATIC);
    const first = homeShare(prod(s, 'a'));
    for (let t = 1; t <= 200; t++) s = mkt({ ...s, world: { ...s.world, eraProgress: t / 200 } }, 1, data, STATIC);
    expect(homeShare(prod(s, 'a'))).toBeLessThan(0.8 * first);
    expect(homeShare(rprod(s, 'r1-kit'))).toBeGreaterThan(homeShare(prod(s, 'a')));
  });
});

describe('market §11.6 network effects & platform fees', () => {
  const osProduct = (id: string, installedBase: number): ProductState =>
    live({ id, categoryId: 'os', componentIds: ['kern1'], price: 100, installedBase });
  const osRival = (id: string, installedBase: number): RivalProduct =>
    rivalProduct({ id, categoryId: 'os', componentIds: ['kern1'], dims: dimsOf({ usability: 4, reliability: 3 }), price: 100, installedBase });

  it('a platform with twice the installed base has higher utility', () => {
    const data = oneSegment();
    const s = base(data, [osProduct('os-a', 2000)], [rival('r1', [osRival('os-b', 1000)])]);
    const view = buildMarketView(s, data, BALANCE);
    const seg = view.segmentById.get('home');
    if (!seg) throw new Error('home');
    const pool = poolBreakdown(view, seg, 'os', BALANCE);
    const [a, b] = pool.parts;
    expect(a?.network).toBeGreaterThan(b?.network ?? Infinity);
    expect(a?.total).toBeGreaterThan(b?.total ?? Infinity);
  });

  it('hosted revenue pays fee × revenue to the host owner and counts for its legacy share', () => {
    const data = oneSegment();
    const app = live({ id: 'app', categoryId: 'app', componentIds: ['core1'], price: 30, platformId: 'r1-os' });
    const host = rival('r1', [osRival('r1-os', 5000)], {
      unlocked: { components: [], categories: [], businessModels: ['oneTime', 'platformFees'], segments: [] },
    });
    const s = mkt(base(data, [app], [host]), 1, data);
    const a = prod(s, 'app');
    expect(a.last.revenue).toBeGreaterThan(0);
    expect(a.last.feesPaid).toBeCloseTo(a.last.revenue * 0.1, 9);
    expect(rprod(s, 'r1-os').last.feeRevenue).toBeCloseTo(a.last.feesPaid, 9);
    expect(a.last.cogs).toBeGreaterThanOrEqual(a.last.feesPaid);
    expect(s.market.hostedRevenue.r1).toBeCloseTo(a.last.revenue, 9);
    expect(s.market.hostedTotal).toBeCloseTo(a.last.revenue, 9);
    // revenueAll: every live product's realized revenue (the app plus the host OS's own sales).
    expect(s.market.revenueAll).toBeCloseTo(a.last.revenue + rprod(s, 'r1-os').last.revenue, 6);
    expect(s.market.legacyShare.r1).toBeCloseTo(K.shareEma, 9);
    expect(s.market.legacyShare.player ?? 0).toBe(0);
  });

  it('no fee when the host owner has not unlocked platform fees, or on your own platform', () => {
    const data = oneSegment();
    const app = live({ id: 'app', categoryId: 'app', componentIds: ['core1'], price: 30, platformId: 'r1-os' });
    const s = mkt(base(data, [app], [rival('r1', [osRival('r1-os', 5000)])]), 1, data);
    expect(prod(s, 'app').last.feesPaid).toBe(0);
    const own = live({ id: 'app', categoryId: 'app', componentIds: ['core1'], price: 30, platformId: 'os-a' });
    const s2 = mkt(base(data, [osProduct('os-a', 5000), own]), 1, data);
    expect(prod(s2, 'app').last.feesPaid).toBe(0);
    expect(s2.market.legacyShare.player).toBeCloseTo(K.shareEma, 9);
  });
});

describe('market §11.7 subscription stickiness', () => {
  it('a superior rival drains subscribers at churnRate per week, while one-time units drop at once', () => {
    const data = oneSegment();
    const sub = live({ id: 'sub', categoryId: 'app', componentIds: ['core1'], price: 30, businessModel: 'subscription' });
    const kit = live({ id: 'kit' });
    // Settle the subscriber stock at its target first.
    const probe = mkt(base(data, [sub, kit]), 1, data, STATIC);
    const T0 = (prod(probe, 'sub').last.demand * W) / 30;
    const settled = base(data, [{ ...sub, users: T0 }, kit]);
    const quiet = mkt(settled, 1, data, STATIC);
    expect(prod(quiet, 'sub').users).toBeCloseTo(T0, 6);

    const strong = (id: string, categoryId: string, over: Partial<RivalProduct> = {}): RivalProduct =>
      rivalProduct({ id, categoryId, quality: 95, awareness: 0.8, ...over });
    const attacked = {
      ...settled,
      rivals: [
        rival('r1', [
          strong('r1-app', 'app', { componentIds: ['core1'], dims: dimsOf({ capability: 8, usability: 4 }), price: 15, businessModel: 'subscription' }),
          strong('r1-kit', 'kit', { dims: dimsOf({ performance: 8, capability: 8 }), price: 400 }),
        ]),
      ],
    };
    const s = mkt(attacked, 1, data, STATIC);
    const T1 = (prod(s, 'sub').last.demand * W) / 30;
    expect(T1).toBeLessThan(0.7 * T0);
    expect(prod(s, 'sub').users).toBeCloseTo(T0 + (T1 - T0) * K.churnRate, 6);
    // One-time units follow demand the same week.
    expect(prod(s, 'kit').last.units).toBeLessThan(0.7 * prod(quiet, 'kit').last.units);
    expect(prod(s, 'kit').last.units).toBeCloseTo(prod(s, 'kit').last.demand / 600, 9);
  });
});

describe('market §11.8 era drift', () => {
  const e1 = segEra({ qualityWeight: 1, priceSensitivity: 1, categoryMix: { kit: 1 }, outsideUtility: 0 });
  const e2 = segEra({ qualityWeight: 2, priceSensitivity: 2, categoryMix: { kit: 0.5, os: 0.5 }, outsideUtility: 1 });
  const seg: Segment = { id: 'home', name: 'Home', requiresUnlock: false, eras: [e1, e2, e2, e2, e2, e2] };

  it('at eraProgress 1, parameters are the midpoint of era E and E+1 (driftBlend 0.5)', () => {
    const p = segmentParams(seg, 1, 1, K);
    expect(p.qualityWeight).toBeCloseTo(1.5, 12);
    expect(p.priceSensitivity).toBeCloseTo(1.5, 12);
    expect(p.outsideUtility).toBeCloseTo(0.5, 12);
    expect(p.categoryMix).toEqual({ kit: 0.75, os: 0.25 });
  });

  it('at eraProgress 0 the era itself; era 6 uses itself', () => {
    expect(segmentParams(seg, 1, 0, K).qualityWeight).toBe(1);
    expect(segmentParams(seg, 6, 1, K).qualityWeight).toBe(2);
  });

  it('the market uses drifted parameters and grows segments within the era', () => {
    const data: GameData = { ...MARKET_DATA, segments: [{ ...seg, eras: [{ ...e1, growth: 0.1 }, e2, e2, e2, e2, e2] }] };
    let s = base(data, [live({ id: 'a' })]);
    s = { ...s, world: { ...s.world, eraProgress: 1 } };
    const view = buildMarketView(s, data, BALANCE);
    expect(view.segments[0]?.qW).toBeCloseTo(1.5, 12);
    const after = mkt(s, W, data);
    expect(after.market.segments.home?.weeksInEra).toBe(W);
    expect(buildMarketView(after, data, BALANCE).segments[0]?.size).toBeCloseTo(52e6 * 1.1, 3);
  });
});

describe('segment selectors (UI: no full market view, threshold from balance)', () => {
  const e1 = segEra({ qualityWeight: 1, priceSensitivity: 1, categoryMix: { kit: 1 } });
  const e2 = segEra({
    qualityWeight: 1.004,
    priceSensitivity: 2,
    categoryMix: { kit: 1 },
    featureWeights: { ...segEra().featureWeights, performance: 0.2, usability: 0.4 },
  });
  const data: GameData = { ...MARKET_DATA, segments: [{ id: 'home', name: 'Home', requiresUnlock: false, eras: [e1, e2, e2, e2, e2, e2] }] };

  it('segmentViews(state, ctx) matches the market view segments', () => {
    const s = base(data, [live({ id: 'a' })]);
    const ctx = makeContext(s, data, BALANCE);
    expect(segmentViewsSel(s, ctx)).toEqual(buildMarketView(s, data, BALANCE).segments);
  });

  it('segmentDrift: start/now/target per parameter; moving iff |target − now| ≥ driftShowMin', () => {
    const s = { ...base(data, []), world: { ...base(data, []).world, eraProgress: 0.5 } };
    const [d] = segmentDrift(s, makeContext(s, data, BALANCE));
    if (!d) throw new Error('no drift');
    expect(d.towardEra).toBe(2);
    const perf = d.features.find((f) => f.dim === 'performance');
    expect(perf).toMatchObject({ start: 0.4, moving: true });
    expect(perf?.now).toBeCloseTo(0.4 - 0.2 * 0.25, 12);
    expect(perf?.target).toBeCloseTo(0.3, 12);
    expect(d.priceSensitivity.target).toBeCloseTo(1.5, 12);
    expect(d.priceSensitivity.moving).toBe(true);
    expect(d.qualityWeight.moving).toBe(false); // 0.002 to go < 0.01
    expect(d.features.find((f) => f.dim === 'reliability')?.moving).toBe(false);
    expect(d.stable).toBe(false);
    const done = { ...s, world: { ...s.world, eraProgress: 1 } };
    expect(segmentDrift(done, makeContext(done, data, BALANCE))[0]?.stable).toBe(true);
  });
});

describe('market §11.11 awareness dynamics', () => {
  const quiet = withMarket({ launchBuzz: 0 });

  it('an unknown garage product with no marketing stays below 0.005 for a year and sells almost nothing', () => {
    const data = oneSegment();
    const fresh = live({ id: 'new', awareness: K.awarenessMin, launchedTick: 0 });
    const rivals = [rival('r1', [rivalProduct({ id: 'r1-a' })]), rival('r2', [rivalProduct({ id: 'r2-a' })]), rival('r3', [rivalProduct({ id: 'r3-a' })])];
    let s = base(data, [fresh], rivals);
    for (let t = 0; t < W; t++) {
      // Rivals hold 0.3 (no rival AI yet); keep them there.
      s = mkt(s, 1, data, quiet);
      s = { ...s, rivals: s.rivals.map((r) => ({ ...r, products: r.products.map((p) => ({ ...p, awareness: 0.3 })) })) };
      expect(prod(s, 'new').awareness).toBeLessThan(0.005);
    }
    expect(homeShare(prod(s, 'new'))).toBeLessThan(0.01);
  });

  it('constant sov 0.1 converges to 0.1·G/(0.1·G + 0.02); stopping spend halves it in ≈ 35 weeks', () => {
    const data = oneSegment();
    const bal = withMarket({ launchBuzz: 0, wBrand: 0, wWom: 0, freshDecay: 0 });
    const poolWeekly = (52e6 * 0.5) / W;
    let s = base(data, [live({ id: 'a', awareness: K.awarenessMin, marketingBudget: 0.1 * K.sovRef * poolWeekly })]);
    const view = buildMarketView(s, data, bal);
    const entry = view.byId.get('a');
    if (!entry) throw new Error('a');
    expect(awarenessDrivers(view, entry, bal).sov).toBeCloseTo(0.1, 12);
    s = mkt(s, 300, data, bal);
    const G = 1 - Math.exp(-0.1);
    const aStar = (0.1 * G) / (0.1 * G + 0.02);
    expect(aStar).toBeCloseTo(0.322, 3);
    expect(Math.abs(prod(s, 'a').awareness - aStar)).toBeLessThan(0.01);

    s = { ...s, products: s.products.map((p) => ({ ...p, marketingBudget: 0 })) };
    const start = prod(s, 'a').awareness;
    let weeks = 0;
    while (prod(s, 'a').awareness > start / 2) {
      s = mkt(s, 1, data, bal);
      weeks += 1;
    }
    expect(weeks).toBeGreaterThanOrEqual(32);
    expect(weeks).toBeLessThanOrEqual(38);
  });

  it('nextAwareness follows the stock equation and stays within [awarenessMin, 1]', () => {
    expect(nextAwareness(0.5, 0.2, K)).toBeCloseTo(0.5 + 0.1 * 0.5 * (1 - Math.exp(-0.2)) - 0.02 * 0.5, 12);
    expect(nextAwareness(0, 0, K)).toBe(K.awarenessMin);
    expect(nextAwareness(1, 100, K)).toBeLessThanOrEqual(1);
  });

  it('for a small product, doubling awareness doubles its share', () => {
    const data = oneSegment();
    const s = base(data, [live({ id: 'small' })], [rival('r1', [rivalProduct({ id: 'r1-a' })])]);
    const view = buildMarketView(s, data, BALANCE);
    const seg = view.segmentById.get('home');
    if (!seg) throw new Error('home');
    const shareAt = (a: number): number => {
      const pool = poolBreakdown(view, seg, 'kit', BALANCE, [], (e) => (e.id === 'small' ? a : e.awareness));
      return pool.shares[pool.entries.findIndex((e) => e.id === 'small')] ?? NaN;
    };
    expect(Math.abs(shareAt(0.02) / shareAt(0.01) - 2)).toBeLessThan(0.04);
  });

  it('the same budget buys half the share of voice in a pool twice as large', () => {
    const data = oneSegment();
    const sovAt = (macroDemand: number): number => {
      const s0 = base(data, [live({ id: 'a', marketingBudget: 1000 })]);
      const s = { ...s0, world: { ...s0.world, macroDemand } };
      const view: MarketView = buildMarketView(s, data, BALANCE);
      const e = view.byId.get('a');
      if (!e) throw new Error('a');
      return awarenessDrivers(view, e, BALANCE).sov;
    };
    expect(sovAt(2)).toBeCloseTo(sovAt(1) / 2, 12);
  });
});

describe('market §11.12 capacity gate', () => {
  const garage = (data: GameData, products: ProductState[], rivals: RivalState[] = []): GameState => {
    const s = base(data, products, rivals);
    return withCompany(s, { functions: { ops: 0, sales: 0, support: 0, marketing: 0 } });
  };

  it('founder hustle only: cap.ops = 0.5 × 12,000 = 6,000; demand above it realizes exactly 6,000', () => {
    const data = oneSegment();
    const s = mkt(garage(data, [live({ id: 'a', awareness: 0.05 })]), 1, data);
    const cap = s.market.capacity;
    expect(cap.ops.cap).toBeCloseTo(6000, 9);
    expect(cap.sales.cap).toBeCloseTo(9000, 9);
    expect(cap.support.cap).toBeCloseTo(7200, 9);
    const a = prod(s, 'a');
    expect(a.last.demand).toBeGreaterThan(6000);
    expect(a.last.revenue).toBeCloseTo(6000, 6);
    expect(a.last.fill).toBeCloseTo(6000 / a.last.demand, 12);
    expect(a.last.units).toBeCloseTo(10, 9);
  });

  it('demand of $8.2k gives fill ≈ 0.732', () => {
    const data = oneSegment();
    // Find the awareness at which demand is $8.2k (demand grows monotonically with awareness).
    let lo = K.awarenessMin;
    let hi = 0.5;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      const d = prod(mkt(garage(data, [live({ id: 'a', awareness: mid })]), 1, data, STATIC), 'a').last.demand;
      if (d < 8200) lo = mid;
      else hi = mid;
    }
    const a = prod(mkt(garage(data, [live({ id: 'a', awareness: lo })]), 1, data, STATIC), 'a');
    expect(a.last.demand).toBeCloseTo(8200, 0);
    expect(a.last.revenue).toBeCloseTo(6000, 6);
    expect(a.last.fill).toBeCloseTo(0.732, 3);
  });

  it('ops-channel products share one fill; consumer software loads ops at softLoad', () => {
    const data = oneSegment();
    const app = live({ id: 'app', categoryId: 'app', componentIds: ['core1'], price: 30 });
    const s = mkt(garage(data, [live({ id: 'a', awareness: 0.05 }), live({ id: 'b', awareness: 0.05 }), app]), 1, data);
    const [a, b, c] = [prod(s, 'a'), prod(s, 'b'), prod(s, 'app')];
    const load = a.last.demand + b.last.demand + K.softLoad * c.last.demand;
    expect(s.market.capacity.ops.load).toBeCloseTo(load, 9);
    expect(a.last.fill).toBeCloseTo(6000 / load, 12);
    expect(b.last.fill).toBe(a.last.fill);
    expect(c.last.fill).toBe(a.last.fill);
  });

  it("a rival's sales don't depend on the player's fill (no redistribution)", () => {
    const data = oneSegment();
    const rivals = [rival('r1', [rivalProduct({ id: 'r1-a' })])];
    const full = mkt(base(data, [live({ id: 'a' })], rivals), 1, data);
    const short = mkt(garage(data, [live({ id: 'a' })], rivals), 1, data);
    expect(prod(full, 'a').last.fill).toBe(1);
    expect(prod(short, 'a').last.fill).toBeLessThan(0.5);
    expect(rprod(short, 'r1-a').last.units).toBe(rprod(full, 'r1-a').last.units);
    expect(rprod(short, 'r1-a').last.revenue).toBe(rprod(full, 'r1-a').last.revenue);
  });

  it('rivals are capped by their aggregate capacity', () => {
    const data = oneSegment();
    const rivals = [rival('r1', [rivalProduct({ id: 'r1-a' }), rivalProduct({ id: 'r1-b' })], { capacity: 5000 })];
    const s = mkt(base(data, [], rivals), 1, data);
    const [a, b] = [rprod(s, 'r1-a'), rprod(s, 'r1-b')];
    expect(a.last.revenue + b.last.revenue).toBeCloseTo(5000, 6);
    expect(a.last.fill).toBeCloseTo(5000 / (a.last.demand + b.last.demand), 12);
  });
});

describe('market §11.13 channels & compute', () => {
  it('a hosted service with compute shortfall 0.4 gets fill 0.6 and users converge to T × fill', () => {
    const data = oneSegment();
    const svc = live({ id: 'svc', categoryId: 'svc', componentIds: ['core1'], price: 20, businessModel: 'subscription' });
    const short = (s: GameState): GameState => withCompany(s, { compute: { ...s.company.compute, demand: 1000, shortfall: 400 } });
    let s = mkt(short(base(data, [svc])), 1, data, STATIC);
    const T = (prod(s, 'svc').last.demand * W) / 20;
    expect(prod(s, 'svc').last.fill).toBeCloseTo(0.6, 12);
    expect(prod(s, 'svc').users).toBeCloseTo(T * 0.6 * K.adoptRate, 6);
    for (let i = 0; i < 250; i++) s = mkt(short(s), 1, data, STATIC);
    const Tn = (prod(s, 'svc').last.demand * W) / 20;
    expect(Math.abs(prod(s, 'svc').users / (Tn * 0.6) - 1)).toBeLessThan(0.01);
    // Compute demand is the desired user stock's, so the shortfall shows what is missing (the company total counts
    // from computeUnlockEra: held-fixes.md A1; this world is in era 1).
    expect(prod(s, 'svc').last.computeDemand).toBeCloseTo((Tn / K.usersPerK) * 1, 6);
    expect(s.company.compute.demand).toBe(0);
  });

  it('licensing maintenance is never capacity-gated', () => {
    const data: GameData = { ...MARKET_DATA, segments: [{ id: 'biz', name: 'Biz', requiresUnlock: false, eras: Array(6).fill(segEra({ categoryMix: { db: 1 }, brandTrack: 'enterprise' })) as Segment['eras'] }] };
    const db = live({ id: 'db', categoryId: 'db', componentIds: ['core1'], price: 5000, businessModel: 'licensing', targetSegmentId: 'biz', installedBase: 1000 });
    const s0 = withCompany(base(data, [db]), { functions: { ops: 0, sales: 0, support: 0, marketing: 0 } });
    const s = mkt(s0, 1, data, withMarket({ founderCap: 0 }));
    const p = prod(s, 'db');
    expect(p.last.fill).toBe(0);
    expect(p.last.units).toBe(0);
    expect(p.last.revenue).toBeCloseTo((1000 * 5000 * K.maintenanceRate) / W, 6);
  });

  it("M39 G: M('softwareRevenueShare') = 0.7 books 70% of a software product's revenue; hardware is unchanged", () => {
    const share = (st: GameState, v: number): GameState => ({ ...st, research: { ...st.research, modifiers: { ...st.research.modifiers, softwareRevenueShare: v } } });
    const biz: GameData = { ...MARKET_DATA, segments: [{ id: 'biz', name: 'Biz', requiresUnlock: false, eras: Array(6).fill(segEra({ categoryMix: { db: 1 }, brandTrack: 'enterprise' })) as Segment['eras'] }] };
    const db = live({ id: 'db', categoryId: 'db', componentIds: ['core1'], price: 5000, businessModel: 'licensing', targetSegmentId: 'biz', installedBase: 1000 });
    const s0 = base(biz, [db]);
    const full = prod(mkt(s0, 1, biz), 'db').last;
    const cut = prod(mkt(share(s0, 0.7), 1, biz), 'db').last;
    expect(full.revenue).toBeGreaterThan(0);
    expect(cut.units).toBe(full.units);
    expect(cut.revenue / full.revenue).toBeCloseTo(0.7, 12);
    const data = oneSegment();
    const k0 = base(data, [live({ id: 'a' })]);
    expect(prod(mkt(share(k0, 0.7), 1, data), 'a').last.revenue).toBe(prod(mkt(k0, 1, data), 'a').last.revenue);
  });

  it("M('opsCapacity') = 1.2 raises cap.ops by exactly 20%", () => {
    const data = oneSegment();
    const s0 = base(data, [live({ id: 'a' })]);
    const boosted = { ...s0, research: { ...s0.research, modifiers: { ...s0.research.modifiers, opsCapacity: 1.2 } } };
    const plain = mkt(s0, 1, data).market.capacity.ops.cap;
    expect(mkt(boosted, 1, data).market.capacity.ops.cap / plain).toBeCloseTo(1.2, 12);
  });
});

describe('market §11.14 stockout penalty', () => {
  const data = oneSegment();
  const bal = STATIC;
  /** A garage whose ops capacity is `frac` of the product's (constant) demand. */
  function rationed(frac: number): GameState {
    const s = base(data, [live({ id: 'a' })]);
    const D = prod(mkt(s, 1, data, bal), 'a').last.demand;
    const ops = (frac * D) / (K.capPerOut[0] ?? NaN) - K.founderCap;
    return withCompany(s, { functions: { ops, sales: 0, support: 0, marketing: 0 } });
  }

  it('fill 0.5 for 100 weeks: EMA → 0.5 and consumer reputation drops by Σ stockoutRep × max(0, ema − tolerance)', () => {
    let s = rationed(0.5);
    const rep0 = s.company.reputation.consumer;
    let expected = 0;
    for (let t = 0; t < 100; t++) {
      s = mkt(s, 1, data, bal);
      expect(prod(s, 'a').last.fill).toBeCloseTo(0.5, 2);
      expected += K.stockoutRep * Math.max(0, (s.market.stockoutEma.player ?? 0) - K.stockoutTolerance);
    }
    expect(s.market.stockoutEma.player).toBeCloseTo(0.5 * (1 - (1 - K.stockoutAlpha) ** 100), 2);
    expect(rep0 - s.company.reputation.consumer).toBeCloseTo(expected, 9);
    expect(Math.abs(rep0 - s.company.reputation.consumer - 0.63)).toBeLessThan(0.05);
  });

  it('fill ≥ 0.7 throughout: no penalty; rival EMAs are tracked separately', () => {
    let s = rationed(0.7);
    s = { ...s, rivals: [rival('r1', [rivalProduct({ id: 'r1-a' })], { capacity: 1 })] };
    const rep0 = s.company.reputation.consumer;
    s = mkt(s, 100, data, bal);
    expect(s.company.reputation.consumer).toBe(rep0);
    expect(s.market.stockoutEma.player).toBeLessThanOrEqual(K.stockoutTolerance);
    expect(s.market.stockoutEma.r1).toBeGreaterThan(0.9);
  });
});

describe('market results, victory shares and purity', () => {
  it('writes company revenue, COGS and marketing; COGS = units × unitCost + fulfillment cost', () => {
    const data = oneSegment();
    const s = mkt(base(data, [live({ id: 'a', marketingBudget: 150 }), live({ id: 'dev', stage: 'development', marketingBudget: 999 })]), 1, data);
    const a = prod(s, 'a');
    expect(s.company.revenueLastWeek).toBeCloseTo(a.last.revenue, 9);
    expect(a.last.cogs).toBeCloseTo(a.last.units * 150 + a.last.revenue * K.fulfillCost.ops, 9);
    expect(s.company.cogsLastWeek).toBeCloseTo(a.last.cogs, 9);
    expect(s.company.marketingLastWeek).toBe(150);
    expect(prod(s, 'dev').last).toEqual(emptyMarketResult());
  });

  it('segment shares are EMAs of realized revenue shares per owner', () => {
    const data = oneSegment();
    const s = mkt(base(data, [live({ id: 'a' })], [rival('r1', [rivalProduct({ id: 'r1-a' })])]), 1, data);
    const shares = s.market.segmentShares.home ?? {};
    expect((shares.player ?? 0) + (shares.r1 ?? 0)).toBeCloseTo(K.shareEma, 9);
    expect(shares.player).toBeCloseTo(shares.r1 ?? NaN, 9);
  });

  it('does not mutate its input and returns plain data', () => {
    const data = oneSegment();
    const s = deepFreeze(base(data, [live({ id: 'a', marketingBudget: 150 })], [rival('r1', [rivalProduct({ id: 'r1-a' })])]));
    const json = JSON.stringify(s);
    const next = marketSystem(s, makeContext(s, data, BALANCE));
    expect(JSON.stringify(s)).toBe(json);
    expect(next).not.toBe(s);
    expect(JSON.parse(JSON.stringify(next))).toEqual(next);
  });

  it('pool breakdowns (selectors) reproduce the shares the system computed', () => {
    const s = mkt(base(MARKET_DATA, [live({ id: 'a', quality: 60 }), live({ id: 'b', price: 500 })], [rival('r1', [rivalProduct({ id: 'r1-a' })])]), 1);
    const view = buildMarketView(s, MARKET_DATA, BALANCE);
    for (const seg of view.segments) {
      if (!(seg.mix.kit && seg.mix.kit > 0)) continue;
      const pool = poolBreakdown(view, seg, 'kit', BALANCE);
      pool.entries.forEach((e, k) => {
        const p = e.isPlayer ? prod(s, e.id) : rprod(s, e.id);
        expect(pool.shares[k]).toBeCloseTo(p.last.shareBySegment[seg.id] ?? 0, 12);
      });
    }
  });
});

// --- integration with the real content (§5.11, §11.12) ------------------------------------------------------

/** Founder + one engineer build a kit computer at ref price with $150/week marketing (market.md §5.11). */
/**
 * The market.md §11.12 garage. Calibrated without competitors (the spec's worked example), so by default
 * Normal is overridden to start with no rivals; `rivals` keeps the real Normal line-up.
 */
function garageRun(weeks: number, opsHiresAt: number | null = null, rivals = false): { states: GameState[]; cashDelta: number[] } {
  const table = rivals ? DIFFICULTY : { ...DIFFICULTY, normal: { ...DIFFICULTY.normal, rivalCount: 0 } };
  let s = createGame({ seed: 3, difficulty: 'normal' }, undefined, undefined, table);
  const ctx = makeContext(s, undefined, undefined, table);
  const founder = s.company.staff[0];
  if (!founder) throw new Error('no founder');
  const states: GameState[] = [];
  const cashDelta: number[] = [];
  const apply = (st: GameState, a: Action): GameState => {
    const r = applyAction(st, a, ctx);
    return r.error === null ? r.state : st;
  };
  s = apply(s, {
    type: 'designProduct',
    design: {
      name: 'Garage Kit',
      categoryId: 'kit_computer',
      componentIds: ['cpu_8bit', 'mem_sram_4k'],
      qualityTarget: 60,
      price: 600,
      businessModel: 'oneTime',
      targetSegmentId: 'hobbyist',
      marketingBudget: 150,
      platformId: null,
      devMode: 'normal',
    },
    team: [founder.id],
  });
  if (s.products.length !== 1) throw new Error('design rejected');
  const productId = s.products[0]?.id ?? '';
  for (let t = 0; t < weeks; t++) {
    const staff = s.company.staff;
    if (!staff.some((e) => e.role === 'engineer' && !e.isFounder)) {
      const c = s.company.candidates.find((x) => x.role === 'engineer');
      if (c) s = apply(s, { type: 'hire', candidateId: c.id, salary: Math.ceil(c.askSalary), assignment: { kind: 'product', productId } });
    }
    if (opsHiresAt === t) {
      // The two Ops hires join directly (keeps the run independent of the candidate pool's rng).
      const ops = [0, 1].map((k) => makeEmployee({ id: `ops-${k}`, role: 'ops', salary: 240, hiredTick: t, assignment: { kind: 'company' } }));
      s = withCompany(s, { staff: [...s.company.staff, ...ops] });
    }
    const cash = s.company.cash;
    s = step(s, [], ctx);
    cashDelta.push(s.company.cash - cash);
    states.push(s);
  }
  return { states, cashDelta };
}

const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

describe('market integration: the garage (real content)', () => {
  const plain = garageRun(208);

  it('a scripted garage earns positive revenue within two years, and a profit of $1k–5k/week in year 2', () => {
    expect(plain.states.slice(0, 104).some((s) => s.company.revenueLastWeek > 0)).toBe(true);
    const profit = mean(plain.cashDelta.slice(52, 104));
    expect(profit).toBeGreaterThanOrEqual(1000);
    expect(profit).toBeLessThanOrEqual(5000);
  });

  it('without Ops/Sales/Support hires revenue plateaus at the founder capacity in years 3–4', () => {
    const late = plain.states.slice(104, 208);
    for (const s of late) expect(s.company.revenueLastWeek).toBeLessThanOrEqual(6000 + 1e-6);
    expect(late.at(-1)?.products[0]?.last.demand).toBeGreaterThan(6000);
  });

  it('hiring two Ops staff raises the plateau', () => {
    const ops = garageRun(208, 104);
    const end = ops.states.at(-1);
    expect(end?.company.staff.filter((e) => e.role === 'ops').length).toBe(2);
    expect(mean(ops.states.slice(156, 208).map((s) => s.company.revenueLastWeek))).toBeGreaterThan(6000 * 1.5);
  });

  it('with the real Normal rivals the same garage still sells, but rivals take most of the hobbyist market', () => {
    const contested = garageRun(104, null, true);
    const first = contested.states[0];
    expect(first?.rivals.filter((r) => r.status === 'active').length).toBe(DIFFICULTY.normal.rivalCount);
    expect(contested.states.some((s) => s.company.revenueLastWeek > 0)).toBe(true);
    const shareOf = (s: GameState | undefined, owner: string): number => s?.market.segmentShares.hobbyist?.[owner] ?? 0;
    const end = contested.states.at(-1);
    const rivalShare = (end?.rivals ?? []).reduce((a, r) => a + shareOf(end, r.id), 0);
    expect(shareOf(end, 'player')).toBeGreaterThan(0);
    expect(shareOf(end, 'player')).toBeLessThan(shareOf(plain.states[103], 'player'));
    expect(rivalShare).toBeGreaterThan(shareOf(end, 'player'));
  });
});
