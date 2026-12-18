// Economy actions (docs/specs/economy.md §4) incl. §8.7 (fire) and §8.8 (office).
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyAction, createGame, makeContext, step } from './index';
import {
  alerts,
  debtInfo,
  fireQuote,
  headcountByRole,
  hireQuote,
  netWeekly,
  officeInfo,
  payRatio,
  quitRisk,
  runwayTone,
  runwayWeeks,
  weeklyBurn,
} from './selectors';
import { TEST_DATA, deepFreeze, makeEmployee, makeProduct, runTicks, withCompany, useNeutralNormalDifficulty } from './test-utils';
import type { Action, Balance, Candidate, Employee, GameState } from './types';

// These formula tests were written for a Normal row of all 1s (economy.md §9: M22 retuned Normal).
useNeutralNormalDifficulty();

const STATIC: Balance = { ...BALANCE, economy: { ...BALANCE.economy, moraleLerp: 0, skillGrowth: 0, quitBase: 0 } };

function game(seed = 11): GameState {
  return withCompany(createGame({ seed, difficulty: 'normal' }, TEST_DATA), { cash: 100_000 });
}
const ctxOf = (s: GameState, balance: Balance = BALANCE) => makeContext(s, TEST_DATA, balance);

function act(s: GameState, action: Action) {
  return applyAction(s, action, ctxOf(s));
}

function candidate(over: Partial<Candidate> & { id: string }): Candidate {
  return { name: 'Grace Hopper', role: 'researcher', skill: 50, specialty: null, askSalary: 360, expiresTick: 100, ...over };
}

function expectRejected(s: GameState, action: Action, pattern?: RegExp): void {
  const frozen = deepFreeze(s);
  const r = applyAction(frozen, action, ctxOf(frozen));
  expect(r.state).toBe(frozen);
  expect(r.error).toEqual(expect.any(String));
  if (pattern) expect(r.error).toMatch(pattern);
}

describe('hire', () => {
  it('hires at the asking salary: fee, ramp, morale, loyalty, default assignment', () => {
    const s = withCompany(game(), { candidates: [candidate({ id: 'c1' })] });
    const r = act(s, { type: 'hire', candidateId: 'c1', salary: 360 });
    expect(r.error).toBeNull();
    const hired = r.state.company.staff.at(-1) as Employee;
    expect(hired).toMatchObject({
      name: 'Grace Hopper',
      role: 'researcher',
      salary: 360,
      morale: 70, // hireMorale + pay term 0 at market pay
      loyalty: BALANCE.economy.startLoyalty,
      rampWeeksLeft: BALANCE.economy.rampWeeks,
      isFounder: false,
      assignment: { kind: 'research', discipline: BALANCE.economy.defaultResearchFocus },
    });
    expect(hired.id).toBe(`emp-${s.nextId}`);
    expect(r.state.nextId).toBe(s.nextId + 1);
    expect(r.state.company.cash).toBe(100_000 - 4 * 360);
    expect(r.state.company.candidates).toEqual([]);
    expect(r.state.log.at(-1)?.text).toMatch(/Hired Grace Hopper/);
  });

  it('honours an explicit assignment and validates it against the role', () => {
    const s = withCompany(game(), { candidates: [candidate({ id: 'c1' }), candidate({ id: 'c2', role: 'sales', askSalary: 260 })] });
    const ok = act(s, { type: 'hire', candidateId: 'c1', salary: 360, assignment: { kind: 'research', discipline: 'data' } });
    expect(ok.state.company.staff.at(-1)?.assignment).toEqual({ kind: 'research', discipline: 'data' });
    expectRejected(s, { type: 'hire', candidateId: 'c1', salary: 360, assignment: { kind: 'company' } }, /research/);
    expectRejected(s, { type: 'hire', candidateId: 'c2', salary: 260, assignment: { kind: 'research', discipline: 'data' } });
    expect(act(s, { type: 'hire', candidateId: 'c2', salary: 260 }).state.company.staff.at(-1)?.assignment).toEqual({ kind: 'company' });
  });

  it('a raise above ask adds to morale (capped at payMax); offers below the floor are rejected', () => {
    const s = withCompany(game(), { candidates: [candidate({ id: 'c1' })] });
    expect(act(s, { type: 'hire', candidateId: 'c1', salary: 720 }).state.company.staff.at(-1)?.morale).toBe(70 + 15);
    expectRejected(s, { type: 'hire', candidateId: 'c1', salary: 360 * 0.84 }, /too low/);
    expectRejected(s, { type: 'hire', candidateId: 'c1', salary: -5 });
    expectRejected(s, { type: 'hire', candidateId: 'nobody', salary: 360 });
  });

  it('below-ask offers are accepted with probability (ratio − 0.85)/0.15; refusal removes the candidate', () => {
    let accepted = 0;
    let refused = 0;
    for (let seed = 0; seed < 400; seed++) {
      const s = withCompany(game(seed), { candidates: [candidate({ id: 'c1' })] });
      const r = act(s, { type: 'hire', candidateId: 'c1', salary: 360 * 0.925 }); // 50% acceptance
      expect(r.error).toBeNull();
      expect(r.state.company.candidates).toEqual([]);
      if (r.state.company.staff.length === 2) {
        accepted++;
      } else {
        refused++;
        expect(r.state.company.cash).toBe(100_000);
        expect(r.state.log.at(-1)?.text).toMatch(/turned down/);
      }
    }
    expect(accepted / (accepted + refused)).toBeGreaterThan(0.42);
    expect(accepted / (accepted + refused)).toBeLessThan(0.58);
    expect(hireQuote(game(), { askSalary: 360 }, 360 * 0.925).acceptChance).toBeCloseTo(0.5, 9);
  });

  it('needs cash for the hiring fee', () => {
    const s = withCompany(game(), { cash: 1000, candidates: [candidate({ id: 'c1' })] });
    expectRejected(s, { type: 'hire', candidateId: 'c1', salary: 360 }, /fee/);
  });

  it('hiring is the same inside step and via applyAction (same rng stream)', () => {
    const s = withCompany(game(), { candidates: [candidate({ id: 'c1' })] });
    const a: Action = { type: 'hire', candidateId: 'c1', salary: 340 };
    const ctx = ctxOf(s);
    expect(JSON.stringify(step(applyAction(s, a, ctx).state, [], ctx))).toBe(JSON.stringify(step(s, [a], ctx)));
  });
});

