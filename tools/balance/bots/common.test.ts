// Bot money model (docs/specs/bots.md §2.2): runway counts debt service as the finance step charges it (M28 chunk D).
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../src/data/balance';
import { createGame } from '../../../src/sim';
import type { GameState } from '../../../src/sim';
import { debtServiceOf, moneyOf, runwayTier, wageRampExtra } from './common';

function withLoan(called: boolean): GameState {
  const g = createGame({ seed: 2, difficulty: 'hard' });
  const loan = { id: 'l1', principal: 300_000, original: 520_000, rateAnnual: 0.1, termWeeks: 52, takenTick: 0, calledDueTick: called ? 0 : null };
  return {
    ...g,
    company: { ...g.company, cash: 400_000, revenueLastWeek: 20_000, cogsLastWeek: 1_000, marketingLastWeek: 1_000, burn: { ...g.company.burn, total: 18_000 } },
    finance: { ...g.finance, loans: [loan], interestLastWeek: 577 },
  };
}

describe('bots: money model', () => {
  it('nets out interest and each loan’s scheduled principal, so a break-even company with a bridge loan is not "grow"', () => {
    const s = withLoan(false);
    expect(debtServiceOf(s)).toBeCloseTo(577 + 520_000 / 52, 6);
    const m = moneyOf(s);
    expect(m.net).toBeCloseTo(20_000 - 1_000 - 1_000 - 18_000 - 577 - 10_000, 6);
    expect(m.burn).toBe(18_000);
    // 400k / 10.6k a week ≈ 38 weeks: hold at a 42-week minRunway; without debt service it was cash-flow positive.
    expect(runwayTier(s, 42)).toBe('hold');
  });

  it('a called loan falls due whole; no loans → no debt service', () => {
    expect(debtServiceOf(withLoan(true))).toBeCloseTo(577 + 300_000, 6);
    const g = createGame({ seed: 2, difficulty: 'hard' });
    expect(debtServiceOf(g)).toBe(0);
  });

  it('M31: plans on the pay level the era-change ramp ends at, and adds nothing outside a ramp', () => {
    const g = createGame({ seed: 2, difficulty: 'hard' });
    const ctx = { balance: BALANCE };
    const target = BALANCE.economy.wageIndex[1] as number;
    const burn = { ...g.company.burn, salaries: 10_000, rent: 1_000, other: 500, compute: 300, total: 11_800 };
    const mid: GameState = {
      ...g,
      world: { ...g.world, era: 2 },
      company: { ...g.company, cash: 300_000, revenueLastWeek: 12_000, cogsLastWeek: 0, marketingLastWeek: 0, wageIndex: 1.2, burn },
    };
    const extra = 11_500 * (target / 1.2 - 1);
    expect(wageRampExtra(mid, ctx)).toBeCloseTo(extra, 6);
    const m = moneyOf(mid, 0, ctx);
    expect(m.burn).toBeCloseTo(11_800 + extra, 6);
    expect(m.net).toBeCloseTo(12_000 - 11_800 - extra, 6);
    // Without the projection the company looks cash-flow positive ("grow"); with it, it is burning.
    expect(runwayTier(mid, 30)).toBe('grow');
    expect(m.net).toBeLessThan(0);
    const done: GameState = { ...mid, company: { ...mid.company, wageIndex: target } };
    expect(wageRampExtra(done, ctx)).toBe(0);
    expect(moneyOf(done, 0, ctx)).toEqual(moneyOf(done));
  });
});
