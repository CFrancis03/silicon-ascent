import { describe, expect, it } from 'vitest';
import { deriveSeed, digest } from './seeds';

describe('deriveSeed', () => {
  it('is a deterministic uint32', () => {
    const s = deriveSeed(1, 'random', 0, 'game');
    expect(s).toBe(deriveSeed(1, 'random', 0, 'game'));
    expect(Number.isInteger(s) && s >= 0 && s < 2 ** 32).toBe(true);
  });

  it('separates bots, runs, base seeds and streams', () => {
    const seeds = new Set<number>();
    for (const bot of ['random', 'naive', 'hardware', 'platform', 'saas', 'moonshot']) {
      for (let run = 0; run < 200; run++) {
        seeds.add(deriveSeed(1, bot, run, 'game'));
        seeds.add(deriveSeed(1, bot, run, 'bot'));
      }
    }
    expect(seeds.size).toBe(6 * 200 * 2);
    expect(deriveSeed(2, 'random', 0, 'game')).not.toBe(deriveSeed(1, 'random', 0, 'game'));
  });
});

describe('digest', () => {
  it('is stable and sensitive to every character', () => {
    expect(digest('abc')).toBe(digest('abc'));
    expect(digest('abc')).toMatch(/^[0-9a-f]{16}$/);
    expect(digest('abc')).not.toBe(digest('abd'));
    expect(digest('ab')).not.toBe(digest('ba'));
  });
});
