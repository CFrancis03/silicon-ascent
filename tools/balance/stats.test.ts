import { describe, expect, it } from 'vitest';
import { mean, median, pct, quantile, wilson } from './stats';

describe('stats', () => {
  it('wilson matches reference values', () => {
    const a = wilson(50, 100);
    expect(a.lo).toBeCloseTo(0.4038, 3);
    expect(a.hi).toBeCloseTo(0.5962, 3);
    const zero = wilson(0, 20);
    expect(zero.lo).toBe(0);
    expect(zero.hi).toBeCloseTo(0.1611, 3);
    const all = wilson(20, 20);
    expect(all.lo).toBeCloseTo(0.8389, 3);
    expect(all.hi).toBe(1);
    expect(wilson(0, 0)).toEqual({ lo: 0, hi: 1 });
  });

  it('quantiles interpolate and leave the input alone', () => {
    const xs = [5, 1, 3, 2, 4];
    expect(median(xs)).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(quantile(xs, 0)).toBe(1);
    expect(quantile(xs, 1)).toBe(5);
    expect(quantile(xs, 0.95)).toBeCloseTo(4.8);
    expect(xs).toEqual([5, 1, 3, 2, 4]);
    expect(median([])).toBeNull();
    expect(mean([])).toBeNull();
    expect(mean([1, 2, 3])).toBe(2);
  });

  it('formats percentages', () => {
    expect(pct(0.4567)).toBe('45.7%');
    expect(pct(0.25, 0)).toBe('25%');
  });
});