describe('economy §8.7 fire', () => {
  const staff = (): Employee[] => [
    makeEmployee({ id: 'boss', isFounder: true, salary: 0, morale: 100, loyalty: 100 }),
    makeEmployee({ id: 'a', salary: 400, morale: 60, loyalty: 40 }),
    makeEmployee({ id: 'b', salary: 300, morale: 3, loyalty: 2 }),
  ];

  it('deducts severance exactly and hits everyone else’s morale and loyalty', () => {
    const s = withCompany(game(), { staff: staff() });
    const r = act(s, { type: 'fire', employeeId: 'a' });
    expect(r.error).toBeNull();
    expect(r.state.company.cash).toBe(100_000 - 6 * 400);
    const b = r.state.company.staff.find((e) => e.id === 'b') as Employee;
    expect(b.morale).toBe(0); // clamped at 0
    expect(b.loyalty).toBe(0);
    expect(r.state.company.staff.map((e) => e.id)).toEqual(['boss', 'b']);
    expect(r.state.company.staff[0]?.morale).toBe(100);
    const r2 = act(withCompany(game(), { staff: staff() }), { type: 'fire', employeeId: 'b' });
    expect(r2.state.company.staff.find((e) => e.id === 'a')).toMatchObject({ morale: 56, loyalty: 35 });
  });

  it('the founder cannot be fired (error, state unchanged)', () => {
    expectRejected(withCompany(game(), { staff: staff() }), { type: 'fire', employeeId: 'boss' }, /founder/i);
    expectRejected(game(), { type: 'fire', employeeId: 'ghost' });
  });
});

