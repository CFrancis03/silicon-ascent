// M35 leftovers (docs/specs/m35-leftovers.md §8): A, contract research priced on company size; B, the Dominance hold
// as a credit clock that slows and drains instead of resetting.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY, SIM_RULES_REV } from '../data/balance';
import { applyAction } from './actions';
import { makeContext } from './context';
import { contractResearchQuote, contractResearchRp, contractRpPrice } from './contractResearch';
import { createGame } from './create';
import { contractSizePricePerRp } from './economy';
import { victoryReach } from './retire';
import { deserialize, serialize } from './save';
import { dominanceRateOf, nextDominanceWeeks, victoryBars, victoryMetrics, victorySystem } from './systems/victory';
import { step } from './tick';
import { makeEmployee, useNeutralNormalDifficulty, withCompany } from './test-utils';
import { DISCIPLINES } from './types';
import type { Balance, Employee, GameState, SegmentState, TickContext } from './types';
import { victoryPaths } from './victorySelectors';

useNeutralNormalDifficulty();

const E = BALANCE.economy;
const C = BALANCE.research.contract;
const D = BALANCE.victory.dominance;
/**
 * The spec's reference clock (m35-leftovers.md §3: band 0.1, maxRate 2, maxFade 2); the test cases quote it. The live
 * band is a balance knob (the M35 pass set 0.15 for the slope acceptance), so the clock tests run on this fixture.
 */
// M39 D4: the M35 clock as specified there, i.e. with the position arm off (arm.weeks 0) and the M35 minEra 5.
const SPEC_CLOCK: Balance = {
  ...BALANCE,
  victory: { ...BALANCE.victory, dominance: { ...D, band: 0.1, maxRate: 2, maxFade: 2, minEra: 5, arm: { ...D.arm, weeks: 0 } } },
};
const SD = SPEC_CLOCK.victory.dominance;
const WPY = BALANCE.time.weeksPerYear;
const W = (era: number): number => E.wageIndex[era - 1] as number;

// --- A. labs priced on company size ----------------------------------------------------------------------------

function researchers(s: GameState, n: number): Employee[] {
  const salary = E.roleBaseSalary.researcher * s.company.wageIndex * s.company.unitSize;
  return Array.from({ length: n }, (_, i) => makeEmployee({ id: `r${String(i)}`, salary, hiredTick: -100, morale: 70 }));
}

/** An era-`era` company at full pay with `n` researchers, `cash` and an annual revenue EMA of `annualRevenue`. */
function lab(era: number, n: number, annualRevenue: number, cash = 1e12): { s: GameState; ctx: TickContext } {
  const g = createGame({ seed: 3, difficulty: 'normal' });
  const ctx = makeContext(g);
  const unitSize = E.unitSizeByEra[era - 1] as number;
  const at: GameState = { ...g, world: { ...g.world, era, eraStartTick: g.tick - 500 }, finance: { ...g.finance, revenueEma: annualRevenue / WPY } };
  const s0 = withCompany(at, { wageIndex: W(era), unitSize, wageScale: W(era) * unitSize, cash, candidates: [] });
  return { s: withCompany(s0, { staff: [...s0.company.staff, ...researchers(s0, n)] }), ctx };
}

/** A quote-only state: in-house RP `R` (all software, no contract RP), annual revenue `rev`. */
function quoteState(R: number, rev: number, era = C.minEra + 1): { s: GameState; ctx: TickContext } {
  const { s, ctx } = lab(era, 0, rev);
  const rpRate = { hardware: 0, software: R, networking: 0, data: 0, design: 0 };
  return { s: withCompany(s, { rpRate, contractResearch: { ...s.company.contractResearch, rp: 0, spend: 0 } }), ctx };
}

