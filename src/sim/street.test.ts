// M27 chunk 1 "Street" (docs/specs/midlate-game.md §2 and §4, §8 tests 1–3): market cap no longer rewards hoarding
// (sentiment prices the operating value only; a public company's idle cash above a year of revenue counts 0.75×),
// and IPO expectations a new public company can meet (street growth = market pace + half your out-performance,
// capped; a 2-quarter honeymoon; beats worth half a miss; no surprise without a bar).
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { closesSince, streetGrowth, trailingGrowth } from './finance';
import { applyFinanceEffect } from './financeEffects';
import { companyValueRows } from './financeSelectors';
import { applyAction, createGame, makeContext, step } from './index';
import { eraScale } from './scale';
import { financeSystem } from './systems/finance';
import { TEST_DATA, useNeutralNormalDifficulty } from './test-utils';
import type { Balance, FinanceState, GameData, GameState, PublicState, TickContext } from './types';
import { cashValueOf, markParts, marketCapOf, valuationOf } from './valuation';
import type { ValuationInput } from './valuation';

useNeutralNormalDifficulty();

const B = BALANCE.finance;
const G = B.guidance;
const Q = BALANCE.time.weeksPerQuarter;
const W = BALANCE.time.weeksPerYear;
const ZERO_BURN = { salaries: 0, rent: 0, compute: 0, other: 0, contracts: 0, total: 0 };
/** No listing cost and a frozen sentiment walk, so marks and earnings reactions are exact. */
const EXACT: Balance = { ...BALANCE, finance: { ...B, stockVol: 0, sentimentRevert: 0, ipo: { ...B.ipo, publicCost: 0 } } };
const FIN_DATA: GameData = { ...TEST_DATA, events: gameData.events };

function base(balance: Balance = EXACT): GameState {
  const s = createGame({ seed: 3, difficulty: 'normal' }, TEST_DATA, balance);
  return { ...s, company: { ...s.company, burn: ZERO_BURN, cash: 1e6 }, events: { ...s.events, queue: [] } };
}
const ctxOf = (s: GameState, balance: Balance = EXACT): TickContext => makeContext(s, FIN_DATA, balance);
const withFin = (s: GameState, patch: Partial<FinanceState>): GameState => ({ ...s, finance: { ...s.finance, ...patch } });
const withCo = (s: GameState, patch: Partial<GameState['company']>): GameState => ({ ...s, company: { ...s.company, ...patch } });

function pub(over: Partial<PublicState> = {}): PublicState {
  return { ipoTick: 0, shares: 1e6, marketCap: 1e8, sentiment: 1, trendRevenue: 100, trendMargin: 0.1, expectedRevenue: 100, expectedNetIncome: 10, buybackThisQuarter: 0, splits: 0, ...over };
}

const input = (over: Partial<ValuationInput> = {}): ValuationInput => ({
  revenueEma: 100_000,
  revQ: [],
  quarterFrac: 0,
  investorRep: 50,
  netMargin: 0,
  cash: 0,
  debt: 0,
  techs: 0,
  liveProducts: 0,
  ...over,
});

/** The M25 fundamental, verbatim (rivals must stay bit-identical). */
function m25Fundamental(v: ValuationInput, era: number, macro: number): number {
  const p = valuationOf(v, era, macro, BALANCE);
  const annualRevenue = v.revenueEma * W;
  return Math.max(B.minValue, Math.max(p.floor, annualRevenue * p.multiple) + (v.cash - v.debt));
}

// --- §8.1 valuation ---------------------------------------------------------------------------------------------

