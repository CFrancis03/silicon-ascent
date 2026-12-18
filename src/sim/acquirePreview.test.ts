import { describe, expect, it } from 'vitest';
import { acquirePreview, acquisitionOptions, createGame, makeContext } from './index';
import { proFormaValue } from './mna';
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
    const rival = g.rivals.find((r) => ctx.balance.rivals.arch[r.archetype].playerAcquirable);
    expect(rival).toBeDefined();
    const withCash: GameState = { ...g, rivals: g.rivals.map((r) => (r === rival ? { ...r, cash: 1e6, valuation: 1e8 } : r)) };
    const p = acquirePreview(withCash, rival?.id ?? '', { payment: 'cash', price: null }, ctx);
    expect(p).not.toBeNull();
    expect(p?.priceVsValuation).toBeCloseTo((p?.quote.price ?? 0) / g.finance.valuation, 9);
    expect(p?.priceVsCash).toBeCloseTo((p?.quote.price ?? 0) / 5e9, 9);
    expect(p?.netCashOut).toBeCloseTo((p?.quote.price ?? 0) - 1e6, 3);
    expect(p?.equityAfter).toBe(p?.equityBefore);
  });

  it('shows the company value now and after the deal, pro forma (M27 §2)', () => {
    const g = game();
    const ctx = makeContext(g);
    const rival = g.rivals.find((r) => ctx.balance.rivals.arch[r.archetype].playerAcquirable);
    expect(rival).toBeDefined();
    if (!rival) return;
    const s: GameState = { ...g, rivals: g.rivals.map((r) => (r === rival ? { ...r, cash: 1e6, revenueEma: 2e5, valuation: 1e8 } : r)) };
    const r = s.rivals.find((x) => x.id === rival.id) ?? rival;
    const cash = acquirePreview(s, rival.id, { payment: 'cash', price: null }, ctx);
    expect(cash?.valueNow).toBe(s.finance.valuation);
    expect(cash?.valueAfter).toBe(proFormaValue(s, r, cash?.quote.price ?? 0, ctx.balance));
    // Private: no market cap fields; public: the same pro forma numbers as the market cap.
    expect(cash?.marketCapNow).toBeNull();
    const pubState: GameState = { ...s, finance: { ...s.finance, stage: 'public', public: { ...(s.finance.public ?? {}), sentiment: 1.3, marketCap: s.finance.valuation } as unknown as NonNullable<GameState['finance']['public']> } };
    const stock = acquirePreview(pubState, rival.id, { payment: 'stock', price: null }, ctx);
    expect(stock?.marketCapNow).toBe(stock?.valueNow);
    expect(stock?.marketCapAfter).toBe(proFormaValue(pubState, r, 0, ctx.balance));
  });

  it('a rival that never sells is blocked by the rule first, whatever the cash', () => {
    const g = game();
    const ctx = makeContext(g);
    const never = g.rivals.find((r) => !ctx.balance.rivals.arch[r.archetype].playerAcquirable);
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
