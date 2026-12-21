// M26 M8 / L15: builds with no engineer on them are flagged (they never progress).
import { describe, expect, it } from 'vitest';
import { createGame, stalledBuildText, stalledBuilds } from './index';
import type { GameState } from './index';
import { makeEmployee, makeProduct } from './test-utils';

describe('stalled builds (M26 M8, L15)', () => {
  const g = createGame({ seed: 2, difficulty: 'normal' });
  const upd = { required: 10, progress: 0, portTo: null } as unknown as NonNullable<GameState['products'][number]['update']>;
  const port = { required: 10, progress: 4, portTo: 'os-1' } as unknown as NonNullable<GameState['products'][number]['update']>;
  const products = [
    makeProduct({ id: 'a', name: 'console 1', stage: 'growth', update: upd }),
    makeProduct({ id: 'b', name: 'game 1', stage: 'growth', update: port }),
    makeProduct({ id: 'c', name: 'pc 1', stage: 'growth', update: upd }),
    makeProduct({ id: 'd', name: 'kit 2', stage: 'growth' }),
  ];
  const staff = [...g.company.staff, makeEmployee({ id: 'e1', role: 'engineer', assignment: { kind: 'product', productId: 'c' } })];
  const s: GameState = { ...g, products, company: { ...g.company, staff } };

  it('lists updates and ports with no engineer on the product, not staffed ones or idle products', () => {
    expect(stalledBuilds(s)).toEqual([
      { productId: 'a', name: 'console 1', building: 'update', progress: 0 },
      { productId: 'b', name: 'game 1', building: 'port', progress: 0.4 },
    ]);
  });

  it('says what stalls and what to do', () => {
    const list = stalledBuilds(s);
    expect(stalledBuildText(list.slice(0, 1))).toBe(
      'console 1: update stalled at 0%, no engineer. Assign engineers on Products (Team).',
    );
    expect(stalledBuildText(list)).toBe('2 builds stalled, no engineer: console 1, game 1. Assign engineers on Products (Team).');
  });

  it('an engineer on leave does not count', () => {
    const away = { ...s, company: { ...s.company, staff: s.company.staff.map((e) => (e.id === 'e1' ? { ...e, leaveWeeksLeft: 3 } : e)) } };
    expect(stalledBuilds(away).map((b) => b.productId)).toEqual(['a', 'b', 'c']);
  });
});