describe('M35 A: contract research is priced on the larger of researcher pay and company size', () => {
  it('pay basis: with no or little revenue p0 is the M30 pay price and the bought RP is bit-identical', () => {
    const { s: s0, ctx } = lab(C.minEra, 4, 0);
    const buy = (s: GameState): GameState => step(applyAction(s, { type: 'setContractResearch', budget: 50_000, discipline: 'software' }, ctx).state, [], ctx);
    const none = buy(s0);
    const base = step(s0, [], ctx);
    const inHouse = DISCIPLINES.reduce((a, d) => a + base.company.rpRate[d], 0);
    expect(none.company.contractResearch.rp).toBe(contractResearchRp(50_000, inHouse, contractRpPrice(none, BALANCE, ctx.diff), C.maxMult));
    // A small revenue (size price under the pay price) buys exactly the same.
    const small = buy({ ...s0, finance: { ...s0.finance, revenueEma: 1e5 / WPY } });
    expect(small.company.contractResearch.rp).toBe(none.company.contractResearch.rp);
    const q = contractResearchQuote(none, 50_000, 'software', ctx);
    expect(q.priceBasis).toBe('pay');
    expect(q.pricePerRp).toBe(q.payPrice);
    expect(q.sizePrice).toBe(0); // revenue 0: no size price
    expect(q.revenueShare).toBe(0); // and no revenue share to show
  });

  it('size basis: Rev 1e11, R 1,000, m 0.3: 3% of revenue a year buys half the ceiling, 6% three quarters', () => {
    const rev = 1e11;
    const R = 1000;
    const pPay = 1; // far under the size price
    const p0 = Math.max(pPay, contractSizePricePerRp(rev, R, 0.3, 0.03, 52));
    const S = (0.03 * rev) / 52;
    expect(contractResearchRp(S, R, p0, 0.3) / (0.5 * 0.3 * R)).toBeCloseTo(1, 9);
    expect(contractResearchRp(2 * S, R, p0, 0.3) / (0.75 * 0.3 * R)).toBeCloseTo(1, 9);
    // The same through the quote, at the live knobs.
    const { s, ctx } = quoteState(R, rev);
    const half = (C.halfCeilingShare * rev) / WPY;
    const q = contractResearchQuote(s, half, 'software', ctx);
    expect(q.priceBasis).toBe('size');
    expect(q.pricePerRp).toBe(q.sizePrice);
    expect(q.halfCeilingSpend / half).toBeCloseTo(1, 12);
    expect(q.rp / (q.maxRp / 2)).toBeCloseTo(1, 9);
    expect(q.revenueShare).toBeCloseTo(C.halfCeilingShare, 12);
  });

  it('R independence: doubling in-house RP under the size basis keeps halfCeilingSpend and doubles the RP', () => {
    const rev = 1e11;
    const a = quoteState(1000, rev);
    const b = quoteState(2000, rev);
    const S = 1e7;
    const qa = contractResearchQuote(a.s, S, 'software', a.ctx);
    const qb = contractResearchQuote(b.s, S, 'software', b.ctx);
    expect(qa.priceBasis).toBe('size');
    expect(qb.priceBasis).toBe('size');
    expect(qb.halfCeilingSpend / qa.halfCeilingSpend).toBeCloseTo(1, 12);
    expect(qb.rp / qa.rp).toBeCloseTo(2, 9);
  });

  it('continuity: at pPay = pSize the price and RP are continuous and priceBasis flips there', () => {
    const R = 500;
    const { s: probe, ctx } = quoteState(R, 0);
    const pPay = contractResearchQuote(probe, 0, 'software', ctx).payPrice;
    // pSize = share × Rev / (52 m R ln 2) = pPay at Rev*.
    const revStar = (pPay * WPY * C.maxMult * R * Math.LN2) / C.halfCeilingShare;
    const S = 0.2 * C.maxMult * R * pPay;
    const below = contractResearchQuote(quoteState(R, revStar * (1 - 1e-9)).s, S, 'software', ctx);
    const above = contractResearchQuote(quoteState(R, revStar * (1 + 1e-9)).s, S, 'software', ctx);
    expect(below.priceBasis).toBe('pay');
    expect(above.priceBasis).toBe('size');
    expect(above.pricePerRp / below.pricePerRp).toBeCloseTo(1, 8);
    expect(above.rp / below.rp).toBeCloseTo(1, 8);
  });

  it('quote: revenueShare = spend × 52 / Rev, payPrice / premium is the in-house price, the staff step agrees', () => {
    const rev = 4e10;
    const { s: s0, ctx } = lab(C.minEra + 1, 6, rev);
    const budget = 2e7;
    const s1 = step(applyAction(s0, { type: 'setContractResearch', budget, discipline: 'data' }, ctx).state, [], ctx);
    const q = contractResearchQuote(s1, budget, 'data', ctx);
    const annual = s1.finance.revenueEma * WPY;
    expect(q.revenueShare).toBeCloseTo((q.spend * WPY) / annual, 12);
    expect(q.payPrice / C.premium).toBeCloseTo((E.roleBaseSalary.researcher * s1.company.wageIndex) / (E.eraProd[C.minEra] as number), 6);
    expect(q.pricePerRp).toBe(Math.max(q.payPrice, q.sizePrice));
    // The staff step charged p0 = max(pay, size) on the revenue it saw (before this week's finance step).
    const inHouse = DISCIPLINES.reduce((a, d) => a + s1.company.rpRate[d], 0) - s1.company.contractResearch.rp;
    const sizeThen = contractSizePricePerRp(rev, inHouse, C.maxMult, C.halfCeilingShare, WPY);
    const p0Then = Math.max(contractRpPrice(s1, BALANCE, ctx.diff), sizeThen);
    expect(s1.company.contractResearch.rp).toBeCloseTo(contractResearchRp(budget, inHouse, p0Then, C.maxMult), 6);
    expect(sizeThen).toBeGreaterThan(contractRpPrice(s1, BALANCE, ctx.diff)); // the size basis applied
  });

  it('zero revenue or no in-house RP: no size price (no division by zero)', () => {
    expect(contractSizePricePerRp(0, 100, C.maxMult, C.halfCeilingShare, WPY)).toBe(0);
    expect(contractSizePricePerRp(1e10, 0, C.maxMult, C.halfCeilingShare, WPY)).toBe(0);
    expect(contractSizePricePerRp(-5, 100, C.maxMult, C.halfCeilingShare, WPY)).toBe(0);
    const { s, ctx } = quoteState(0, 1e10);
    const q = contractResearchQuote(s, 1e6, 'software', ctx);
    expect(q.rp).toBe(0);
    expect(q.sizePrice).toBe(0);
    expect(Number.isFinite(q.halfCeilingSpend)).toBe(true);
  });
});

