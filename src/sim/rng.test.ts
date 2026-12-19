import { describe, expect, it } from 'vitest';
import { createRng, seedRngState } from './rng';
import type { RngState } from './rng';

const SAMPLES = 20_000;

function draws(state: RngState, n: number): number[] {
  const rng = createRng(state);
  return Array.from({ length: n }, () => rng.next());
}

function isUint32(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
}

describe('seedRngState', () => {
  it('produces four uint32 words for a range of seeds', () => {
    for (const seed of [0, 1, -1, 42, 2 ** 31, 2 ** 32 + 5, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER]) {
      const s = seedRngState(seed);
      expect(s).toHaveLength(4);
      expect(s.every(isUint32)).toBe(true);
    }
  });

  it('is a pure function of the seed', () => {
    expect(seedRngState(123)).toEqual(seedRngState(123));
  });

  it('gives unrelated states for adjacent seeds (including seeds above 2^32)', () => {
    expect(seedRngState(1)).not.toEqual(seedRngState(2));
    expect(seedRngState(7)).not.toEqual(seedRngState(7 + 2 ** 32));
    expect(draws(seedRngState(1), 5)).not.toEqual(draws(seedRngState(2), 5));
  });

  it('rejects non-integer seeds', () => {
    expect(() => seedRngState(1.5)).toThrow();
    expect(() => seedRngState(Number.NaN)).toThrow();
    expect(() => seedRngState(Number.POSITIVE_INFINITY)).toThrow();
    expect(() => seedRngState(2 ** 60)).toThrow();
  });
});

describe('createRng', () => {
  it('is reproducible for the same state', () => {
    expect(draws(seedRngState(99), 1000)).toEqual(draws(seedRngState(99), 1000));
  });

  it('round-trips its state mid-stream', () => {
    const a = createRng(seedRngState(5));
    for (let i = 0; i < 37; i++) a.next();
    const saved = a.getState();
    expect(saved.every(isUint32)).toBe(true);
    const b = createRng(JSON.parse(JSON.stringify(saved)) as RngState);
    for (let i = 0; i < 100; i++) expect(b.next()).toBe(a.next());
  });

  it('getState returns a copy and does not alias the input state', () => {
    const input = seedRngState(5);
    const inputCopy = [...input];
    const rng = createRng(input);
    rng.next();
    expect(input).toEqual(inputCopy);
    const snapshot = rng.getState();
    snapshot[0] = 0;
    expect(rng.getState()).not.toEqual(snapshot);
  });

  it('rejects malformed states', () => {
    expect(() => createRng([1, 2, 3] as unknown as RngState)).toThrow();
    expect(() => createRng([1, 2, 3, -1])).toThrow();
    expect(() => createRng([1, 2, 3, 0.5])).toThrow();
  });
});

describe('next', () => {
  const xs = draws(seedRngState(2024), SAMPLES);

  it('stays in [0, 1)', () => {
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
  });

  it('is roughly uniform', () => {
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean).toBeGreaterThan(0.49);
    expect(mean).toBeLessThan(0.51);
    const buckets = new Array<number>(10).fill(0);
    for (const x of xs) {
      const i = Math.floor(x * 10);
      buckets[i] = (buckets[i] ?? 0) + 1;
    }
    for (const count of buckets) {
      expect(count).toBeGreaterThan(SAMPLES / 10 * 0.9);
      expect(count).toBeLessThan(SAMPLES / 10 * 1.1);
    }
  });
});