describe('economy §8.8 office', () => {
  it('rejects hires beyond the office cap', () => {
    const full = withCompany(game(), {
      staff: [0, 1, 2, 3].map((i) => makeEmployee({ id: `e${i}` })),
      candidates: [candidate({ id: 'c1' })],
    });
    expectRejected(full, { type: 'hire', candidateId: 'c1', salary: 360 }, /full/);
  });

  it('rejects a downgrade with too many staff, jumps of two tiers and moves while moving', () => {
    const s = withCompany(game(), { officeTier: 1, staff: [0, 1, 2, 3, 4].map((i) => makeEmployee({ id: `e${i}` })) });
    expectRejected(s, { type: 'moveOffice', tier: 0 }, /only fits/);
    expectRejected(s, { type: 'moveOffice', tier: 3 });
    expectRejected(s, { type: 'moveOffice', tier: 5 });
    expectRejected(withCompany(s, { officeMoveWeeksLeft: 2 }), { type: 'moveOffice', tier: 2 }, /in progress/);
    expectRejected(withCompany(s, { cash: 100 }), { type: 'moveOffice', tier: 2 }, /cash/);
  });

  it('an upgrade deducts the scaled move cost and runs at 0.85 output for 4 weeks', () => {
    const s0 = withCompany(game(), { staff: [makeEmployee({ id: 'r' })] });
    const ctx = ctxOf(s0, STATIC);
    const moved = applyAction(s0, { type: 'moveOffice', tier: 1 }, ctx).state;
    expect(moved.company.cash).toBe(100_000 - 6_000);
    expect(moved.company.officeTier).toBe(1);
    const a = runTicksSeries(moved, 5, ctx);
    const b = runTicksSeries(s0, 5, ctx);
    for (let w = 0; w < 4; w++) expect((a[w] as number) / (b[w] as number)).toBeCloseTo(0.85, 9);
    expect((a[4] as number) / (b[4] as number)).toBeCloseTo(1, 9);
    expect(step(moved, [], ctx).company.burn.rent).toBe(400);
  });

  it('a downgrade costs morale for everyone but the founder; the move cost scales with era and unitSize', () => {
    const s = withCompany(game(), { officeTier: 2, staff: [makeEmployee({ id: 'boss', isFounder: true, morale: 100 }), makeEmployee({ id: 'a', morale: 60 })] });
    const r = act(s, { type: 'moveOffice', tier: 1 });
    expect(r.state.company.staff.map((e) => e.morale)).toEqual([100, 52]);
    expect(r.state.company.cash).toBe(100_000 - 6_000);
    const later: GameState = { ...withCompany(game(), { unitSize: 2, wageIndex: 2.4, cash: 1e9 }), world: { ...game().world, era: 3 } };
    expect(act(later, { type: 'moveOffice', tier: 1 }).state.company.cash).toBe(1e9 - 6_000 * 2.4 * 2);
  });

  function runTicksSeries(s: GameState, n: number, ctx: ReturnType<typeof ctxOf>): number[] {
    const out: number[] = [];
    let cur = s;
    for (let i = 0; i < n; i++) {
      cur = step(cur, [], ctx);
      out.push(cur.company.rpRate.hardware);
    }
    return out;
  }
});

describe('setSalary', () => {
  const base = () => withCompany(game(), { staff: [makeEmployee({ id: 'f', isFounder: true, salary: 0 }), makeEmployee({ id: 'a', salary: 400, morale: 60, loyalty: 30 })] });

  it('a 10% raise earns full raiseLoyalty, a 5% raise half; a cut hits morale and loyalty', () => {
    expect(act(base(), { type: 'setSalary', employeeId: 'a', salary: 440 }).state.company.staff[1]).toMatchObject({ salary: 440, loyalty: 36 });
    expect(act(base(), { type: 'setSalary', employeeId: 'a', salary: 420 }).state.company.staff[1]?.loyalty).toBeCloseTo(33, 9);
    expect(act(base(), { type: 'setSalary', employeeId: 'a', salary: 300 }).state.company.staff[1]).toMatchObject({ salary: 300, morale: 45, loyalty: 15 });
  });

  it('allows one change per cooldown; rejects founder, unchanged and non-positive salaries', () => {
    const changed = act(base(), { type: 'setSalary', employeeId: 'a', salary: 440 }).state;
    expectRejected(changed, { type: 'setSalary', employeeId: 'a', salary: 480 }, /13 weeks/);
    const later = { ...changed, tick: changed.tick + BALANCE.economy.salaryChangeCooldown };
    expect(act(later, { type: 'setSalary', employeeId: 'a', salary: 480 }).error).toBeNull();
    expectRejected(base(), { type: 'setSalary', employeeId: 'f', salary: 100 }, /founder/i);
    expectRejected(base(), { type: 'setSalary', employeeId: 'a', salary: 400 });
    expectRejected(base(), { type: 'setSalary', employeeId: 'a', salary: 0 });
  });
});

