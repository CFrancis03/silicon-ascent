// M10 sim: bulk assignment (`assignMany`) and the staff table selector (`staffRows`).
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyAction, createGame, makeContext, planAssignMany, serialize, step } from './index';
import { createRng, seedRngState } from './rng';
import { marketSalaryFor, payRatio, quitRisk, staffRows } from './selectors';
import { TEST_DATA, deepFreeze, makeEmployee, makeProduct, withCompany } from './test-utils';
import type { Action, Assignment, Balance, Employee, GameState } from './types';
import { DISCIPLINES } from './types';

const ctxOf = (s: GameState, balance: Balance = BALANCE) => makeContext(s, TEST_DATA, balance);
const act = (s: GameState, action: Action) => applyAction(s, action, ctxOf(s));

/** A mixed roster of every role, with ramps, leave, crunch and two products (one retired). */
function crew(seed = 11): GameState {
  const base = createGame({ seed, difficulty: 'normal' }, TEST_DATA);
  const founder = base.company.staff[0] as Employee;
  const staff: Employee[] = [
    founder,
    makeEmployee({ id: 'r1' }),
    makeEmployee({ id: 'r2', assignment: { kind: 'research', discipline: 'software' }, rampWeeksLeft: 2 }),
    makeEmployee({ id: 'e1', role: 'engineer', specialty: 'software', rampWeeksLeft: 6 }),
    makeEmployee({ id: 'e2', role: 'engineer', specialty: 'hardware', assignment: { kind: 'product', productId: 'p1' } }),
    makeEmployee({ id: 'e3', role: 'engineer', specialty: 'networking', assignment: { kind: 'company' }, leaveWeeksLeft: 3 }),
    makeEmployee({ id: 'd1', role: 'designer', assignment: { kind: 'research', discipline: 'design' } }),
    makeEmployee({ id: 's1', role: 'sales', assignment: { kind: 'company' } }),
    makeEmployee({ id: 's2', role: 'sales', assignment: { kind: 'company' } }),
    makeEmployee({ id: 'm1', role: 'manager', assignment: { kind: 'research', discipline: 'hardware' } }),
    makeEmployee({ id: 'o1', role: 'ops', assignment: { kind: 'company' }, crunch: true }),
    makeEmployee({ id: 'sup', role: 'support', assignment: { kind: 'company' } }),
    makeEmployee({ id: 'mk', role: 'marketing', assignment: { kind: 'company' } }),
  ];
  return {
    ...withCompany(base, { staff, cash: 100_000 }),
    products: [makeProduct({ id: 'p1', name: 'Kit' }), makeProduct({ id: 'old', name: 'Old', stage: 'retired' })],
  };
}

/** The same ids through single `assign` actions, in request order (failures skipped, as the UI would). */
function viaAssign(s: GameState, ids: readonly string[], assignment: Assignment): GameState {
  let cur = s;
  for (const id of ids) {
    const r = act(cur, { type: 'assign', employeeId: id, assignment });
    if (r.error === null) cur = r.state;
  }
  return cur;
}

/** The state without its replay log (which records the actions themselves, so it differs between equal-effect paths). */
const noLog = (s: GameState): GameState => ({ ...s, replay: null });

const TARGETS: Assignment[] = [
  { kind: 'company' },
  { kind: 'product', productId: 'p1' },
  ...DISCIPLINES.map((discipline): Assignment => ({ kind: 'research', discipline })),
];