// --- B. the Dominance hold clock -------------------------------------------------------------------------------

describe('M35 B: the Dominance hold is a credit clock', () => {
  it('rate: x = 1 → +1; 0.95 → +0.5; 0.9 → 0; 0.8 → −1; 0.5 → −2; 1.3 → +2 (defaults band 0.1, maxRate 2, maxFade 2)', () => {
    const K = { band: 0.1, maxRate: 2, maxFade: 2 };
    expect(dominanceRateOf(1, K)).toBe(1);
    expect(dominanceRateOf(0.95, K)).toBeCloseTo(0.5, 12);
    expect(dominanceRateOf(0.9, K)).toBeCloseTo(0, 12);
    expect(dominanceRateOf(0.8, K)).toBeCloseTo(-1, 12);
    expect(dominanceRateOf(0.5, K)).toBe(-2);
    expect(dominanceRateOf(0, K)).toBe(-2);
    expect(dominanceRateOf(1.1, K)).toBeCloseTo(2, 12);
    expect(dominanceRateOf(1.3, K)).toBe(2);
    // The live knobs stay in the spec's ranges (band 0.1–0.15).
    expect(D.band).toBeGreaterThanOrEqual(0.1);
    expect(D.band).toBeLessThanOrEqual(0.15);
    expect(SD.maxRate).toBe(2);
    expect(D.maxFade).toBe(2);
    // At the live band the clock pauses at (1 − band) × bar and is at maxRate from (1 + band) × bar.
    expect(dominanceRateOf(1 - D.band, D)).toBeCloseTo(0, 12);
    expect(dominanceRateOf(1 + D.band, D)).toBeCloseTo(D.maxRate, 12);
  });

  it('credit never goes under 0 and is 0 before minEra', () => {
    expect(nextDominanceWeeks(0.5, -2, D.minEra, D.minEra)).toBe(0);
    expect(nextDominanceWeeks(3, -1, D.minEra, D.minEra)).toBe(2);
    expect(nextDominanceWeeks(50, 2, D.minEra - 1, D.minEra)).toBe(0);
  });

  /** Era-5 Normal game on the spec clock, six big segments: the player holds bar × x in the first five (r1 the rest). */
  function field(x: number, qualifying = 5): { s: GameState; ctx: TickContext } {
    const g = createGame({ seed: 4, difficulty: 'normal' }, gameData, SPEC_CLOCK);
    const ctx = makeContext(g, gameData, SPEC_CLOCK);
    const bar = victoryBars(g, BALANCE, ctx.diff).dominanceShare;
    const seg0 = Object.values(g.market.segments)[0] as SegmentState;
    const segments: Record<string, SegmentState> = {};
    const segmentShares: Record<string, Record<string, number>> = {};
    for (let i = 0; i < 6; i++) {
      segments[`big${String(i)}`] = { ...seg0, size: 1e9 };
      segmentShares[`big${String(i)}`] = { player: i < qualifying ? bar * x : 0, r1: 0.05 };
    }
    return { s: { ...g, world: { ...g.world, era: SD.minEra }, market: { ...g.market, segments, segmentShares } }, ctx };
  }

  /** Runs the victory step `n` weeks at margin `x` (keeps the run's victory state). */
  function weeks(s0: GameState, x: number, n: number): GameState {
    let s = s0;
    const shares = field(x).s.market;
    for (let i = 0; i < n && s.status === 'running'; i++) {
      const out = victorySystem({ ...s, market: { ...s.market, segments: shares.segments, segmentShares: shares.segmentShares } }, makeContext(s, gameData, SPEC_CLOCK));
      s = out.status === 'running' ? { ...out, tick: out.tick + 1 } : out;
    }
    return s;
  }

  it('margin and rate are in the metrics; 4 qualifying segments drain at maxFade; held keeps meaning x ≥ 1', () => {
    const at = (x: number, q = 5) => {
      const { s, ctx } = field(x, q);
      return victoryMetrics(s, ctx);
    };
    expect(at(1).dominanceMargin).toBeCloseTo(1, 12);
    expect(at(1).dominanceRate).toBeCloseTo(1, 12);
    expect(at(1).dominanceHeld).toBe(true);
    expect(at(0.95).dominanceHeld).toBe(false);
    expect(at(0.95).dominanceRate).toBeCloseTo(0.5, 9);
    expect(at(1.3).dominanceRate).toBe(SD.maxRate);
    const four = at(1.2, 4);
    expect(four.dominanceMargin).toBe(0);
    expect(four.dominanceRate).toBe(-SD.maxFade);
    // Before minEra: rate 0 and no credit.
    const { s, ctx } = field(1.3);
    const early: GameState = { ...s, world: { ...s.world, era: SD.minEra - 1 } };
    expect(victoryMetrics(early, ctx).dominanceRate).toBe(0);
    expect(victorySystem({ ...early, victory: { ...early.victory, dominanceWeeks: 30 } }, ctx).victory.dominanceWeeks).toBe(0);
  });

  it('no reset: 100 weeks at the bar, one week at 0.85 (−0.5), then the bar again wins on the 5th week, not 104 later', () => {
    const { s } = field(1);
    const s100 = weeks(s, 1, 100);
    expect(s100.victory.dominanceWeeks).toBe(100);
    const dip = weeks(s100, 0.85, 1);
    expect(dip.victory.dominanceWeeks).toBeCloseTo(99.5, 9);
    expect(weeks(dip, 1, 4).status).toBe('running');
    const won = weeks(dip, 1, 5);
    expect(won.outcome).toMatchObject({ kind: 'victory', path: 'dominance', tick: dip.tick + 4 });
    // At the bar the old count still holds: 103 weeks running, the 104th wins.
    expect(weeks(s, 1, 103).status).toBe('running');
    expect(weeks(s, 1, 104).outcome).toMatchObject({ kind: 'victory', path: 'dominance' });
    // Well over the bar: 52 weeks.
    expect(weeks(s, 1.2, 51).status).toBe('running');
    expect(weeks(s, 1.2, 52).outcome).toMatchObject({ kind: 'victory', path: 'dominance' });
  });

  it('a collapse drains the credit at maxFade, floored at 0; a pause keeps it', () => {
    const { s } = field(1);
    const s10 = weeks(s, 1, 10);
    expect(weeks(s10, 0.9, 20).victory.dominanceWeeks).toBeCloseTo(10, 9);
    expect(weeks(s10, 0.5, 3).victory.dominanceWeeks).toBe(10 - 3 * SD.maxFade);
    expect(weeks(s10, 0.5, 20).victory.dominanceWeeks).toBe(0);
  });

  it('the panel shows whole weeks held, the margin and the clock', () => {
    const { s } = field(1);
    const dip = weeks(weeks(s, 1, 40), 0.95, 1);
    const ctx = makeContext(dip, gameData, SPEC_CLOCK);
    const v = victoryPaths(dip, ctx).find((p) => p.path === 'dominance');
    expect(v?.weeks).toBe(40);
    expect(v?.dominanceClock?.credit).toBeCloseTo(40.5, 9);
    expect(v?.blocker).toMatch(/^0 of 5 segments at \d+%\+ \(5th segment \d+% vs \d+% bar: clock ×0\.5\)$/);
    const held = victoryPaths(weeks(dip, 1.3, 1), ctx).find((p) => p.path === 'dominance');
    expect(held?.blocker).toMatch(/^Held 42 of 104 weeks \(5th segment \d+% vs \d+% bar: clock ×2\.0\)$/);
  });

  it('Retire reach: credit 60 of 104 at maxRate 2 is open with 22 weeks left, closed with 21', () => {
    const reach = (left: number): boolean => {
      const { s: f } = field(1);
      const s: GameState = { ...f, tick: BALANCE.time.endTick - left, world: { ...f.world, era: 6 }, victory: { ...f.victory, dominanceWeeks: 60 } };
      return victoryReach(s, makeContext(s, gameData, SPEC_CLOCK)).paths.dominance.open;
    };
    expect(D.holdWeeks).toBe(104);
    expect(D.maxRate).toBe(2);
    expect(reach(22)).toBe(true);
    expect(reach(21)).toBe(false);
  });

  it('an old save holding an integer dominanceWeeks loads and carries on as credit', () => {
    const { s } = field(1);
    const old = { ...s, victory: { ...s.victory, dominanceWeeks: 37 } };
    const loaded = deserialize(serialize(old), gameData);
    expect(loaded.victory.dominanceWeeks).toBe(37);
    expect(weeks(loaded, 1, 1).victory.dominanceWeeks).toBe(38);
    // A fractional credit survives a save too.
    const frac = weeks(loaded, 0.95, 1);
    expect(deserialize(serialize(frac), gameData).victory.dominanceWeeks).toBeCloseTo(37.5, 12);
  });

  it(`rules revision ${String(SIM_RULES_REV)}: M35 is a rules change`, () => {
    expect(SIM_RULES_REV).toBeGreaterThanOrEqual(16);
    expect(DIFFICULTY.hard.dominanceBarMult).toBeGreaterThan(0.8);
  });
});
