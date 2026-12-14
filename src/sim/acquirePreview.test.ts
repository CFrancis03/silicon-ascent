import { describe, expect, it } from 'vitest';
import { acquirePreview, acquisitionOptions, createGame, makeContext } from './index';
import type { GameState } from './index';

function game(): GameState {
  const g = createGame({ seed: 8, difficulty: 'normal' });
  return {
    ...g,
    company: { ...g.company, cash: 5e9 },
    research: { ...g.research, unlocked: { ...g.research.unlocked, features: [...g.research.unlocked.features, 'acquisitions'] } },
  };
}

describe('acquirePreview (M20)', () => {
  it('puts the price next to your valuation and cash and nets the rival cash off a cash deal', () => {
    const g = game();
    const ctx = makeContext(g);
    const rival = g.rivals.find((r) => ctx.balance.rivals.arch[r.archetype].acquirable);
    expect(rival).toBeDefined();
    const withCash: GameState = { ...g, rivals: g.rivals.map((r) => (r === rival ? { ...r, cash: 1e6, valuation: 1e8 } : r)) };
    const p = acquirePreview(withCash, rival?.id ?? '', { payment: 'cash', price: null }, ctx);
    expect(p).not.toBeNull();
    expect(p?.priceVsValuation).toBeCloseTo((p?.quote.price ?? 0) / g.finance.valuation, 9);
    expect(p?.priceVsCash).toBeCloseTo((p?.quote.price ?? 0) / 5e9, 9);
    expect(p?.netCashOut).toBeCloseTo((p?.quote.price ?? 0) - 1e6, 3);
    expect(p?.equityAfter).toBe(p?.equityBefore);
  });

  it('a rival that never sells is blocked by the rule first, whatever the cash', () => {
    const g = game();
    const ctx = makeContext(g);
    const never = g.rivals.find((r) => !ctx.balance.rivals.arch[r.archetype].acquirable);
    if (!never) return;
    const poor: GameState = { ...g, company: { ...g.company, cash: 1 } };
    const p = acquirePreview(poor, never.id, { payment: 'cash', price: null }, ctx);
    expect(p?.blockKind).toBe('neverSells');
    expect(p?.blockText).toMatch(/can't be bought, at any price/);
  });

  it('classifies a cash shortfall and every option has a preview', () => {
    const base = game();
    const g: GameState = { ...base, company: { ...base.company, cash: 1 }, rivals: base.rivals.map((r) => ({ ...r, valuation: 1e8 })) };
    const ctx = makeContext(g);
    const kinds = acquisitionOptions(g, ctx).map((q) => acquirePreview(g, q.rivalId, { payment: q.payment, price: null }, ctx)?.blockKind);
    expect(kinds.every((k) => k !== undefined)).toBe(true);
    expect(kinds).toContain('cash');
  });
});
