import { describe, expect, it } from 'vitest';
import { activeEffects, createGame, fillTokens, pendingEventPreviews } from './index';
import type { EventEffect } from './index';
import type { GameState } from './index';
import { makeProduct } from './test-utils';

function withViral(model: 'oneTime' | 'subscription'): GameState {
  const g = createGame({ seed: 4, difficulty: 'normal' });
  const p = makeProduct({ id: 'p1', name: 'Kit Computer', stage: 'growth', awareness: 0.2, users: 1000, businessModel: model });
  return {
    ...g,
    products: [p],
    events: {
      ...g.events,
      pending: {
        id: 'ev-1',
        eventId: 'viral_hit',
        params: { rivalId: null, employeeId: null, productId: 'p1', amount: null },
        queuedTick: 0,
        expiresTick: null,
        firedTick: 0,
        autoResolveTick: 4,
        major: false,
      },
    },
  };
}

describe('event previews (F4)', () => {
  it('shows computed awareness before -> after and turns the users part of a unit-sale product into cash', () => {
    const lines = pendingEventPreviews(withViral('oneTime'));
    const scale = lines[1] ?? [];
    expect(scale).toContain('Awareness 20% -> 26% (×1.3 of current)');
    expect(scale.some((l) => l.includes('sells units, so the change is cash'))).toBe(true);
    expect(lines[0]?.some((l) => l.includes('outage') || l.includes('Outage'))).toBe(true);
  });

  it('shows small awareness with a decimal so a x1.3 change is visible', () => {
    const g = withViral('oneTime');
    const small: GameState = { ...g, products: g.products.map((p) => ({ ...p, awareness: 0.01 })) };
    const scale = pendingEventPreviews(small)[1] ?? [];
    expect(scale).toContain('Awareness 1.0% -> 1.3% (×1.3 of current)');
  });

  it('computes users for subscription products', () => {
    const scale = pendingEventPreviews(withViral('subscription'))[1] ?? [];
    expect(scale).toContain('Users 1k -> 1.2k (×1.2 of current)');
  });

  it('lists active timed effects with weeks left', () => {
    const g = createGame({ seed: 4, difficulty: 'normal' });
    const s: GameState = {
      ...g,
      tick: 10,
      events: { ...g.events, activeMods: [{ eventId: 'viral_hit', key: 'outageChance', op: 'mul', value: 1.5, untilTick: 18 }] },
    };
    const a = activeEffects(s);
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ label: 'Outage chance', valueText: 'x1.5', weeksLeft: 8, title: 'It Went Viral' });
  });
});

describe('relative awareness reads as a multiplier with the real move (playtest #16)', () => {
  it('shows x1.2 and before -> after for one product, x1.2 alone otherwise', () => {
    const g = withViral('subscription');
    const eff: EventEffect[] = [{ kind: 'product', who: 'subject', quality: 0, usersFrac: 0, awarenessFrac: 0.2, freshness: 0 }];
    const p = { rivalId: null, employeeId: null, productId: 'p1', amount: null };
    const small: GameState = { ...g, products: g.products.map((x) => ({ ...x, awareness: 0.05 })) };
    expect(fillTokens('awareness {awareness:0.2}', eff, small, p)).toBe('awareness ×1.2 (5.0% → 6.0%)');
    expect(fillTokens('awareness {awareness:0.2}', eff, small, { ...p, productId: null })).toBe('awareness ×1.2');
  });
});
