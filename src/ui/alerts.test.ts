import { describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { makeEmployee } from '../sim/test-utils';
import { dashboardAlerts } from './alerts';

describe('M24 alerts', () => {
  it('warns when research is queued and nobody is assigned to it (F3)', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const staff = g.company.staff.map((e) => ({ ...e, assignment: { kind: 'company' as const } }));
    const s: GameState = { ...g, company: { ...g.company, staff }, research: { ...g.research, queue: ['x'] } };
    expect(dashboardAlerts(s).some((a) => a.id === 'research-unstaffed')).toBe(true);
    expect(dashboardAlerts({ ...s, research: { ...s.research, queue: [] } }).some((a) => a.id === 'research-unstaffed')).toBe(false);
  });

  it('warns when several people are paid under 90% of market (F5)', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const hires = [1, 2, 3].map((i) => makeEmployee({ id: `u${String(i)}`, salary: 100 }));
    const s: GameState = { ...g, company: { ...g.company, staff: [...g.company.staff, ...hires] } };
    const a = dashboardAlerts(s).find((x) => x.id === 'underpaid');
    expect(a?.text).toMatch(/3 people are paid under 90%/);
  });

  it('stops nagging for people whose pay changed within the cooldown, and says why it returns (M9)', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const hires = [1, 2, 3].map((i) => makeEmployee({ id: `u${String(i)}`, salary: 100, lastSalaryChangeTick: g.tick - 2 }));
    const s: GameState = { ...g, company: { ...g.company, staff: [...g.company.staff, ...hires] } };
    expect(dashboardAlerts(s).some((x) => x.id === 'underpaid')).toBe(false);
    const later: GameState = { ...s, tick: s.tick + 20 };
    const a = dashboardAlerts(later).find((x) => x.id === 'underpaid');
    expect(a?.text).toMatch(/Raise to market/);
    expect(a?.text).toMatch(/era and your company's size/);
  });
});
