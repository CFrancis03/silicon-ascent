// cashFlow (docs/specs/finance.md §7): the categories add up to the cash change the finance step books.
import { describe, expect, it } from 'vitest';
import { applyAction, cashFlow, createGame, createRng, makeContext, seedRngState, step } from './index';
import type { GameState } from './index';
import { financeSystem } from './systems/finance';
import { botById } from '../../tools/balance/bots/registry';

const sumCats = (s: GameState): number => cashFlow(s).outflows.reduce((a, c) => a + c.perWeek, 0);

/** What the finance step does to cash this week (nothing else runs). */
function bookedChange(s: GameState): number {
  return financeSystem(s, makeContext(s)).company.cash - s.company.cash;
}

describe('cashFlow', () => {
  it('pre-revenue: only costs, a runway, and categories that sum to the cash change', () => {
    let s = createGame({ seed: 5, difficulty: 'normal' });
    const ctx = makeContext(s);
    for (let i = 0; i < 6; i++) {
      s = step(s, [], ctx);
      const cf = cashFlow(s);
      expect(cf.revenue).toBe(0);
      expect(cf.net).toBeCloseTo(bookedChange(s), 6);
      expect(cf.outflow).toBeCloseTo(sumCats(s), 6);
      expect(cf.net).toBeLessThan(0);
      expect(cf.runwayWeeks).toBeCloseTo(s.company.cash / -cf.net, 6);
      expect(cf.researchVsRevenue).toBeNull();
    }
  });

  it('actual weekly cash change equals net on a quiet week', () => {
    let s = createGame({ seed: 5, difficulty: 'normal' });
    const ctx = makeContext(s);
    s = step(s, [], ctx);
    const next = step(s, [], ctx);
    expect(next.company.cash - s.company.cash).toBeCloseTo(cashFlow(next).net, 6);
  });

  it('sums to the booked change across a real bot game (revenue, salaries, loans, public)', () => {
    const seed = 7;
    let s = createGame({ seed, difficulty: 'normal' });
    const ctx = makeContext(s);
    const bot = botById('platform')!.create();
    const rng = createRng(seedRngState(seed * 7 + 1));
    
    let checked = 0;
    while (s.status === 'running' && s.tick < 900) {
      for (const a of bot.act(s, ctx, rng)) {
        const r = applyAction(s, a, ctx);
        if (r.error === null) s = r.state;
      }
      s = step(s, [], ctx);
      if (s.tick % 7 !== 0) continue;
      const cf = cashFlow(s);
      const quarterEnd = (s.tick + 1) % 13 === 0;
      if (!(quarterEnd && s.finance.public && s.finance.loans.length > 0)) {
        expect(cf.net).toBeCloseTo(bookedChange(s), 4);
        checked++;
      }
      expect(cf.outflow).toBeCloseTo(sumCats(s), 4);
      expect(cf.outflows.reduce((a, c) => a + c.share, 0)).toBeCloseTo(cf.outflow > 0 ? 1 : 0, 9);
      expect(cf.outflows.find((c) => c.id === 'research')!.perWeek).toBeLessThanOrEqual(cf.salaryByRole.researcher + cf.outflow);
      if (cf.net > 0) {

        expect(cf.runwayWeeks).toBeNull();
      }
    }
    expect(checked).toBeGreaterThan(20);
   }, 60_000); // plays a bot game: seconds of CPU, more under load

  it('debt: interest and repayments are categories and add up', () => {
    let s = createGame({ seed: 3, difficulty: 'normal' });
    const ctx = makeContext(s);
    s = { ...s, company: { ...s.company, cash: 5e6 } };
    const r = applyAction(s, { type: 'takeLoan', amount: 10_000, termWeeks: 52 }, ctx);
    if (r.error !== null) throw new Error(r.error);
    s = step(r.state, [], ctx);
    const cf = cashFlow(s);
    const get = (id: string): number => cf.outflows.find((c) => c.id === id)!.perWeek;
    expect(get('interest')).toBeGreaterThan(0);
    expect(get('principal')).toBeGreaterThan(0);
    expect(cf.net).toBeCloseTo(bookedChange(s), 6);
    expect(cf.hints.some((h) => h.kind === 'debt')).toBe(true);
  });

  it('profitable synthetic company has no runway; losing one gets runway and hints', () => {
    const s0 = createGame({ seed: 3, difficulty: 'normal' });
    const burn = { salaries: 1000, rent: 100, compute: 0, other: 0, contracts: 0, total: 1100 };
    const rich: GameState = { ...s0, company: { ...s0.company, burn, revenueLastWeek: 5000, cogsLastWeek: 500, staff: [], cash: 1000 } };
    const a = cashFlow(rich);
    expect(a.net).toBeCloseTo(5000 - 500 - 1100, 6);
    expect(a.runwayWeeks).toBeNull();
    expect(a.hints).toHaveLength(0);

    const poor: GameState = { ...rich, company: { ...rich.company, revenueLastWeek: 200, cogsLastWeek: 0, cash: 5000 } };
    const b = cashFlow(poor);
    expect(b.net).toBeCloseTo(200 - 1100, 6);
    expect(b.runwayWeeks).toBeCloseTo(5000 / 900, 6);
    expect(b.hints[0]?.kind).toBe('runway');
    expect(b.salaryByRole.researcher).toBe(0);

    const broke: GameState = { ...poor, company: { ...poor.company, cash: -300 } };
    const c = cashFlow(broke);
    expect(c.runwayWeeks).toBe(0);
    expect(c.hints.filter((h) => h.kind === 'runway')).toHaveLength(1);
    expect(c.hints[0]?.text).toMatch(/out of cash/);
    expect(c.hints[0]?.text).not.toMatch(/run out of cash in/);
  });

  it('smoothed pace uses recent revenue history', () => {
    const s0 = createGame({ seed: 3, difficulty: 'normal' });
    const s: GameState = {
      ...s0,
      company: { ...s0.company, burn: { salaries: 1000, rent: 0, compute: 0, other: 0, contracts: 0, total: 1000 }, revenueLastWeek: 0, cogsLastWeek: 0, marketingLastWeek: 0, cash: 10_000 },
      history: { ...s0.history, revenue: [400, 600] },
    };
    const cf = cashFlow(s);
    expect(cf.smoothedNet).toBeCloseTo(500 - 1000, 6);
    expect(cf.smoothedRunwayWeeks).toBeCloseTo(20, 6);
    expect(cf.runwayWeeks).toBeCloseTo(10, 6);
  });
});