describe('§2 valuation: marketCapOf', () => {
  const ann = 100_000 * W; // 5.2M a year
  const op = ann * B.baseMultiple; // multiple 4.5 at rep 50, no growth, margin 0, macro 1

  it('public with cash ≤ a year of revenue: operating × S + cash − debt', () => {
    const p = valuationOf(input({ cash: 2e6, debt: 5e5 }), 1, 1, BALANCE);
    expect(p.operating).toBeCloseTo(op, 6);
    expect(marketCapOf(p, 1.5, true, BALANCE)).toBeCloseTo(op * 1.5 + 2e6 - 5e5, 6);
    const m = markParts(p, 1.5, true, BALANCE);
    expect(m.excessCash).toBe(0);
    expect(m.cashValue).toBe(2e6);
    expect(m.value).toBeCloseTo(op * 1.5 + 1.5e6, 6);
  });

  it('cash of 3 years of revenue: the excess above one year counts 0.75×', () => {
    const p = valuationOf(input({ cash: 3 * ann }), 1, 1, BALANCE);
    const m = markParts(p, 1.2, true, BALANCE);
    expect(m.excessCash).toBeCloseTo(2 * ann, 6);
    expect(m.cashValue).toBeCloseTo(ann + B.excessCashWeight * 2 * ann, 6);
    expect(m.value).toBeCloseTo(op * 1.2 + ann + 0.75 * 2 * ann, 6);
    expect(B.excessCashWeight).toBe(0.75);
    expect(B.excessCashYears).toBe(1);
  });

  it('private: cash counts 1× and no sentiment (value = fundamental)', () => {
    const p = valuationOf(input({ cash: 3 * ann, debt: 1e6 }), 1, 1, BALANCE);
    expect(marketCapOf(p, 1.8, false, BALANCE)).toBe(p.fundamental);
    expect(p.fundamental).toBeCloseTo(op + 3 * ann - 1e6, 6);
    expect(markParts(p, 1.8, false, BALANCE)).toMatchObject({ sentiment: 1, excessCash: 0, cashValue: 3 * ann, value: p.fundamental });
    expect(cashValueOf(3 * ann, ann, false, B)).toEqual({ cashValue: 3 * ann, excessCash: 0 });
  });

  it('negative cash counts 1×, public or not', () => {
    const p = valuationOf(input({ cash: -1e6 }), 1, 1, BALANCE);
    expect(marketCapOf(p, 1.4, true, BALANCE)).toBeCloseTo(op * 1.4 - 1e6, 6);
    expect(cashValueOf(-1e6, ann, true, B)).toEqual({ cashValue: -1e6, excessCash: 0 });
  });

  it('cash is never multiplied by sentiment: d(market cap)/dS = operating value', () => {
    for (const cash of [0, 1e6, 3 * ann, 50 * ann]) {
      const p = valuationOf(input({ cash }), 1, 1, BALANCE);
      const lo = marketCapOf(p, 1, true, BALANCE);
      const hi = marketCapOf(p, 2.5, true, BALANCE);
      expect(hi - lo).toBeCloseTo(1.5 * p.operating, 4);
    }
  });

  it('the minValue floor applies', () => {
    const p = valuationOf(input({ revenueEma: 0, cash: -1e12 }), 1, 1, BALANCE);
    expect(marketCapOf(p, 1, true, BALANCE)).toBe(B.minValue);
    expect(marketCapOf(p, 1, false, BALANCE)).toBe(B.minValue);
  });

  it('rival valuation (valuationOf fundamental, no stakes) is bit-identical to the M25 formula', () => {
    const cases: [Partial<ValuationInput>, number, number][] = [
      [{}, 1, 1],
      [{ cash: 1.234567e9, debt: 0, revQ: [1e5, 1.1e5, 1.3e5, 1.2e5, 1.5e5], quarterFrac: 0.3846, netMargin: 0.137 }, 4, 1.21],
      [{ revenueEma: 7.77e8, cash: -3.3e7, investorRep: 83.2, netMargin: -0.4, techs: 140, liveProducts: 9 }, 6, 0.45],
      [{ revenueEma: 0, cash: 2e4, techs: 3, liveProducts: 1 }, 2, 1],
    ];
    for (const [over, era, macro] of cases) {
      const v = input(over);
      expect(valuationOf(v, era, macro, BALANCE).fundamental).toBe(m25Fundamental(v, era, macro));
    }
  });

  it('the finance step marks a public company at operating × S + cashValue − debt (cash outside sentiment)', () => {
    const s0 = withFin(withCo(base(), { cash: 3 * ann, revenueLastWeek: 100_000 }), { revenueEma: 100_000, public: pub({ sentiment: 1.8 }), stage: 'public' });
    const out = financeSystem({ ...s0, tick: 5 }, ctxOf(s0));
    const p = out.finance.valuationParts;
    expect(p.sentiment).toBe(1.8);
    expect(out.finance.valuation).toBe(p.value);
    expect(out.finance.public?.marketCap).toBe(p.value);
    expect(p.value).toBeCloseTo(p.operating * 1.8 + p.cashValue - p.debt, 4);
    expect(p.excessCash).toBeCloseTo(out.company.cash - ann, 4);
  });
});