describe('int', () => {
  it('covers an inclusive range with integers only', () => {
    const rng = createRng(seedRngState(3));
    const seen = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      const v = rng.int(1, 6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('handles single-value and negative ranges', () => {
    const rng = createRng(seedRngState(3));
    expect(rng.int(4, 4)).toBe(4);
    for (let i = 0; i < 100; i++) {
      const v = rng.int(-3, -1);
      expect(v).toBeGreaterThanOrEqual(-3);
      expect(v).toBeLessThanOrEqual(-1);
    }
  });

  it('rejects bad bounds', () => {
    const rng = createRng(seedRngState(3));
    expect(() => rng.int(5, 1)).toThrow();
    expect(() => rng.int(0.5, 3)).toThrow();
  });
});

describe('chance', () => {
  it('respects the extremes', () => {
    const rng = createRng(seedRngState(8));
    for (let i = 0; i < 1000; i++) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
      expect(rng.chance(-0.5)).toBe(false);
      expect(rng.chance(1.5)).toBe(true);
    }
  });

  it('hits approximately p of the time', () => {
    const rng = createRng(seedRngState(8));
    let hits = 0;
    for (let i = 0; i < SAMPLES; i++) if (rng.chance(0.3)) hits++;
    expect(hits / SAMPLES).toBeGreaterThan(0.28);
    expect(hits / SAMPLES).toBeLessThan(0.32);
  });

  it('always consumes exactly one draw, so call sites stay in sync', () => {
    const a = createRng(seedRngState(8));
    const b = createRng(seedRngState(8));
    a.chance(0);
    a.chance(1);
    b.next();
    b.next();
    expect(a.getState()).toEqual(b.getState());
  });
});

describe('pick', () => {
  it('returns every element eventually and throws on empty', () => {
    const rng = createRng(seedRngState(11));
    const items = ['a', 'b', 'c'] as const;
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(rng.pick(items));
    expect([...seen].sort()).toEqual(['a', 'b', 'c']);
    expect(() => rng.pick([])).toThrow();
  });
});

describe('weighted', () => {
  it('follows the weights and never picks zero-weight items', () => {
    const rng = createRng(seedRngState(12));
    const items = [
      { id: 'never', w: 0 },
      { id: 'low', w: 1 },
      { id: 'high', w: 3 },
    ];
    const counts: Record<string, number> = { never: 0, low: 0, high: 0 };
    for (let i = 0; i < SAMPLES; i++) {
      const it = rng.weighted(items, (x) => x.w);
      counts[it.id] = (counts[it.id] ?? 0) + 1;
    }
    expect(counts.never).toBe(0);
    const highShare = (counts.high ?? 0) / SAMPLES;
    expect(highShare).toBeGreaterThan(0.73);
    expect(highShare).toBeLessThan(0.77);
  });

  it('passes the index to the weight function', () => {
    const rng = createRng(seedRngState(12));
    for (let i = 0; i < 50; i++) expect(rng.weighted(['x', 'y', 'z'], (_x, idx) => (idx === 1 ? 1 : 0))).toBe('y');
  });

  it('throws when nothing can be picked or weights are invalid', () => {
    const rng = createRng(seedRngState(12));
    expect(() => rng.weighted([], () => 1)).toThrow();
    expect(() => rng.weighted([1, 2], () => 0)).toThrow();
    expect(() => rng.weighted([1, 2], () => -1)).toThrow();
    expect(() => rng.weighted([1, 2], () => Number.NaN)).toThrow();
  });
});

describe('normal', () => {
  it('has the requested mean and standard deviation', () => {
    const rng = createRng(seedRngState(13));
    const xs = Array.from({ length: SAMPLES }, () => rng.normal(10, 2));
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length;
    expect(mean).toBeGreaterThan(9.95);
    expect(mean).toBeLessThan(10.05);
    expect(Math.sqrt(variance)).toBeGreaterThan(1.94);
    expect(Math.sqrt(variance)).toBeLessThan(2.06);
    expect(xs.every(Number.isFinite)).toBe(true);
  });

  it('returns the mean exactly when sd is 0', () => {
    const rng = createRng(seedRngState(13));
    expect(rng.normal(5, 0)).toBe(5);
  });
});

describe('shuffle', () => {
  it('returns a permutation without mutating the input', () => {
    const rng = createRng(seedRngState(14));
    const input = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
    const out = rng.shuffle(input);
    expect(out).not.toBe(input);
    expect([...out].sort((a, b) => a - b)).toEqual([...input]);
  });
});

describe('rng known answers', () => {
  // Pinned from the closure-based generator before it became a class (perf work): same draws, bit for bit.
  it('reproduces the pinned sequence and end states', () => {
    const r = createRng(seedRngState(20261219));
    const out: unknown[] = [];
    for (let i = 0; i < 4; i++) out.push(r.next());
    out.push(r.int(-5, 1000), r.chance(0.3), r.normal(10, 2), r.shuffle([1, 2, 3, 4, 5, 6]), r.weighted(['a', 'b', 'c'], (_x, i) => i + 1), r.pick(['x', 'y', 'z']));
    const r2 = createRng([0xffffffff, 0x80000000, 0x7fffffff, 0xfffffffe]);
    for (let i = 0; i < 3; i++) out.push(r2.next());
    expect(out).toEqual([
      0.01429940015077591, 0.35646677226759493, 0.5541697589214891, 0.7770954957231879, 829, false, 13.209874468623925, [6, 3, 4, 1, 2, 5], 'a', 'x',
      0.4999999995343387, 0.0009765604045242071, 0.9968261676840484,
    ]);
    expect(r.getState()).toEqual([1858060344, 3711323292, 4246176607, 1048530190]);
    expect(r2.getState()).toEqual([2135967770, 4285525414, 3188719085, 1]);
  });
});
