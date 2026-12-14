import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { createGame, makeContext, markParts, step, valuationOf } from '../sim';
import type { FinanceState } from '../sim';
import { valuationBreakdown, valuationRows } from './valuationBreakdown';

const money = (t: string): number => Number(t.replace(/[$,]/g, ''));
const REV_EMA = 2e9;
const ANNUAL = REV_EMA * BALANCE.time.weeksPerYear;

/** A public company marked by the sim's own helper (M27 §2): operating x sentiment + cash value + stakes - debt. */
function publicFinance(sentiment: number, cash: number, debt: number): FinanceState {
  const g = createGame({ seed: 3, difficulty: 'normal' });
  const raw = valuationOf(
    { revenueEma: REV_EMA, revQ: [1e9, 1.2e9, 1.5e9, 1.8e9], quarterFrac: 0.3, investorRep: 70, netMargin: 0.2, cash, debt, techs: 80, liveProducts: 12 },
    5,
    1.1,
    BALANCE,
  );
  const parts = markParts(raw, sentiment, true, BALANCE);
  const base = g.finance;
  const pub = { ...(base.public ?? {}), sentiment, marketCap: parts.value } as unknown as NonNullable<FinanceState['public']>;
  return { ...base, valuationParts: parts, valuation: parts.value, public: pub };
}

describe('market cap breakdown reconciles (L3, M27 §2)', () => {
  const cases: [string, number, number, number][] = [
    ['cash under a year of revenue, sentiment 0.55', 0.55, 0.4 * ANNUAL, 1e9],
    ['cash under a year of revenue, sentiment 1', 1, 0.9 * ANNUAL, 0],
    ['three years of cash (excess at 0.75), sentiment 1.86', 1.86, 3 * ANNUAL, 1e9],
    ['three years of cash (excess at 0.75), sentiment 2.4', 2.4, 3 * ANNUAL, 5e10],
  ];
  for (const [name, s, cash, debt] of cases) {
    it(name, () => {
      const f = publicFinance(s, cash, debt);
      const v = valuationBreakdown(f);
      expect(v).not.toBeNull();
      if (!v) return;
      const p = f.valuationParts;
      const line = (re: RegExp) => v.lines.find((l) => re.test(l.label));
      // The rows that add up reach the total, which is the value the sim wrote.
      const adding = v.lines.filter((l) => l.adds);
      expect(adding.every((l) => l.kind === 'money')).toBe(true);
      expect(adding.reduce((a, l) => a + l.value, 0)).toBeCloseTo(f.valuation, 0);
      expect(v.total).toBe(f.valuation);
      // operating value = revenue x multiple (the floor does not bind here) ...
      const rev = line(/^Annual revenue/)?.value ?? 0;
      const mult = line(/^Revenue multiple/)?.value ?? 0;
      const op = line(/^Operating value \(revenue x multiple\)/);
      expect(op?.adds).toBe(false);
      expect(rev * mult).toBeCloseTo(op?.value ?? 0, -1);
      // ... x sentiment, which multiplies the operating value only ...
      const sent = line(/^Market sentiment/);
      expect(sent?.kind).toBe('factor');
      expect(sent?.value).toBe(s);
      expect(line(/^Operating value x sentiment/)?.value).toBeCloseTo((op?.value ?? 0) * s, -1);
      // ... + cash up to one year of revenue, + excess cash x 0.75, - debt.
      const yearOfRevenue = BALANCE.finance.excessCashYears * p.annualRevenue;
      expect(line(/^\+ Cash up to/)?.value).toBeCloseTo(Math.min(cash, yearOfRevenue), 0);
      const excess = line(/^\+ Excess cash/);
      if (cash > yearOfRevenue) {
        expect(excess?.value).toBeCloseTo(BALANCE.finance.excessCashWeight * (cash - yearOfRevenue), 0);
        expect(excess?.label).toMatch(/idle cash above 1 year of revenue counts 75%/);
      } else {
        expect(excess).toBeUndefined();
      }
      expect(line(/^- Debt/)?.value).toBe(-debt);
      // The Victory bar: operating x sentiment needed at today's cash, plus that cash, is the threshold.
      const T = BALANCE.victory.marketCap.threshold;
      const need = v.need(T);
      expect(need.operatingTimesSentiment + v.nonOperating).toBeCloseTo(T, 0);
      expect(need.operating * s).toBeCloseTo(need.operatingTimesSentiment, 0);
      expect(v.nonOperatingNow).toBeCloseTo(v.nonOperating, 0);
      expect(v.operating * s + v.nonOperatingNow).toBeCloseTo(f.valuation, 0);
      // Text rows carry the same numbers.
      const rows = valuationRows(f);
      expect(money(rows?.total[1] ?? '')).toBeCloseTo(Math.round(f.valuation), -1);
      expect(rows?.rows.length).toBe(v.lines.length);
      expect(v.sentimentNote).toMatch(/operating value only/);
    });
  }

  it('a private company has no sentiment row, counts all cash 1x and value = fundamental, as the sim writes it', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const ctx = makeContext(g);
    let s = g;
    for (let i = 0; i < 8; i++) s = step(s, [], ctx);
    expect(s.finance.public).toBeNull();
    const v = valuationBreakdown(s.finance);
    expect(v?.lines.some((l) => /sentiment/i.test(l.label))).toBe(false);
    expect(v?.lines.some((l) => /Excess cash/.test(l.label))).toBe(false);
    expect(v?.lines.find((l) => /^\+ Cash$/.test(l.label))?.value).toBe(s.finance.valuationParts.cash);
    const sum = (v?.lines ?? []).filter((l) => l.adds).reduce((a, l) => a + l.value, 0);
    expect(sum).toBeCloseTo(s.finance.valuation, 3);
    expect(v?.total).toBe(s.finance.valuation);
    expect(v?.sentimentNote).toBeNull();
  });
});