describe('§2 the tooltip rows add up to the value', () => {
  const ann = 100_000 * W;
  for (const [name, over, sentiment, isPub] of [
    ['public, excess cash and debt', { cash: 4 * ann, debt: 2e6 }, 1.52, true],
    ['public, cash under a year', { cash: 0.5 * ann }, 0.8, true],
    ['public, overdrawn', { cash: -2e6 }, 1.1, true],
    ['private', { cash: 4 * ann, debt: 1e6 }, 1, false],
    ['floor-bound at minValue', { revenueEma: 0, cash: -1e12 }, 1, true],
  ] as [string, Partial<ValuationInput>, number, boolean][]) {
    it(name, () => {
      const parts = markParts(valuationOf(input(over), 3, 1, BALANCE), sentiment, isPub, BALANCE);
      const b = companyValueRows(parts, isPub, BALANCE);
      let sum = 0;
      for (const r of b.rows) sum += r.amount;
      expect(b.total).toBe(parts.value);
      expect(sum).toBeCloseTo(b.total, 3);
      expect(b.rows.some((r) => r.id === 'sentiment')).toBe(isPub);
      expect(b.rows.some((r) => r.id === 'excessCash')).toBe(parts.excessCash > 0);
    });
  }

  it('the finance step and the buyback keep the stored rows in line with finance.valuation', () => {
    const s0 = withFin(withCo(base(), { cash: 3 * ann, revenueLastWeek: 100_000 }), { revenueEma: 100_000, public: pub({ sentiment: 1.4 }), stage: 'public' });
    const ctx = ctxOf(s0);
    const marked = financeSystem({ ...s0, tick: 5 }, ctx);
    const after = applyAction(marked, { type: 'buyback', amount: 1e6 }, ctx).state;
    for (const s of [marked, after]) {
      const b = companyValueRows(s.finance.valuationParts, true, BALANCE);
      expect(b.total).toBe(s.finance.valuation);
      expect(b.rows.reduce((a, r) => a + r.amount, 0)).toBeCloseTo(s.finance.valuation, 3);
    }
  });
});

// --- §8.2 spending neutrality -----------------------------------------------------------------------------------

