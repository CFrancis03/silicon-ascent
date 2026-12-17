// Bot money model (docs/specs/bots.md §2.2): runway counts debt service as the finance step charges it (M28 chunk D).
import { describe, expect, it } from 'vitest';
import { createGame } from '../../../src/sim';
import type { GameState } from '../../../src/sim';
import { debtServiceOf, moneyOf, runwayTier } from './common';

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
});
