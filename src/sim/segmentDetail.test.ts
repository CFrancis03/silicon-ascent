// segmentDetail (docs/specs/market-ui.md §6, acceptance 9 and 10).
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { createGame, makeContext, segmentDetail } from './index';
import { buildMarketView, poolBreakdown } from './market';
import { MARKET_DATA, dimsRecord, liveProduct, makeRival, makeRivalProduct, marketGame, runMarket } from './test-utils';
import type { GameState } from './types';

const data = MARKET_DATA;
const ctx = (s: GameState) => makeContext(s, data, BALANCE);

function duel(player: Partial<Parameters<typeof liveProduct>[0]> = {}, rival: Partial<Parameters<typeof makeRivalProduct>[0]> = {}): GameState {
  const s = marketGame(data, [liveProduct({ id: 'kit', ...player })], [makeRival('r1', [makeRivalProduct({ id: 'r1-kit', ...rival })])]);
  return runMarket(s, 1, data);
}

describe('segmentDetail', () => {
  it('chooses the default pool: mine first, else buildable, else largest', () => {
    const s = duel();
    const d = segmentDetail(s, 'biz', null, ctx(s));
    // biz buys db (0.6), kit (0.2), svc (0.2); only kit has a product of mine.
    expect(d.pools.map((p) => p.categoryId)).toEqual(['db', 'kit', 'svc']);
    expect(d.poolId).toBe('kit');
    const none = marketGame(data, [], []);
    expect(segmentDetail(none, 'biz', null, ctx(none)).poolId).toBe('db');
    expect(segmentDetail(s, 'biz', 'svc', ctx(s)).poolId).toBe('svc');
    expect(segmentDetail(s, 'biz', 'nope', ctx(s)).poolId).toBe('kit');
  });

  it('splits ln(share_mine / share_rival) into terms (plus the capacity term)', () => {
    const s = duel({ quality: 70, price: 500, awareness: 0.5 }, { quality: 40, awareness: 0.2 });
    const d = segmentDetail(s, 'home', 'kit', ctx(s));
    if (!d.mine || !d.rival) throw new Error('expected both products');
    const view = buildMarketView(s, data, BALANCE);
    const seg = view.segmentById.get('home');
    if (!seg) throw new Error('no home segment');
    const pb = poolBreakdown(view, seg, 'kit', BALANCE);
    const share = (id: string) => pb.shares[pb.entries.findIndex((e) => e.id === id)] ?? 0;
    const total = d.gap.reduce((a, g) => a + g.value, 0);
    const capacity = d.gap.find((g) => g.term === 'capacity')?.value ?? NaN;
    expect(total - capacity).toBeCloseTo(Math.log(share('kit') / share('r1-kit')), 6);
    expect(d.mine.poolShare).toBeCloseTo(share('kit'), 12);
    for (let i = 1; i < d.gap.length; i++) expect(d.gap[i]?.value).toBeGreaterThanOrEqual(d.gap[i - 1]?.value ?? 0);
  });

  it('returns null mine / rival and no gap when a side is missing', () => {
    const onlyRival = runMarket(marketGame(data, [], [makeRival('r1', [makeRivalProduct({ id: 'r1-kit' })])]), 1, data);
    const a = segmentDetail(onlyRival, 'home', 'kit', ctx(onlyRival));
    expect(a.mine).toBeNull();
    expect(a.rival?.productId).toBe('r1-kit');
    expect(a.gap).toEqual([]);
    const onlyMine = runMarket(marketGame(data, [liveProduct({ id: 'kit' })], []), 1, data);
    const b = segmentDetail(onlyMine, 'home', 'kit', ctx(onlyMine));
    expect(b.mine?.productId).toBe('kit');
    expect(b.rival).toBeNull();
    expect(b.gap).toEqual([]);
  });

  it('names awareness when mine is barely known, and price when it is 3x the reference', () => {
    const lowAware = duel({ awareness: 0.01 }, { awareness: 0.3 });
    expect(segmentDetail(lowAware, 'home', 'kit', ctx(lowAware)).gap[0]?.term).toBe('awareness');
    const dear = duel({ price: 1800 }, {});
    const d = segmentDetail(dear, 'home', 'kit', ctx(dear));
    expect(d.gap[0]?.term).toBe('price');
    expect(d.mine?.effPrice).toBeCloseTo(3 * (d.mine?.refPrice ?? 0), 6);
  });

  it('names features when the rival has better features', () => {
    const s = duel({}, { dims: dimsRecord({ performance: 12, capability: 12 }) });
    expect(segmentDetail(s, 'home', 'kit', ctx(s)).gap[0]?.term).toBe('features');
  });

  it('explains how to get into a locked segment (government needs ds_accessibility)', () => {
    const s = createGame({ seed: 3, difficulty: 'normal' });
    const d = segmentDetail(s, 'government', null);
    expect(d.targetable).toBe(false);
    expect(d.unlock.map((u) => u.nodeId)).toEqual(['ds_accessibility']);
  });
});
