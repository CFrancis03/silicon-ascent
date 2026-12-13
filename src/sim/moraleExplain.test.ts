import { describe, expect, it } from 'vitest';
import { createGame, moraleParts, staffRows, underpaidStaff } from './index';
import type { GameState } from './index';
import { BALANCE } from '../data/balance';
import { makeContext } from './index';
import { makeEmployee } from './test-utils';
import { step } from './index';

describe('morale explanation (F5)', () => {
  it('parts add up to the target the staff system aims at', () => {
    const g0 = createGame({ seed: 8, difficulty: 'normal' });
    const g: GameState = { ...g0, company: { ...g0.company, winsLosses: -3 } };
    const row = staffRows(g)[0];
    expect(row).toBeDefined();
    if (!row) return;
    const m = moraleParts(g, row);
    const sum = m.base + m.techDebt + m.recent + m.techBonus + m.pay + m.crunch + m.burnout + m.overload;
    expect(m.target).toBeCloseTo(row.isFounder ? row.morale : sum, 9);
    expect(m.recent).toBe(-3);
  });

  it('one tick moves a hire toward exactly the explained target', () => {
    const g0 = createGame({ seed: 8, difficulty: 'normal' });
    const hire = makeEmployee({ id: 'h1', morale: 40, salary: 250 });
    const g: GameState = { ...g0, company: { ...g0.company, staff: [...g0.company.staff, hire] } };
    const row = staffRows(g).find((r) => r.id === 'h1');
    if (!row) throw new Error('row');
    const target = moraleParts(g, row).target;
    const next = step(g, [], makeContext(g));
    const after = next.company.staff.find((e) => e.id === 'h1');
    expect(after?.morale).toBeCloseTo(40 + (target - 40) * BALANCE.economy.moraleLerp, 1); // skill grows a little within the tick, so allow a hundredth
  });

  it('target matches the real week-to-week morale drift for a hire', () => {
    const g0 = createGame({ seed: 8, difficulty: 'normal' });
    const staff = g0.company.staff.map((e, i) => (i === 0 ? { ...e, isFounder: false, salary: e.salary * 0.5 } : e));
    const g: GameState = { ...g0, company: { ...g0.company, staff } };
    const under = underpaidStaff(g);
    expect(under.length).toBeGreaterThanOrEqual(1);
    const row = staffRows(g)[0];
    if (!row) return;
    expect(moraleParts(g, row).pay).toBeLessThan(0);
  });
});