describe('setCrunch / assign / setDebtPaydown', () => {
  const crew = () =>
    withCompany(game(), {
      staff: [
        makeEmployee({ id: 'r' }),
        makeEmployee({ id: 'away', leaveWeeksLeft: 3 }),
        makeEmployee({ id: 'eng', role: 'engineer', specialty: 'software', rampWeeksLeft: 6 }),
        makeEmployee({ id: 'des', role: 'designer' }),
      ],
    });

  it('crunch toggles everyone (or a list), skipping people on leave', () => {
    const all = act(crew(), { type: 'setCrunch', employeeIds: null, on: true }).state.company.staff;
    expect(all.map((e) => e.crunch)).toEqual([true, false, true, true]);
    const some = act(crew(), { type: 'setCrunch', employeeIds: ['r'], on: true }).state.company.staff;
    expect(some.map((e) => e.crunch)).toEqual([true, false, false, false]);
    expectRejected(crew(), { type: 'setCrunch', employeeIds: ['ghost'], on: true });
  });

  it('assign enforces the role table and product existence; refocusing ramps for 4 weeks (never shortens)', () => {
    const s = { ...crew(), products: [makeProduct({ id: 'p1', name: 'Kit' }), makeProduct({ id: 'old', name: 'Old', stage: 'retired' })] };
    expectRejected(s, { type: 'assign', employeeId: 'r', assignment: { kind: 'product', productId: 'p1' } });
    expectRejected(s, { type: 'assign', employeeId: 'des', assignment: { kind: 'research', discipline: 'software' } }, /Design/);
    expectRejected(s, { type: 'assign', employeeId: 'eng', assignment: { kind: 'product', productId: 'nope' } });
    expectRejected(s, { type: 'assign', employeeId: 'eng', assignment: { kind: 'product', productId: 'old' } }, /retired/);
    expectRejected(s, { type: 'assign', employeeId: 'r', assignment: { kind: 'research', discipline: 'alchemy' } } as unknown as Action);
    const r = act(s, { type: 'assign', employeeId: 'r', assignment: { kind: 'research', discipline: 'data' } }).state.company.staff[0];
    expect(r).toMatchObject({ assignment: { kind: 'research', discipline: 'data' }, rampWeeksLeft: 4 });
    const eng = act(s, { type: 'assign', employeeId: 'eng', assignment: { kind: 'product', productId: 'p1' } }).state.company.staff[2];
    expect(eng?.rampWeeksLeft).toBe(6);
    const bench = act(s, { type: 'assign', employeeId: 'des', assignment: { kind: 'company' } }).state.company.staff[3];
    expect(bench).toMatchObject({ assignment: { kind: 'company' }, rampWeeksLeft: 0 });
    const same = act(s, { type: 'assign', employeeId: 'r', assignment: { kind: 'research', discipline: 'hardware' } });
    expect(same.error).toBeNull();
    expect(same.state.company.staff[0]?.rampWeeksLeft).toBe(0);
  });

  it('setDebtPaydown accepts 0..maxPaydownFrac', () => {
    expect(act(game(), { type: 'setDebtPaydown', frac: 0.3 }).state.company.debtPaydownFrac).toBe(0.3);
    expectRejected(game(), { type: 'setDebtPaydown', frac: 0.6 });
    expectRejected(game(), { type: 'setDebtPaydown', frac: -0.1 });
  });
});

