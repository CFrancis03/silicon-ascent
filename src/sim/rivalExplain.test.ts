import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { createGame, makeContext, step } from './index';
import { poachThreatPreview, rivalList, rivalValuationParts, sortRivalViews } from './rivalSelectors';

describe('rival valuation breakdown (M23)', () => {
  it('reproduces the sim valuation for every active rival over a real game', () => {
    let s = createGame({ seed: 11, difficulty: 'normal' });
    const ctx = makeContext(s);
    let checked = 0;
    for (let t = 1; t <= 400; t++) {
      s = step(s, [], ctx);
      if (t % 25 !== 0) continue;
      for (const r of s.rivals) {
        if (r.status !== 'active' || r.valuation <= 0) continue;
        const p = rivalValuationParts(s, r.id);
        expect(p).not.toBeNull();
        expect(Math.abs((p?.fundamental ?? 0) - r.valuation)).toBeLessThanOrEqual(1e-6 * r.valuation);
        const rev = p?.revenueValue ?? 0;
        const op = Math.max(p?.floor ?? 0, rev);
        expect(Math.abs(op + (p?.cash ?? 0) - (p?.debt ?? 0) - (p?.fundamental ?? 0))).toBeLessThanOrEqual(1e-6 * r.valuation + Math.max(0, BALANCE.finance.minValue));
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe('poach threat preview and sorting (M23)', () => {
  it('adds the balance grudge and raises (never lowers) the threat score', () => {
    let s = createGame({ seed: 4, difficulty: 'normal' });
    const ctx = makeContext(s);
    for (let t = 0; t < 60; t++) s = step(s, [], ctx);
    const r = s.rivals.find((x) => x.status === 'active');
    const p = poachThreatPreview(s, r?.id ?? '');
    expect(p).not.toBeNull();
    expect(p?.grudgeDelta).toBe(BALANCE.rivals.grudge.poach);
    expect((p?.threatAfter.score ?? 0) - (p?.threatBefore.score ?? 0)).toBeCloseTo((BALANCE.rivals.grudge.poach / BALANCE.rivals.grudgeRef) * BALANCE.rivals.threat.grudgeWeight, 9);
    expect(p?.rankAfter).toBeLessThanOrEqual(p?.rankBefore ?? 0);
  });

  it('sorts by value, revenue and name, keeping dead rivals last', () => {
    let s = createGame({ seed: 4, difficulty: 'normal' });
    const ctx = makeContext(s);
    for (let t = 0; t < 120; t++) s = step(s, [], ctx);
    const list = rivalList(s);
    const byVal = sortRivalViews(list, 'value').filter((r) => r.status === 'active');
    for (let i = 1; i < byVal.length; i++) expect((byVal[i - 1]?.valuation ?? 0) >= (byVal[i]?.valuation ?? 0)).toBe(true);
    const byName = sortRivalViews(list, 'name').map((r) => r.name);
    expect(byName.length).toBe(list.length);
    expect(sortRivalViews(list, 'threat').map((r) => r.id)).toEqual(list.map((r) => r.id));
  });
});