describe('§2 spending costs at most what it costs', () => {
  const ann = 100_000 * W;
  /** A public company at S = 1.8 holding `cash`, marked by one finance step. */
  const marked = (cash: number): GameState => {
    const s0 = withFin(withCo(base(), { cash, revenueLastWeek: 100_000 }), { revenueEma: 100_000, public: pub({ sentiment: 1.8 }), stage: 'public' });
    return financeSystem({ ...s0, tick: 5 }, ctxOf(s0));
  };

  it('a buyback of X lowers market cap by at most X (not 1.8X), and retiring excess cash lifts the share price', () => {
    const s = marked(3 * ann);
    const before = s.finance.valuation;
    const x = 0.04 * before;
    const r = applyAction(s, { type: 'buyback', amount: x }, ctxOf(s));
    expect(r.error).toBeNull();
    const drop = before - r.state.finance.valuation;
    expect(drop).toBeLessThanOrEqual(x);
    expect(drop).toBeGreaterThan(0);
    const price = (st: GameState): number => (st.finance.public?.marketCap ?? 0) / (st.finance.public?.shares ?? 1);
    expect(price(r.state)).toBeGreaterThan(price(s));
  });

  it('spending X on anything (cash − X before the mark) lowers market cap by at most X', () => {
    for (const cash of [0.5 * ann, 3 * ann]) {
      const x = 0.25 * ann;
      const a = marked(cash).finance.valuation;
      const b = marked(cash - x).finance.valuation;
      expect(a - b).toBeLessThanOrEqual(x * (1 + 1e-12));
      expect(a - b).toBeGreaterThanOrEqual(B.excessCashWeight * x * (1 - 1e-12));
    }
  });

  it('a sentiment effect moves only the operating value', () => {
    const s = marked(3 * ann);
    const p = s.finance.valuationParts;
    const out = applyFinanceEffect(s, { kind: 'sentiment', mult: 0.9 }, ctxOf(s));
    expect(out.finance.public?.sentiment).toBeCloseTo(1.62, 12);
    expect(s.finance.valuation - out.finance.valuation).toBeCloseTo(p.operating * 1.8 * 0.1, 3);
    expect(out.finance.public?.marketCap).toBe(out.finance.valuation);
    expect(out.finance.valuationParts.value).toBe(out.finance.valuation);
  });
});

// --- §8.3 guidance ------------------------------------------------------------------------------------------------

describe('§4 street growth: g4 and the cap', () => {
  it('g4 is the trailing growth per quarter of the closes', () => {
    expect(trailingGrowth([])).toBe(0);
    expect(trailingGrowth([100])).toBe(0);
    expect(trailingGrowth([100, 110, 121, 133.1, 146.41])).toBeCloseTo(0.1, 12);
    expect(trailingGrowth([100, 150])).toBeCloseTo(0.5, 12);
    expect(trailingGrowth([0, 0, 0])).toBe(-1); // spec formula: max(1, base); the bar is 0 anyway with no revenue
  });

  it('gExp = clamp(anchor + trust × (g4 − anchor), min, max), the anchor by era', () => {
    const at = (g: number, era: number) => streetGrowth([100, 100 * (1 + g)], era, B);
    expect(at(0.06, 2).gExp).toBeCloseTo(0.06, 12); // growing at the market pace: the market pace
    expect(at(0.1, 2).gExp).toBeCloseTo(0.06 + 0.5 * 0.04, 12);
    expect(at(0.3, 2)).toMatchObject({ gExp: G.max, capped: true });
    expect(at(-0.5, 2)).toMatchObject({ gExp: G.min, capped: true });
    expect(at(0, 6).gExp).toBeCloseTo(0.005, 12);
    expect(streetGrowth([], 1, B).gExp).toBeCloseTo(0.025, 12);
    expect(G.anchor).toEqual([0.05, 0.06, 0.06, 0.05, 0.04, 0.01]);
    expect([G.trust, G.min, G.max, G.ipoGraceQuarters, G.ipoGuide]).toEqual([0.5, -0.1, 0.08, 2, 0.95]);
  });

  it('closes since the IPO count the closes in [ipoTick, tick]', () => {
    expect(closesSince(0, 11, Q)).toBe(0);
    expect(closesSince(0, 12, Q)).toBe(1);
    expect(closesSince(12, 12, Q)).toBe(1);
    expect(closesSince(13, 24, Q)).toBe(0);
    expect(closesSince(13, 25, Q)).toBe(1);
    expect(closesSince(13, 38, Q)).toBe(2);
  });
});