describe('assignMany', () => {
  it('equals the same assign calls in sequence (state equality), for every target and random subsets', () => {
    const rng = createRng(seedRngState(42));
    const s = crew();
    const ids = s.company.staff.map((e) => e.id);
    for (let trial = 0; trial < 60; trial++) {
      const target = TARGETS[trial % TARGETS.length] as Assignment;
      const subset = ids.filter(() => rng.chance(0.6));
      if (trial % 5 === 0) subset.push('ghost', subset[0] ?? 'r1'); // unknown id + duplicate
      const bulk = act(s, { type: 'assignMany', employeeIds: subset, assignment: target });
      const seq = viaAssign(s, subset, target);
      // An all-skipped request errors and keeps the state, which is what the failed assigns do too.
      // The replay logs differ (one assignMany vs N assigns), so compare without them.
      expect(serialize(noLog(bulk.state)), `trial ${trial}`).toBe(serialize(noLog(seq)));
      expect(noLog(bulk.state)).toEqual(noLog(seq));
    }
  });

  it('also holds mid-run with real content and keeps playing identically', () => {
    let s = createGame({ seed: 5, difficulty: 'hard' });
    const ctx = makeContext(s);
    for (let i = 0; i < 30; i++) s = step(s, [], ctx);
    const ids = s.company.staff.map((e) => e.id);
    const target: Assignment = { kind: 'research', discipline: 'software' };
    const bulk = applyAction(s, { type: 'assignMany', employeeIds: ids, assignment: target }, ctx).state;
    let seq = s;
    for (const id of ids) {
      const r = applyAction(seq, { type: 'assign', employeeId: id, assignment: target }, ctx);
      if (r.error === null) seq = r.state;
    }
    expect(serialize(noLog(bulk))).toBe(serialize(noLog(seq)));
    let a = bulk;
    let b = seq;
    for (let i = 0; i < 20; i++) {
      a = step(a, [], ctx);
      b = step(b, [], ctx);
    }
    expect(serialize(noLog(a))).toBe(serialize(noLog(b)));
  });

  it('is deterministic and the same whether applied while paused or passed to step', () => {
    const s = crew();
    const action: Action = { type: 'assignMany', employeeIds: ['r1', 'e1', 's1', 'd1'], assignment: { kind: 'research', discipline: 'design' } };
    const ctx = ctxOf(s);
    expect(serialize(act(s, action).state)).toBe(serialize(act(s, action).state));
    expect(serialize(step(act(s, action).state, [], ctx))).toBe(serialize(step(s, [action], ctx)));
  });

  it('moves the valid people with the assign ramp rules and reports everyone else', () => {
    const s = crew();
    const r = act(s, {
      type: 'assignMany',
      employeeIds: ['r1', 'e1', 's1', 's2', 'd1', 'r1', 'ghost', 'm1', 'e2'],
      assignment: { kind: 'research', discipline: 'hardware' },
    });
    expect(r.error).toBeNull();
    const res = r.assignMany;
    expect(res).toBeDefined();
    if (!res) return;
    expect(res.outcomes.map((o) => [o.employeeId, o.status])).toEqual([
      ['r1', 'unchanged'],
      ['e1', 'unchanged'],
      ['s1', 'skipped'],
      ['s2', 'skipped'],
      ['d1', 'skipped'],
      ['ghost', 'skipped'],
      ['m1', 'unchanged'],
      ['e2', 'moved'],
    ]);
    expect({ moved: res.moved, unchanged: res.unchanged, skipped: res.skipped }).toEqual({ moved: 1, unchanged: 3, skipped: 4 });
    expect(res.skippedByReason).toEqual([
      { reason: 'A sales can only work for the company as a whole.', count: 2 },
      { reason: 'Designers can only research Design.', count: 1 },
      { reason: 'No such employee.', count: 1 },
    ]);
    expect(res.outcomes.find((o) => o.employeeId === 'ghost')?.name).toBeNull();
    expect(res.summary).toBe(
      '1 moved, 3 already there, 4 skipped (2 × A sales can only work for the company as a whole; 1 × Designers can only research Design; 1 × No such employee)',
    );
    const e2 = r.state.company.staff.find((e) => e.id === 'e2');
    expect(e2).toMatchObject({ assignment: { kind: 'research', discipline: 'hardware' }, rampWeeksLeft: BALANCE.economy.refocusRampWeeks });
    // Moving to the company team keeps the ramp; a longer ramp is never shortened.
    const bench = act(s, { type: 'assignMany', employeeIds: ['r2', 'e1'], assignment: { kind: 'product', productId: 'p1' } });
    expect(bench.state.company.staff.find((e) => e.id === 'e1')?.rampWeeksLeft).toBe(6);
    const toCompany = act(s, { type: 'assignMany', employeeIds: ['r2', 'e1'], assignment: { kind: 'company' } });
    expect(toCompany.assignMany?.summary).toBe('1 moved, 1 skipped (1 × Researchers can only be assigned to research)');
    expect(toCompany.state.company.staff.find((e) => e.id === 'e1')).toMatchObject({ assignment: { kind: 'company' }, rampWeeksLeft: 6 });
  });

  it('38 moved, 4 skipped: the summary line the People screen shows', () => {
    const s0 = crew();
    const eng = Array.from({ length: 38 }, (_, i) => makeEmployee({ id: `eng${i}`, role: 'engineer', specialty: 'software', assignment: { kind: 'company' } }));
    const sales = Array.from({ length: 4 }, (_, i) => makeEmployee({ id: `sales${i}`, role: 'sales', assignment: { kind: 'company' } }));
    const s = withCompany(s0, { staff: [...eng, ...sales] });
    const r = act(s, { type: 'assignMany', employeeIds: [...eng, ...sales].map((e) => e.id), assignment: { kind: 'research', discipline: 'hardware' } });
    expect(r.assignMany?.summary).toBe('38 moved, 4 skipped (4 × A sales can only work for the company as a whole)');
  });

  it('errors without touching the state on a malformed list or target, an empty list, or when no one can move', () => {
    const s = deepFreeze(crew());
    const reject = (action: Action, pattern: RegExp) => {
      const r = applyAction(s, action, ctxOf(s));
      expect(r.state).toBe(s);
      expect(r.error).toMatch(pattern);
      return r;
    };
    reject({ type: 'assignMany', employeeIds: [], assignment: { kind: 'company' } }, /No employees/);
    reject({ type: 'assignMany', employeeIds: 'everyone', assignment: { kind: 'company' } } as unknown as Action, /Malformed employee list/);
    reject({ type: 'assignMany', employeeIds: ['r1', 7], assignment: { kind: 'company' } } as unknown as Action, /Malformed employee list/);
    reject({ type: 'assignMany', employeeIds: ['e1'], assignment: { kind: 'product', productId: 'nope' } }, /does not exist/);
    reject({ type: 'assignMany', employeeIds: ['e1'], assignment: { kind: 'product', productId: 'old' } }, /retired/);
    reject({ type: 'assignMany', employeeIds: ['e1'], assignment: { kind: 'research', discipline: 'alchemy' } } as unknown as Action, /discipline/);
    reject({ type: 'assignMany', employeeIds: ['e1'], assignment: null } as unknown as Action, /Malformed assignment/);
    const none = reject({ type: 'assignMany', employeeIds: ['s1', 'sup'], assignment: { kind: 'product', productId: 'p1' } }, /^0 moved, 2 skipped/);
    expect(none.assignMany?.skipped).toBe(2);
    // Everyone already there: a successful no-op that still reports.
    const noop = applyAction(s, { type: 'assignMany', employeeIds: ['s1', 'sup'], assignment: { kind: 'company' } }, ctxOf(s));
    expect(noop.error).toBeNull();
    expect(noop.state.company).toBe(s.company);
    expect(noop.assignMany?.summary).toBe('0 moved, 2 already there');
  });

  it('planAssignMany previews the same per-person result without changing anything', () => {
    const s = deepFreeze(crew());
    const ids = ['r1', 'e1', 's1', 'd1', 'ghost'];
    const target: Assignment = { kind: 'research', discipline: 'networking' };
    const plan = planAssignMany(s, ids, target);
    expect(plan.error).toBeNull();
    expect(plan.result).toEqual(act(s, { type: 'assignMany', employeeIds: ids, assignment: target }).assignMany);
    expect(planAssignMany(s, ids, { kind: 'product', productId: 'nope' }).error).toMatch(/does not exist/);
  });
});