describe('compute actions', () => {
  const era4 = (features: ('ownCompute' | 'rentCompute')[]): GameState => {
    const s = withCompany(game(), { cash: 1e6 });
    return {
      ...s,
      world: { ...s.world, era: 4 },
      research: { ...s.research, unlocked: { ...s.research.unlocked, features } },
    };
  };

  it('are gated by era and research features', () => {
    expectRejected(game(), { type: 'buyCompute', units: 1 }, /era/);
    expectRejected(era4([]), { type: 'buyCompute', units: 1 }, /Research/);
    expectRejected(era4([]), { type: 'setRentedCompute', units: 1 }, /Research/);
    expectRejected(era4(['ownCompute']), { type: 'buyCompute', units: 0 });
    expectRejected(era4(['ownCompute']), { type: 'buyCompute', units: 100 }, /cash/);
  });

  it('buying is capex with a build lag; renting is instant opex', () => {
    const bought = act(era4(['ownCompute']), { type: 'buyCompute', units: 2 }).state;
    expect(bought.company.cash).toBe(1e6 - 2 * 30_000);
    expect(bought.company.compute.building).toEqual([{ units: 2, readyTick: bought.tick + 26 }]);
    const rented = act(era4(['rentCompute']), { type: 'setRentedCompute', units: 3 }).state;
    expect(rented.company.compute.rented).toBe(3);
    const ctx = ctxOf(rented);
    expect(step(rented, [], ctx).company.burn.compute).toBe(3 * 900);
  });
});

describe('economy selectors', () => {
  it('netWeekly, runwayWeeks, weeklyBurn and headcountByRole', () => {
    const s = withCompany(game(), {
      cash: 10_000,
      staff: [makeEmployee({ id: 'a' }), makeEmployee({ id: 'b', role: 'sales' }), makeEmployee({ id: 'c', role: 'sales' })],
      burn: { salaries: 900, rent: 0, compute: 0, other: 100, contracts: 0, total: 1000 },
      revenueLastWeek: 300,
      cogsLastWeek: 50,
      marketingLastWeek: 50,
    });
    expect(netWeekly(s)).toBe(-800);
    expect(runwayWeeks(s)).toBe(12.5);
    expect(weeklyBurn(s)).toMatchObject({ total: 1000, cogs: 50, marketing: 50, revenue: 300, net: -800 });
    expect(headcountByRole(s)).toEqual({ engineer: 0, researcher: 1, designer: 0, sales: 2, marketing: 0, support: 0, manager: 0, ops: 0 });
    expect(runwayWeeks(withCompany(s, { cash: -5 }))).toBe(0);
  });

  it('alerts: low runway, bankruptcy countdown, low morale', () => {
    const s = withCompany(game(), { cash: 5_000, burn: { salaries: 900, rent: 0, compute: 0, other: 100, contracts: 0, total: 1000 } });
    expect(alerts(s).map((a) => a.id)).toEqual(['runway']);
    const broke = withCompany(s, { cash: -10, negativeCashWeeks: 2 });
    const [bankrupt, ...rest] = alerts(broke);
    expect(rest).toEqual([]);
    expect(bankrupt).toMatchObject({ id: 'bankrupt', level: 'bad' });
    expect(bankrupt?.text).toMatch(/2 weeks/);
    const sad = withCompany(game(), { staff: [makeEmployee({ id: 'a' })], morale: { avg: 30, min: 30, quitsLast13w: 0 } });
    expect(alerts(sad).map((a) => a.id)).toEqual(['morale']);
    expect(alerts(game())).toEqual([]);
  });

  it('officeInfo and payRatio', () => {
    const s = withCompany(game(), { staff: [makeEmployee({ id: 'a', salary: 180 })] });
    const info = officeInfo(s);
    expect(info).toMatchObject({ tier: 0, name: 'Garage', cap: 4, headcount: 1, rent: 0, down: null });
    expect(info.up).toMatchObject({ tier: 1, name: 'Small Office', cap: 15, moveCost: 6_000, rent: 400, blockedReason: null });
    expect(payRatio(s, s.company.staff[0] as Employee)).toBeCloseTo(0.5, 9);
  });

  it('a founder-only run on Normal goes bankrupt once the starting cash runs out', () => {
    const s0 = createGame({ seed: 3, difficulty: 'normal' }, TEST_DATA);
    const end = runTicks(s0, 600, ctxOf(s0));
    expect(end.status).toBe('lost');
    expect(end.outcome).toMatchObject({ kind: 'defeat', reason: 'bankruptcy' });
    // Cash first ends a week <= 0 after the 417th week (tick 416); the 4th such week is tick 419.
    const firstBroke = Math.ceil(25_000 / 60) - 1;
    expect(end.outcome).toMatchObject({ tick: firstBroke + BALANCE.economy.bankruptWeeks - 1 });
    expect(end.tick).toBe(firstBroke + BALANCE.economy.bankruptWeeks);
  });
});

