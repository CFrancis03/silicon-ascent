// M30 part A L3 (docs/specs/design-m30-a.md §2): an investor-relations budget lifts the valuation multiple, with
// diminishing returns, a cap and decay, for real cash; buybacks never lower market cap by more than the cash spent.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { applyAction, createGame, makeContext, step } from './index';
import { NO_IR, irAdjOf, irTarget, irWeek } from './investorRelations';
import type { GameState, PublicState, TickContext } from './types';

// --- L3 ----------------------------------------------------------------------------------------------------------

const PUB: PublicState = {
  ipoTick: 0,
  shares: 1e9,
  marketCap: 1e11,
  sentiment: 1,
  trendRevenue: 0,
  trendMargin: 0,
  expectedRevenue: 0,
  expectedNetIncome: 0,
  buybackThisQuarter: 0,
  splits: 0,
};

/** A public era-5 company with $100M/wk revenue and $50B cash. */
function publicCo(): { s: GameState; ctx: TickContext } {
  const s0 = createGame({ seed: 3, difficulty: 'hard' });
  const rev = 1e8;
  const s: GameState = {
    ...s0,
    world: { ...s0.world, era: 5 },
    company: { ...s0.company, cash: 5e10, revenueLastWeek: rev },
    finance: { ...s0.finance, stage: 'public', public: { ...PUB }, revenueEma: rev, revQ: [rev, rev, rev, rev, rev] },
  };
  return { s, ctx: makeContext(s) };
}

function run(s: GameState, ctx: TickContext, weeks: number): GameState {
  let x = s;
  for (let k = 0; k < weeks && x.status === 'running'; k++) x = step(x, x.events.pending ? [{ type: 'resolveEvent', choiceIndex: 0 }] : [], ctx);
  return x;
}

describe('L3 investor relations', () => {
  it('is rejected while private and for a budget over the cap', () => {
    const g = createGame({ seed: 3, difficulty: 'hard' });
    expect(applyAction(g, { type: 'setInvestorRelations', weekly: 1000 }, makeContext(g)).error).toMatch(/public/);
    const { s, ctx } = publicCo();
    const cap = BALANCE.finance.investorRelations.maxRevenueFrac * s.finance.revenueEma;
    expect(applyAction(s, { type: 'setInvestorRelations', weekly: cap * 1.5 }, ctx).error).not.toBeNull();
    expect(applyAction(s, { type: 'setInvestorRelations', weekly: -1 }, ctx).error).not.toBeNull();
    expect(applyAction(s, { type: 'setInvestorRelations', weekly: cap }, ctx).error).toBeNull();
  });

  it('the level rises toward 1 − exp(−spend share / refFrac) with diminishing returns, and decays when stopped', () => {
    const IR = BALANCE.finance.investorRelations;
    const ema = 1e8;
    let ir = { ...NO_IR, weekly: IR.refFrac * ema };
    for (let k = 0; k < 104; k++) ir = irWeek(ir, 1e12, ema, true, IR);
    expect(ir.level).toBeGreaterThan(0.55);
    expect(ir.level).toBeLessThanOrEqual(1 - Math.exp(-1) + 1e-12);
    expect(ir.spentLastWeek).toBe(IR.refFrac * ema);
    // Twice the spend settles below twice the level; the lift never passes maxLift.
    expect(irTarget(2 * IR.refFrac * ema, ema, IR)).toBeLessThan(2 * irTarget(IR.refFrac * ema, ema, IR));
    expect(irAdjOf(irTarget(1e30, ema, IR), IR)).toBeCloseTo(1 + IR.maxLift, 12);
    // Private: nothing is spent and the level decays.
    expect(irWeek(ir, 1e12, ema, false, IR).spentLastWeek).toBe(0);
    const high = ir.level;
    ir = { ...ir, weekly: 0 };
    for (let k = 0; k < 52; k++) ir = irWeek(ir, 1e12, ema, true, IR);
    expect(ir.level).toBeLessThan(0.3 * high);
    // Never more than the cash on hand.
    expect(irWeek({ ...NO_IR, weekly: 5e6 }, 2e6, ema, true, IR).spentLastWeek).toBe(2e6);
  });

  it('in play it spends real cash outside net income and lifts the multiple (rivals unchanged)', () => {
    const IR = BALANCE.finance.investorRelations;
    const { s, ctx } = publicCo();
    const budget = IR.refFrac * s.finance.revenueEma;
    const on = applyAction(s, { type: 'setInvestorRelations', weekly: budget }, ctx).state;
    const a = run(on, ctx, 52);
    const b = run(s, ctx, 52);
    expect(a.finance.ir.level).toBeGreaterThan(0.3);
    expect(a.finance.valuationParts.irAdj).toBeCloseTo(1 + IR.maxLift * a.finance.ir.level, 9);
    expect(a.finance.valuationParts.irAdj).toBeLessThanOrEqual(1 + IR.maxLift);
    expect(b.finance.valuationParts.irAdj).toBe(1);
    expect(a.finance.valuationParts.multiple / b.finance.valuationParts.multiple).toBeCloseTo(a.finance.valuationParts.irAdj, 6);
    expect(b.company.cash - a.company.cash).toBeCloseTo(52 * budget, -3);
    // Outside net income: the quarter ledgers match.
    expect(a.finance.quarters.map((q) => q.netIncome)).toEqual(b.finance.quarters.map((q) => q.netIncome));
    expect(a.rivals.map((r) => r.valuation)).toEqual(b.rivals.map((r) => r.valuation));
  });

  it('a buyback lowers market cap by at most the cash spent (not a bug: pinned)', () => {
    const { s: s0, ctx } = publicCo();
    const s = run(s0, ctx, 2);
    const pub = s.finance.public;
    expect(pub).not.toBeNull();
    const a = 0.02 * (pub?.marketCap ?? 0);
    const r = applyAction(s, { type: 'buyback', amount: a }, ctx);
    expect(r.error).toBeNull();
    const before = s.finance.valuation;
    expect(before - r.state.finance.valuation).toBeLessThanOrEqual(a * (1 + 1e-9));
    // And a week later, against the same week without the buyback (same RNG draws).
    const withB = step(r.state, [], ctx);
    const without = step(s, [], ctx);
    expect(without.finance.valuation - withB.finance.valuation).toBeLessThanOrEqual(a * (1 + 1e-9));
  });
});

