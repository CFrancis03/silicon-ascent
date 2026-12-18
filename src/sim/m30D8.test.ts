// M30 part A D8 (docs/specs/design-m30-a.md §4): event choices that sell equity for cash pay at least half the stake's
// value at the company's valuation, on every difficulty, and their text shows the real amount.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { cashEffectAmount } from './events';
import { fillEventText } from './eventText';
import { fmtMoney } from './figures';
import { createGame, makeContext } from './index';
import type { EventEffect, GameState } from './types';

const MAX_SEV = Math.max(...Object.values(DIFFICULTY).map((d) => d.eventSeverityMult));

// --- D8 ----------------------------------------------------------------------------------------------------------

function* walk(effects: readonly EventEffect[]): Generator<EventEffect> {
  for (const e of effects) {
    yield e;
    if (e.kind === 'chance') yield* walk([...e.then, ...e.else]);
  }
}

describe('D8 equity-for-cash event choices', () => {
  it('pay at least stakeSaleMinFair of the stake value at the company valuation, on every difficulty', () => {
    const s0 = createGame({ seed: 5, difficulty: 'hard' });
    const V = 2e10;
    const s: GameState = { ...s0, world: { ...s0.world, era: 4 }, finance: { ...s0.finance, valuation: V } };
    const ctx = makeContext(s);
    let checked = 0;
    for (const ev of gameData.events) {
      for (const ch of ev.choices) {
        // Each branch (top level, then each roll branch) is one sale.
        const branches: (readonly EventEffect[])[] = [ch.effects];
        for (const e of walk(ch.effects)) if (e.kind === 'chance') branches.push(e.then, e.else);
        for (const fx of branches) {
          const sold = fx.filter((e): e is Extract<EventEffect, { kind: 'equity' }> => e.kind === 'equity' && e.delta < 0).reduce((a, e) => a - e.delta, 0);
          const cash = fx.filter((e): e is Extract<EventEffect, { kind: 'cash' }> => e.kind === 'cash' && e.value > 0).reduce((a, e) => a + cashEffectAmount(s, e, { rivalId: null, employeeId: null, productId: null, amount: null }, ctx), 0);
          if (sold <= 0 || cash <= 0) continue;
          checked += 1;
          expect(cash, `${ev.id}: ${ch.label}`).toBeGreaterThanOrEqual(BALANCE.events.stakeSaleMinFair * sold * MAX_SEV * V - 1e-3);
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(7);
  });

  it('the tooltip shows the real cash amount (a {value:N} token)', () => {
    const s0 = createGame({ seed: 5, difficulty: 'hard' });
    const s: GameState = { ...s0, finance: { ...s0.finance, valuation: 2e10 } };
    const ctx = makeContext(s);
    const ev = gameData.events.find((e) => e.id === 'dotcom_mania');
    const ch = ev?.choices.find((c) => c.effects.some((e) => e.kind === 'equity'));
    expect(ch).toBeDefined();
    if (!ch) return;
    const cashFx = ch.effects.find((e): e is Extract<EventEffect, { kind: 'cash' }> => e.kind === 'cash');
    expect(cashFx?.base).toBe('valuation');
    const amount = cashFx ? cashEffectAmount(s, cashFx, { rivalId: null, employeeId: null, productId: null, amount: null }, ctx) : 0;
    expect(fillEventText(ch.tooltip, ch, s, ctx)).toContain(`+${fmtMoney(amount)}`);
  });
});