describe('staffRows', () => {
  /** Morale, skill and loyalty frozen and no quits, so a tick changes only what the test controls. */
  const STATIC: Balance = { ...BALANCE, economy: { ...BALANCE.economy, moraleLerp: 0, skillGrowth: 0, quitBase: 0, burnoutQuit: 0 } };

  function richCrew(): GameState {
    const s = crew();
    const extra: Employee[] = [
      makeEmployee({ id: 'r3', skill: 80, morale: 40, burnout: 20, loyalty: 10, salary: 300, hiredTick: 0 }),
      makeEmployee({ id: 'e4', role: 'engineer', specialty: 'software', assignment: { kind: 'research', discipline: 'software' }, crunch: true, burnout: 10, skill: 65 }),
      makeEmployee({ id: 'd2', role: 'designer', assignment: { kind: 'product', productId: 'p1' }, morale: 30 }),
      makeEmployee({ id: 'e5', role: 'engineer', specialty: 'networking', assignment: { kind: 'research', discipline: 'design' } }),
      makeEmployee({ id: 'rn', assignment: { kind: 'research', discipline: 'networking' }, skill: 35 }),
      makeEmployee({ id: 'm2', role: 'manager', assignment: { kind: 'product', productId: 'p1' }, skill: 70 }),
      // A crowded data team (coordination < 1) with a ramping member.
      ...Array.from({ length: 12 }, (_, i) => makeEmployee({ id: `dt${i}`, assignment: { kind: 'research', discipline: 'data' }, rampWeeksLeft: i === 0 ? 5 : 0 })),
    ];
    // Stable ramps for the tick under test: no one's ramp ends during it.
    const staff = [...s.company.staff, ...extra].map((e) => (e.rampWeeksLeft === 2 ? { ...e, rampWeeksLeft: 5 } : e));
    return withCompany(s, { staff });
  }

  it('Σ rpPerWeek per discipline equals the RP the staff system produced (the Research screen numbers)', () => {
    const s0 = richCrew();
    const s1 = step(s0, [], ctxOf(s0, STATIC));
    const rows = staffRows(s1, STATIC);
    for (const d of DISCIPLINES) {
      const sum = rows.filter((r) => r.rpDiscipline === d).reduce((a, r) => a + r.rpPerWeek, 0);
      expect(sum, d).toBeCloseTo(s1.company.rpRate[d], 9);
      expect(s1.company.rpRate[d], d).toBeGreaterThan(0);
    }
    const dt = rows.filter((r) => r.team === 'research:data');
    expect(dt[0]?.coordination).toBeLessThan(1);
    expect(dt[0]?.output).toBeCloseTo((dt[1]?.output ?? 0) * BALANCE.economy.rampMult, 12);
  });

  it('matches the existing pay, market-salary and quit-risk selectors; tenure, ramp, leave and crunch are read through', () => {
    let s = richCrew();
    s = step(s, [], ctxOf(s));
    s = step(s, [], ctxOf(s));
    const rows = staffRows(s);
    expect(rows.map((r) => r.id)).toEqual(s.company.staff.map((e) => e.id));
    const risk = new Map(quitRisk(s).employees.map((e) => [e.employeeId, e.pQuit]));
    for (const [i, row] of rows.entries()) {
      const e = s.company.staff[i] as Employee;
      expect(row.marketSalary).toBe(marketSalaryFor(s, e));
      expect(row.payRatio).toBe(e.isFounder ? null : payRatio(s, e));
      expect(row.quitRisk).toBe(risk.get(e.id) ?? 0);
      expect(row).toMatchObject({
        name: e.name,
        role: e.role,
        specialty: e.specialty,
        assignment: e.assignment,
        skill: e.skill,
        salary: e.salary,
        morale: e.morale,
        burnout: e.burnout,
        loyalty: e.loyalty,
        tenureWeeks: s.tick - e.hiredTick,
        rampWeeksLeft: e.rampWeeksLeft,
        leaveWeeksLeft: e.leaveWeeksLeft,
        crunch: e.crunch,
      });
    }
    expect(rows.some((r) => r.quitRisk > 0)).toBe(true);
    const byId = new Map(rows.map((r) => [r.id, r]));
    // No RP: sales, managers, people on leave, engineers on the bench; designers on a product feed Design.
    for (const id of ['s1', 'm1', 'e3']) expect(byId.get(id)?.rpPerWeek, id).toBe(0);
    expect(byId.get('e3')?.output).toBe(0);
    expect(byId.get('d2')).toMatchObject({ rpDiscipline: 'design' });
    expect(byId.get('e2')).toMatchObject({ rpDiscipline: 'hardware' });
    // Engineers research any discipline at engineerResearchEff.
    const e5 = byId.get('e5');
    expect(e5?.rpDiscipline).toBe('design');
    expect(e5?.rpPerWeek).toBeCloseTo((e5?.output ?? 0) * BALANCE.economy.engineerResearchEff * (e5?.coordination ?? 0) * s.company.rpBreakdown.design.modMult, 12);
    // A harder difficulty's quit multiplier reaches the rows (difficulty input as other selectors).
    const hard = staffRows(s, BALANCE, DIFFICULTY.brutal);
    expect(hard.find((r) => r.id === 'r3')?.quitRisk).toBeGreaterThanOrEqual(byId.get('r3')?.quitRisk ?? 0);
  });

  it('is pure: same rows twice, input untouched', () => {
    const s = deepFreeze(richCrew());
    expect(staffRows(s)).toEqual(staffRows(s));
  });
});
