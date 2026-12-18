// M29 E10: resolving an event with a chance roll toasts the outcome.
import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import { makeEmployee } from '../sim/test-utils';
import { useGameStore } from './store';

describe('roll outcome toast (M29 E10)', () => {
  it('the retention offer toasts the roll result', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = createGame({ seed, difficulty: 'normal' });
      const rival = g.rivals[0];
      if (!rival) throw new Error('no rival');
      const state = {
        ...g,
        company: { ...g.company, staff: [...g.company.staff, makeEmployee({ id: 'star', name: 'Ana', role: 'engineer', skill: 80 })] },
        events: { ...g.events, pending: { id: 'p', eventId: 'star_poached', params: { rivalId: rival.id, employeeId: 'star', productId: null, amount: 5000 }, queuedTick: 0, expiresTick: null, firedTick: 0, autoResolveTick: 4, major: false } },
      };
      act(() => useGameStore.getState().loadGame(state));
      act(() => {
        useGameStore.getState().dispatch({ type: 'resolveEvent', choiceIndex: 2 });
      });
      const t = useGameStore.getState().toasts.map((x) => x.text).join('|');
      expect(t).toMatch(/A Rival Is After Your Star: the 90% roll (went your way|went against you)\./);
    }
  });
});
