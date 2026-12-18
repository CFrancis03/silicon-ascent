// M30 part A D6 (docs/specs/design-m30-a.md §3): fast followers and blitzscalers can be bought, a cash deal needs the
// price net of the target's cash, and the preview shows the held-stake discount and the loan that would cover a deal.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { creditLimit } from './finance';
import { acquirePreview, acquisitionQuote, applyAction, createGame, makeContext } from './index';
import { makeRival } from './test-utils';
import type { GameState, RivalArchetype, TickContext } from './types';
import { debtOf } from './valuation';

// --- D6 ----------------------------------------------------------------------------------------------------------

function withRival(archetype: RivalArchetype, cash: number, rivalCash: number, stake = 0): { g: GameState; ctx: TickContext; id: string } {
  const g0 = createGame({ seed: 8, difficulty: 'hard' });
  const id = g0.rivals[0]?.id ?? 'r1';
  const rival = makeRival(id, [], { archetype, valuation: 1e9, cash: rivalCash, grudge: 0, revenueEma: 1e6 });
  const g: GameState = {
    ...g0,
    world: { ...g0.world, era: 3 },
    company: { ...g0.company, cash },
    research: { ...g0.research, unlocked: { ...g0.research.unlocked, features: [...g0.research.unlocked.features, 'acquisitions'] } },
    rivals: g0.rivals.map((r) => (r.id === id ? rival : r)),
    finance: { ...g0.finance, stakes: stake > 0 ? [{ rivalId: id, frac: stake, cost: 0, tick: 0 }] : [] },
  };
  return { g, ctx: makeContext(g), id };
}

describe('D6 buying weak and mid rivals', () => {
  it('fast followers and blitzscalers can be bought by the player; open collectives cannot; rival absorption unchanged', () => {
    const A = BALANCE.rivals.arch;
    expect(A.fastFollower.playerAcquirable).toBe(true);
    expect(A.blitzscaler.playerAcquirable).toBe(true);
    expect(A.openCollective.playerAcquirable).toBe(false);
    expect(A.fastFollower.acquirable).toBe(false);
    for (const arch of ['fastFollower', 'blitzscaler'] as const) {
      const { g, ctx, id } = withRival(arch, 5e9, 0);
      expect(acquisitionQuote(g, id, { payment: 'cash', price: null }, ctx)?.blocked).toBeNull();
    }
    const oc = withRival('openCollective', 5e9, 0);
    expect(acquisitionQuote(oc.g, oc.id, { payment: 'cash', price: null }, oc.ctx)?.blocked).toMatch(/can't be bought/);
  });

  it('a cash deal needs the price net of the target cash, and the deal goes through', () => {
    const premium = BALANCE.rivals.arch.fastFollower.acqPremium;
    const price = 1e9 * (1 + premium);
    const { g, ctx, id } = withRival('fastFollower', price - 3e8, 4e8);
    const q = acquisitionQuote(g, id, { payment: 'cash', price: null }, ctx);
    expect(q?.price).toBeCloseTo(price, 3);
    expect(q?.cashNeeded).toBeCloseTo(price - 4e8, 3);
    expect(q?.blocked).toBeNull();
    const r = applyAction(g, { type: 'acquireRival', rivalId: id, payment: 'cash' }, ctx);
    expect(r.error).toBeNull();
    expect(r.state.company.cash).toBeCloseTo(price - 3e8 - price + 4e8, 0);
    const short = withRival('fastFollower', price - 5e8, 4e8);
    expect(acquisitionQuote(short.g, short.id, { payment: 'cash', price: null }, short.ctx)?.blocked).toMatch(/Not enough cash/);
  });

  it('the preview shows the held-stake discount, the net cash and the loan that would cover it', () => {
    const { g, ctx, id } = withRival('hardwareTitan', 1e8, 1e8, 0.3);
    const p = acquirePreview(g, id, { payment: 'cash', price: null }, ctx);
    expect(p).not.toBeNull();
    const full = 1e9 * (1 + BALANCE.rivals.arch.hardwareTitan.acqPremium);
    expect(p?.fullPrice).toBeCloseTo(full, 3);
    expect(p?.stakeHeld).toBe(0.3);
    expect(p?.stakeDiscount).toBeCloseTo(0.3 * full, 3);
    expect(p?.quote.price).toBeCloseTo(0.7 * full, 3);
    expect(p?.cashNeeded).toBeCloseTo(0.7 * full - 1e8, 3);
    const room = Math.max(0, creditLimit(g, BALANCE) - debtOf(g.finance));
    expect(p?.creditRoom).toBeCloseTo(room, 3);
    const gap = 0.7 * full - 1e8 - 1e8;
    expect(p?.loanNeeded).toBe(gap <= room ? gap : null);
  });
});

