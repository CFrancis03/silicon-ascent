import { describe, expect, it } from 'vitest';
import { revenueTrend, stageView } from './stageText';

const flat = (n: number, v: number): number[] => Array.from({ length: n }, () => v);

describe('stageView (M19, L20)', () => {
  it('keeps the sim stage when revenue is not growing and the product is not leading', () => {
    const v = stageView('decline', flat(30, 100), 0.1, 100);
    expect(v).toMatchObject({ label: 'decline', ageing: false, retireHint: null });
  });

  it('calls a decline product that is growing "ageing" and explains the trend', () => {
    const rev = [...flat(20, 100), ...flat(10, 150)];
    const v = stageView('decline', rev, 0.1, 150);
    expect(v.label).toBe('ageing');
    expect(v.trend).toBeCloseTo(0.5, 9);
  });

  it('a 91% share hit in decline reads ageing', () => {
    expect(stageView('decline', flat(30, 214e6), 0.91, 214e6).label).toBe('ageing');
  });

  it('suggests retiring a live product that has earned $0 for weeks, but not a new one', () => {
    const v = stageView('decline', [...flat(20, 50), ...flat(10, 0)], 0, 0);
    expect(v.deadWeeks).toBe(10);
    expect(v.retireHint).toMatch(/retire/i);
    expect(stageView('launch', flat(3, 0), 0, 0).retireHint).toBeNull();
    expect(stageView('development', flat(30, 0), 0, 0).retireHint).toBeNull();
  });

  it('needs history for a trend', () => {
    expect(revenueTrend(flat(5, 1))).toBeNull();
    expect(revenueTrend(undefined)).toBeNull();
  });
});
