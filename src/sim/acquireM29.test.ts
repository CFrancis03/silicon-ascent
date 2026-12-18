// M29 L11 / E12: the acquisition confirm counts only the revenue that moves over, says when company value is stale after a deal,
// counts techs you lack; a rival that is out of business shows no revenue or valuation.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { acquirePreview, createGame, makeContext, rivalList } from './index';
import type { GameState } from './index';
import { makeProduct, makeRival, makeRivalProduct } from './test-utils';

function setup(): { g: GameState; rivalId: string } {
  const g0 = createGame({ seed: 8, difficulty: 'normal' });
  const ctx = makeContext(g0);
  const base = g0.rivals.find((r) => ctx.balance.rivals.arch[r.archetype].playerAcquirable);
  if (!base) throw new Error('no acquirable rival');
  const mk = (id: string, rev: number) => makeRivalProduct({ id, last: { ...makeRivalProduct({ id }).last, revenue: rev, feeRevenue: 0 } });
  const rival = makeRival(base.id, [mk('a', 1000), mk('b', 5000), mk('c', 3000)], { archetype: base.archetype, name: base.name, valuation: 1e8, cash: 1e6, revenueEma: 9000 });
  const full = Array.from({ length: BALANCE.products.maxProducts - 1 }, (_, i) => makeProduct({ id: `own${String(i)}`, stage: 'growth' }));
  const g: GameState = {
    ...g0,
    products: full,
    company: { ...g0.company, cash: 5e9 },
    research: { ...g0.research, unlocked: { ...g0.research.unlocked, features: [...g0.research.unlocked.features, 'acquisitions'] } },
    rivals: g0.rivals.map((r) => (r.id === base.id ? rival : r)),
  };
  return { g, rivalId: base.id };
}

describe('acquisition confirm figures (M29 L11)', () => {
  it('counts only the revenue of the best sellers that fit under the product cap', () => {
    const { g, rivalId } = setup();
    const p = acquirePreview(g, rivalId, { payment: 'cash', price: null }, makeContext(g));
    expect(p?.rivalRevenue).toBe(9000);
    expect(p?.productsMoving).toBe(1);
    expect(p?.productsDropped).toBe(2);
    expect(p?.movingRevenue).toBe(5000);
    expect(p?.droppedRevenue).toBe(4000);
  });

  it('with no room, no revenue moves and the value after the deal does not count it', () => {
    const { g, rivalId } = setup();
    const ctx = makeContext(g);
    const closed: GameState = { ...g, products: [...g.products, makeProduct({ id: 'last', stage: 'growth' })] };
    const open = acquirePreview(g, rivalId, { payment: 'cash', price: null }, ctx);
    const none = acquirePreview(closed, rivalId, { payment: 'cash', price: null }, ctx);
    expect(none?.productsMoving).toBe(0);
    expect(none?.movingRevenue).toBe(0);
    expect(none?.valueAfter).toBeLessThan(open?.valueAfter ?? 0);
  });

  it('counts the techs you lack, and flags company value as stale once a deal was made this week', () => {
    const { g, rivalId } = setup();
    const ctx = makeContext(g);
    const p = acquirePreview(g, rivalId, { payment: 'cash', price: null }, ctx);
    expect(p?.techsYouLack).toBe(p?.quote.nodes);
    expect(p?.valuesStale).toBe(false);
    const other = g.rivals.find((r) => r.id !== rivalId);
    expect(other).toBeDefined();
    const after: GameState = { ...g, rivals: g.rivals.map((r) => (r.id === other?.id ? { ...r, status: 'acquired', acquiredBy: 'player', endedTick: g.tick } : r)) };
    expect(acquirePreview(after, rivalId, { payment: 'cash', price: null }, ctx)?.valuesStale).toBe(true);
  });
});

describe('a bankrupt rival shows no revenue or value (M29 E12)', () => {
  it('the rival view zeroes revenue and valuation once it is dead or acquired', () => {
    const { g, rivalId } = setup();
    const dead: GameState = { ...g, rivals: g.rivals.map((r) => (r.id === rivalId ? { ...r, status: 'dead', endedTick: 100, revenueEma: 174_400, valuation: 44.9e6 } : r)) };
    const v = rivalList(dead).find((r) => r.id === rivalId);
    expect(v?.status).toBe('dead');
    expect(v?.revenue).toBe(0);
    expect(v?.valuation).toBe(0);
    const live = rivalList(g).find((r) => r.id === rivalId);
    expect(live?.revenue).toBeGreaterThan(0);
  });
});
