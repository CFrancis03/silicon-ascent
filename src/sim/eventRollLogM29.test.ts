// M29 E10: the outcome of an event's chance roll is logged (and the UI toasts it).
import { describe, expect, it } from 'vitest';
import { ROLL_LOG_PREFIX, applyAction, createGame, makeContext } from './index';
import type { GameState } from './index';
import { makeEmployee } from './test-utils';

function pendingRetention(seed: number): GameState {
  const g = createGame({ seed, difficulty: 'normal' });
  const rival = g.rivals[0];
  if (!rival) throw new Error('no rival');
  return {
    ...g,
    company: { ...g.company, staff: [...g.company.staff, makeEmployee({ id: 'star', name: 'Ana', role: 'engineer', skill: 80 })] },
    events: {
      ...g.events,
      pending: { id: 'p', eventId: 'star_poached', params: { rivalId: rival.id, employeeId: 'star', productId: null, amount: 5000 }, queuedTick: g.tick, expiresTick: null, firedTick: g.tick, autoResolveTick: g.tick + 4, major: false },
    },
  };
}

describe('chance outcomes are reported (M29 E10)', () => {
  it('the retention offer logs whether the 90% roll worked, and the line after says who left', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 80 && seen.size < 2; seed++) {
      const g = pendingRetention(seed);
      const r = applyAction(g, { type: 'resolveEvent', choiceIndex: 2 }, makeContext(g));
      expect(r.error).toBeNull();
      const lines = r.state.log.map((l) => l.text);
      const i = lines.findIndex((t) => t.startsWith(ROLL_LOG_PREFIX));
      expect(i).toBeGreaterThanOrEqual(0);
      const roll = lines[i] ?? '';
      expect(roll).toMatch(/A Rival Is After Your Star: the 90% roll (went your way|went against you)\./);
      if (roll.includes('against')) {
        expect(lines[i + 1]).toMatch(/Ana left for /);
        expect(r.state.log[i]?.kind).toBe('bad');
        seen.add('lost');
      } else {
        expect(r.state.company.staff.some((x) => x.id === 'star')).toBe(true);
        seen.add('won');
      }
    }
    expect(seen.size).toBe(2);
  });
});