describe('§4 earnings: beats move sentiment half as much as misses', () => {
  /** Public at the quarter-close tick with the running quarter booked (no flows this week). */
  const closing = (revenue: number, netIncome: number, over: Partial<PublicState> = {}): GameState => {
    const s = withFin(base(), { public: pub({ sentiment: 1, ipoTick: -1000, ...over }), stage: 'public' });
    return { ...withFin(s, { quarter: { weeks: 12, revenue, cogs: 0, opex: 0, interest: 0, netIncome }, quarters: [] }), tick: 12 };
  };

  it('+10% beat → e^0.1; −10% miss → e^−0.2', () => {
    const beat = financeSystem(closing(110, 10), ctxOf(closing(110, 10)));
    expect(beat.finance.public?.sentiment).toBeCloseTo(Math.exp(0.1), 12);
    const miss = financeSystem(closing(90, 10), ctxOf(closing(90, 10)));
    expect(miss.finance.public?.sentiment).toBeCloseTo(Math.exp(-0.2), 12);
    expect(B.surpriseKBeat).toBe(1);
    expect(B.surpriseK).toBe(2);
  });

  it('hype breaks even (net sentiment ≥ ×1 over the call and the close) only at a ≥ ~10% beat of trend', () => {
    // Hype: sentiment ×1.06 now, bar trend × 1.1 at margin + 2 points. Trend 1000 at margin 0; revenue = trend × (1 + b).
    const net = (b: number): number => {
      const rev = 1000 * (1 + b);
      const s0 = closing(rev, 0, { expectedRevenue: 1100, expectedNetIncome: 1100 * 0.02 });
      return 1.06 * (financeSystem(s0, ctxOf(s0)).finance.public?.sentiment ?? 0);
    };
    expect(net(0)).toBeCloseTo(0.85, 2);
    expect(net(0.05)).toBeLessThan(1);
    expect(net(0.08)).toBeLessThan(1);
    expect(net(0.1)).toBeGreaterThanOrEqual(1);
    // Conservative on trend: bar 0.95 × trend, sentiment ×0.97, then a ≈ +5% beat: ≈ ×1.02.
    const c0 = closing(1000, 0, { expectedRevenue: 950, expectedNetIncome: 0 });
    expect(0.97 * (financeSystem(c0, ctxOf(c0)).finance.public?.sentiment ?? 0)).toBeCloseTo(1.022, 2);
  });

  it('no bar (expectations 0): no surprise, no earnings_call, no pressure or reputation change; only the bar is set', () => {
    const s = withFin(closing(1000, 100, { expectedRevenue: 0, expectedNetIncome: 0 }), { rounds: [{ roundId: 'seed', tick: 0, raised: 1, preMoney: 1, postMoney: 2, dilution: 0.1, down: false }] });
    const out = financeSystem(s, ctxOf(s));
    expect(out.finance.quarters.at(-1)?.surprise).toBeNull();
    expect((out.events as unknown as { queue: unknown[] }).queue).toEqual([]);
    expect(out.finance.public?.sentiment).toBe(1);
    expect(out.finance.boardPressure).toBe(0);
    expect(out.company.reputation.investor).toBe(s.company.reputation.investor);
    expect(out.finance.public?.expectedRevenue).toBeGreaterThan(1000);
    expect(out.log.some((l) => l.text.startsWith('Quarterly results'))).toBe(false);
  });

  it('a scenario that starts public skips the first surprise and judges the second', () => {
    const data = gameData;
    let s = createGame({ seed: 4, difficulty: 'normal', scenarioId: 'cloud-2016' }, data);
    expect(s.finance.public?.expectedRevenue).toBe(0);
    // Marked with marketCapOf at sentiment 1.
    expect(s.finance.valuation).toBe(s.finance.valuationParts.value);
    expect(s.finance.valuation).toBeCloseTo(marketCapOf(s.finance.valuationParts, 1, true, BALANCE), 3);
    const ctx = makeContext(s, data);
    const start = s.finance.quarters.length;
    while (s.finance.quarters.length < start + 2 && s.status === 'running') s = step(s, [], ctx);
    const [first, second] = s.finance.quarters.slice(start);
    expect(first?.surprise).toBeNull();
    expect(typeof second?.surprise).toBe('number');
    const calls = s.events.history.filter((h) => h.eventId === 'earnings_call').length + (s.events.pending?.eventId === 'earnings_call' ? 1 : 0);
    expect(calls).toBeLessThanOrEqual(1);
  });
});

