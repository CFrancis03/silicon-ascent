// M26 M10: the platform side of an OS product, and the host comparison for ports.
import { describe, expect, it } from 'vitest';
import { createGame, hostComparison, platformInfo } from './index';
import type { GameState } from './index';
import { liveProduct, makeRival, makeRivalProduct } from './test-utils';

function world(): GameState {
  const g = createGame({ seed: 4, difficulty: 'normal' });
  const common = { targetSegmentId: 'hobbyist', businessModel: 'oneTime' as const };
  const os1 = liveProduct({ ...common, id: 'os1', name: 'OS One', categoryId: 'os', installedBase: 60_000, users: 1_000, last: { ...liveProduct({ id: 'x' }).last, feeRevenue: 1234 } });
  const os2 = liveProduct({ ...common, id: 'os2', name: 'OS Two', categoryId: 'os', installedBase: 1_000 });
  const g1 = liveProduct({ ...common, id: 'g1', name: 'Game A', categoryId: 'game', platformId: 'os1', users: 500, last: { ...liveProduct({ id: 'x' }).last, revenue: 900 } });
  const g2 = liveProduct({ ...common, id: 'g2', name: 'Game B', categoryId: 'game', platformId: 'os1', users: 300 });
  const g3 = liveProduct({ ...common, id: 'g3', name: 'Game C', categoryId: 'game', platformId: 'os2', users: 100 });
  const rivalOs = makeRivalProduct({ id: 'r-os', ownerId: 'rv', categoryId: 'os', targetSegmentId: 'hobbyist', installedBase: 40_000 });
  const rivalGame = makeRivalProduct({ id: 'r-game', ownerId: 'rv', categoryId: 'game', targetSegmentId: 'hobbyist', platformId: 'os1', users: 700 });
  return { ...g, products: [os1, os2, g1, g2, g3], rivals: [makeRival('rv', [rivalOs, rivalGame])] };
}

describe('platformInfo', () => {
  it('shows installed base, hosted products (yours and rivals), fees and the share the company holds', () => {
    const info = platformInfo(world(), 'os1');
    expect(info).not.toBeNull();
    expect(info?.installedBase).toBe(60_000);
    expect(info?.users).toBe(1_000);
    expect(info?.hosted.map((h) => h.id).sort()).toEqual(['g1', 'g2', 'r-game']);
    expect(info).toMatchObject({ hostedYours: 2, hostedRivals: 1, feeRevenue: 1234 });
    expect(info?.hosted.find((h) => h.id === 'g1')?.revenue).toBe(900);
    expect(info?.hosted.find((h) => h.id === 'r-game')?.revenue).toBeNull();
    // (60k+1k + 1k) of (62k + 40k).
    expect(info?.categoryShare).toBeGreaterThan(0.55);
    expect(info?.categoryShare).toBeLessThan(0.65);
    expect(info?.ecosystem).toBeGreaterThan(0);
    expect(info?.rivals[0]?.id).toBe('r-os');
  });

  it('is null for products that are not platforms', () => {
    expect(platformInfo(world(), 'g1')).toBeNull();
    expect(platformInfo(world(), 'nope')).toBeNull();
  });
});

describe('hostComparison', () => {
  it('lists every host largest first with base, fee, share of hosts and how much of it is yours', () => {
    const rows = hostComparison(world(), 'g3');
    expect(rows.map((r) => r.id)).toEqual(['os1', 'r-os', 'os2']);
    const os1 = rows.find((r) => r.id === 'os1');
    expect(os1).toMatchObject({ isYours: true, feeRate: 0, hostedTotal: 3, hostedYours: 2, current: false });
    expect(os1?.yourShare).toBeCloseTo(2 / 3, 9);
    expect(rows.find((r) => r.id === 'os2')?.current).toBe(true);
    expect(rows.reduce((n, r) => n + r.baseShare, 0)).toBeCloseTo(1, 9);
    expect(rows.find((r) => r.id === 'r-os')?.isYours).toBe(false);
  });
});
