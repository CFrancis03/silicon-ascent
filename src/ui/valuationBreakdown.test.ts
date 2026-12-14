import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { createGame, makeContext, step, valuationOf } from '../sim';
import type { FinanceState } from '../sim';
import { valuationBreakdown, valuationRows } from './valuationBreakdown';

const money = (t: string): number => Number(t.replace(/[$,]/g, ''));

function publicFinance(sentiment: number): FinanceState {
  const g = createGame({ seed: 3, difficulty: 'normal' });
  const parts = valuationOf(
    { revenueEma: 2e9, revQ: [1e9, 1.2e9, 1.5e9, 1.8e9], quarterFrac: 0.3, investorRep: 70, netMargin: 0.2, cash: 3e10, debt: 1e9, techs: 80, liveProducts: 12 },
    5,
    1.1,
    BALANCE,
  );
  const base = g.finance;
  if (!base.public) {
    const pub = { sentiment, marketCap: parts.fundamental * sentiment } as unknown as NonNullable<FinanceState['public']>;
    return { ...base, valuationParts: parts, valuation: parts.fundamental * sentiment, public: pub };
  }
  return { ...base, valuationParts: parts, valuation: parts.fundamental * sentiment, public: { ...base.public, sentiment } };
}

describe('market cap breakdown reconciles (L3)', () => {
  for (const s of [0.55, 1, 1.86, 2.4]) {
    it(`(revenue value + net cash) x sentiment = total at sentiment ${String(s)}`, () => {
      const f = publicFinance(s);
      const v = valuationBreakdown(f);
      expect(v).not.toBeNull();
      if (!v) return;
      const money1 = v.lines.filter((l) => l.kind === 'money');
      const byLabel = (re: RegExp): number => money1.find((l) => re.test(l.label))?.value ?? 0;
      const revenueValue = byLabel(/^Revenue value|^Value from the floor/);
      const cash = byLabel(/^Net cash/);
      const extra = byLabel(/^Minimum value/);
      expect(revenueValue + cash + extra).toBeCloseTo(v.fundamental, 3);
      const factor = v.lines.find((l) => l.kind === 'factor' && /sentiment/.test(l.label))?.value ?? 1;
      expect(factor).toBe(s);
      expect(v.fundamental * factor).toBeCloseTo(f.valuation, 3);
      expect(v.total).toBeCloseTo(f.valuation, 3);
      // The shown revenue x multiple row agrees with the revenue value (the floor does not bind here).
      const rev = money1[0]?.value ?? 0;
      const mult = v.lines.find((l) => l.kind === 'factor' && /multiple/.test(l.label))?.value ?? 0;
      expect(rev * mult).toBeCloseTo(revenueValue, 0);
      // Text rows carry the same numbers.
      const rows = valuationRows(f);
      expect(money(rows?.total[1] ?? '')).toBeCloseTo(Math.round(f.valuation), -1);
      expect(v.sentimentNote).toMatch(/sentiment/i);
    });
  }

  it('a private company has no sentiment row and value = fundamental, as the sim writes it', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const ctx = makeContext(g);
    let s = g;
    for (let i = 0; i < 8; i++) s = step(s, [], ctx);
    expect(s.finance.public).toBeNull();
    const v = valuationBreakdown(s.finance);
    expect(v?.lines.some((l) => /sentiment/i.test(l.label))).toBe(false);
    expect(v?.total).toBeCloseTo(s.finance.valuation, 3);
    expect(v?.sentimentNote).toBeNull();
  });
});
