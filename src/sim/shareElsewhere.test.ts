// M26 L24: a live product whose target segment no longer buys its category showed "Share 0.0%" next to
// large revenue (search 81, target Creators, era 6). The summary now names its best segment instead.
import { describe, expect, it } from 'vitest';
import { createGame, productList } from './index';
import type { GameState } from './index';
import { makeProduct } from './test-utils';

function withProduct(targetSegmentId: string, shareBySegment: Record<string, number>): GameState {
  const s = createGame({ seed: 1, difficulty: 'normal' });
  const base = makeProduct({ id: 'p', name: 'search 81', categoryId: 'os', targetSegmentId, stage: 'growth' });
  const p = { ...base, last: { ...base.last, revenue: 1.7e8, shareBySegment } };
  return { ...s, world: { ...s.world, era: 1, eraProgress: 0 }, products: [p] };
}

describe('share when the target segment stops buying the category (M26 L24)', () => {
  it('shows the best segment share instead of 0% when the target segment does not buy the category', () => {
    // Students do not buy operating systems in era 1 (no drift at eraProgress 0).
    const s = withProduct('students', { home: 0.2, hobbyist: 0.32 });
    const [row] = productList(s);
    expect(row?.targetShare).toBe(0);
    expect(row?.shareElsewhere).toEqual({ targetName: 'Students', segmentId: 'hobbyist', segmentName: 'Hobbyists', share: 0.32 });
  });

  it('keeps the plain target share when the target segment still buys the category', () => {
    const s = withProduct('home', { home: 0, hobbyist: 0.32 });
    const [row] = productList(s);
    expect(row?.shareElsewhere).toBeNull();
    const t = withProduct('home', { home: 0.25 });
    expect(productList(t)[0]?.shareElsewhere).toBeNull();
  });
});
