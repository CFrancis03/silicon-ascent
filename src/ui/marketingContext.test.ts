import { describe, expect, it } from 'vitest';
import type { MarketingPreview } from '../sim';
import { marketingContext } from './screens/products/ProductDetail';

const base: MarketingPreview = { budget: 0, awarenessNow: 0.21, awarenessSteady: 0.09, weeksToSettle: 100, poolWeekly: 1, revenueNow: 52.5e6, revenueSteady: 5e6, spendTerm: 0, brandTerm: 0, womTerm: 0 };
const fmt = (n: number) => `$${String(n)}`;

describe('marketing estimate context (M39 #16)', () => {
  it('says a big product falls toward the steady figure and names what it earns now', () => {
    const t = marketingContext(base, false, fmt);
    expect(t).toContain('earns $52500000/wk');
    expect(t).toContain('falls toward');
  });
  it('says a draft estimate is after launch buzz', () => {
    expect(marketingContext({ ...base, revenueNow: 0 }, true, fmt)).toContain('launch buzz');
  });
  it('is silent when the two agree', () => {
    expect(marketingContext({ ...base, revenueSteady: 50e6 }, false, fmt)).toBe('');
  });
});