describe('§4 expectations a new public company can meet', () => {
  /**
   * Era 2, revenue growing g per quarter week by week at a 20% margin; listed right after the close at tick `ipoAt`.
   * Returns the quarter records after the IPO and the public state after each close.
   */
  function listedRun(gBefore: number, gAfter: number, quartersAfter: number): { surprises: (number | null)[]; ratios: number[]; growth: number[] } {
    let s = withCo(base(), { reputation: { ...base().company.reputation, investor: 50 } });
    s = { ...s, world: { ...s.world, era: 2 } };
    const ctx = ctxOf(s);
    const ipoAt = 8 * Q;
    const r0 = (2 * B.ipo.minRevenue * eraScale(2, BALANCE)) / W;
    let rev = r0;
    const surprises: (number | null)[] = [];
    const ratios: number[] = [];
    const growth: number[] = [];
    for (let t = 0; t < ipoAt + quartersAfter * Q; t++) {
      s = { ...s, tick: t };
      if (t === ipoAt) {
        const r = applyAction(s, { type: 'ipo', floatFrac: 0.2 }, ctx);
        expect(r.error).toBeNull();
        s = r.state;
        const p = s.finance.public as PublicState;
        ratios.push(p.expectedRevenue / p.trendRevenue);
        growth.push(p.trendRevenue / (s.finance.quarters.at(-1)?.revenue ?? 1) - 1);
      }
      const g = t < ipoAt ? gBefore : gAfter;
      rev *= (1 + g) ** (1 / Q);
      s = withCo(s, { revenueLastWeek: rev, cogsLastWeek: 0.8 * rev, marketingLastWeek: 0, cash: s.company.cash });
      s = financeSystem(s, ctx);
      if (t >= ipoAt && (t + 1) % Q === 0) {
        const p = s.finance.public as PublicState;
        surprises.push(s.finance.quarters.at(-1)?.surprise ?? null);
        ratios.push(p.expectedRevenue / p.trendRevenue);
        growth.push(p.trendRevenue / (s.finance.quarters.at(-1)?.revenue ?? 1) - 1);
      }
    }
    return { surprises, ratios, growth };
  }

  it('growing at the market pace: beats in the honeymoon, then meets expectations (|s| < 1%)', () => {
    const anchor = G.anchor[1] ?? 0;
    const { surprises } = listedRun(anchor, anchor, 5);
    expect(surprises).toHaveLength(5);
    // On trend against a 0.95 bar at a 20% margin: s = 1/0.95 − 1 + 0.2 × 0.05 / 0.95 ≈ +6.3%.
    for (const s of surprises.slice(0, 2)) expect(s ?? -1).toBeCloseTo(1 / 0.95 - 1 + (0.2 * 0.05) / 0.95, 2);
    for (const s of surprises.slice(2)) expect(Math.abs(s ?? 1)).toBeLessThan(0.01);
  });

  it('the S1 path (+30% a quarter before the IPO, +5% after): expected growth ≤ 8%, honeymoon at 0.95 × trend for exactly 2 closes', () => {
    const { surprises, ratios, growth } = listedRun(0.3, 0.05, 4);
    for (const g of growth) expect(g).toBeLessThanOrEqual(G.max + 1e-12);
    expect(growth[0]).toBeCloseTo(G.max, 12); // the pre-IPO spurt hits the cap, not +30%
    // Bars set at the IPO and the first close are honeymoon bars (judged at closes 1 and 2); later ones are trend.
    expect(ratios.map((r) => Number(r.toFixed(12)))).toEqual([0.95, 0.95, 1, 1, 1]);
    // The first quarter beats its bar (the old rule expected +30% and missed by ~a third).
    expect(surprises[0] ?? -1).toBeGreaterThan(0);
  });
});