describe('review fixes: fire, quotes, tone, quit risk, debt', () => {
  it('severance may push cash to or below zero, which starts the bankruptcy counter', () => {
    const s = withCompany(game(), { cash: 1_000, staff: [makeEmployee({ id: 'boss', isFounder: true, salary: 0 }), makeEmployee({ id: 'a', salary: 400 })] });
    expect(fireQuote(s, 'a')).toMatchObject({ severance: 2_400, cashAfter: -1_400, affected: 0, blockedReason: null });
    expect(fireQuote(s, 'boss')?.blockedReason).toMatch(/founder/i);
    expect(fireQuote(s, 'ghost')).toBeNull();
    const fired = act(s, { type: 'fire', employeeId: 'a' });
    expect(fired.error).toBeNull();
    expect(fired.state.company.cash).toBe(-1_400);
    const next = step(fired.state, [], ctxOf(fired.state));
    expect(next.company.negativeCashWeeks).toBe(1);
    expect(next.status).toBe('running');
    expect(fired.state.log.at(-1)?.text).toBe('Let a go ($2,400 severance).');
  });

  it('offering the whole-dollar quoted ask is always accepted (asks are stored unrounded)', () => {
    const s = withCompany(game(), { candidates: [candidate({ id: 'c1', askSalary: 360.4 })] });
    expect(hireQuote(s, { askSalary: 360.4 }, 360).acceptChance).toBe(1);
    for (let seed = 0; seed < 20; seed++) {
      const r = act(withCompany(game(seed), { candidates: [candidate({ id: 'c1', askSalary: 360.4 })] }), { type: 'hire', candidateId: 'c1', salary: 360 });
      expect(r.state.company.staff).toHaveLength(2);
    }
  });

  it('runwayTone: ok when profitable or long runway, warn under 26 weeks, danger under 12 or when out of cash', () => {
    const burning = (cash: number) => withCompany(game(), { cash, burn: { salaries: 1000, rent: 0, compute: 0, other: 0, contracts: 0, total: 1000 } });
    expect(runwayTone(withCompany(game(), { revenueLastWeek: 1e6 }))).toBe('ok');
    expect(runwayTone(burning(30_000))).toBe('ok');
    expect(runwayTone(burning(20_000))).toBe('warn');
    expect(runwayTone(burning(5_000))).toBe('danger');
    expect(runwayTone(withCompany(burning(-1), { negativeCashWeeks: 1 }))).toBe('danger');
  });

  it('quitRisk matches the staff system formula and ranks the riskiest first', () => {
    const s = withCompany(game(), {
      staff: [
        makeEmployee({ id: 'boss', isFounder: true, morale: 0 }),
        makeEmployee({ id: 'happy', morale: 70 }),
        makeEmployee({ id: 'sad', morale: 25, loyalty: 0 }),
        makeEmployee({ id: 'fried', morale: 60, burnout: 95 }),
        makeEmployee({ id: 'away', morale: 0, leaveWeeksLeft: 2 }),
      ],
    });
    const risk = quitRisk(s);
    expect(risk.employees.map((e) => e.employeeId)).toEqual(['fried', 'sad']);
    expect(risk.employees[1]?.fromMorale).toBeCloseTo(0.02 * 0.5 ** 2 * DIFFICULTY.normal.quitChanceMult, 12);
    expect(risk.employees[0]).toMatchObject({ fromMorale: 0, fromBurnout: 0.01 });
    expect(risk.expectedPerWeek).toBeCloseTo(0.005 + 0.01, 12);
  });

  it('debtInfo exposes debt, capacity, ratio and paydown', () => {
    const s = step(withCompany(game(), { techDebt: 50 }), [], ctxOf(game()));
    expect(debtInfo(s)).toMatchObject({ capacity: s.company.debtCapacity, ratio: s.company.debtRatio, maxPaydownFrac: 0.5 });
    expect(debtInfo(s).debt).toBeCloseTo(50 * 0.998, 9);
  });
});
