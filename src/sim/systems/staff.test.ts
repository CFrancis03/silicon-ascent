// Economy spec (docs/specs/economy.md) §8 test cases + staff-system edge cases.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { generateCandidates, marketSalary } from '../economy';
import { createGame, makeContext, step } from '../index';
import { createRng, seedRngState } from '../rng';
import { runwayWeeks } from '../selectors';
import { TEST_DATA, deepFreeze, makeEmployee, makeProduct, runTicks, withCompany, useNeutralNormalDifficulty } from '../test-utils';
import { neutralModifiers } from '../modifiers';
import { financeSystem } from './finance';
import type { Action, Balance, Employee, GameState, ProductState } from '../types';

// These formula tests were written for a Normal row of all 1s (economy.md §9: M22 retuned Normal).
useNeutralNormalDifficulty();

type EconomyPatch = Partial<Balance['economy']>;

function balanceWith(patch: EconomyPatch): Balance {
  return { ...BALANCE, economy: { ...BALANCE.economy, ...patch } };
}

/** Balance with morale frozen and no skill growth/quits, to isolate output formulas. */
const STATIC = balanceWith({ moraleLerp: 0, skillGrowth: 0, quitBase: 0, burnoutQuit: 0 });

function game(balance: Balance = BALANCE, seed = 7): GameState {
  return createGame({ seed, difficulty: 'normal' }, TEST_DATA, balance);
}

function stateWith(staff: Employee[], balance: Balance = BALANCE, patch: Partial<GameState['company']> = {}): GameState {
  return withCompany(game(balance), { staff, cash: 1e9, ...patch });
}

function run(s: GameState, ticks: number, balance: Balance = BALANCE, actions?: (st: GameState) => Action[]): GameState {
  return runTicks(s, ticks, makeContext(s, TEST_DATA, balance), actions);
}

/** Weekly RP of one discipline over `ticks` ticks. */
function rpSeries(s: GameState, ticks: number, balance: Balance, d: 'hardware' | 'software' = 'hardware'): number[] {
  const ctx = makeContext(s, TEST_DATA, balance);
  const out: number[] = [];
  let cur = s;
  for (let i = 0; i < ticks; i++) {
    cur = step(cur, [], ctx);
    out.push(cur.company.rpRate[d]);
  }
  return out;
}

const DIFF_NORMAL = DIFFICULTY.normal;

const researcher = (id: string, over: Partial<Employee> = {}): Employee => makeEmployee({ id, ...over });
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

describe('economy §8.1 burn & runway', () => {
  it('founder + 2 skill-50 engineers in 1978 burn $820/wk; $25k is ~30.5 weeks of runway', () => {
    const s0 = game();
    const founder = s0.company.staff[0] as Employee;
    const eng = (id: string): Employee =>
      makeEmployee({ id, role: 'engineer', specialty: 'software', salary: 320, assignment: { kind: 'research', discipline: 'software' } });
    expect(marketSalary('engineer', 50, { wageIndex: 1, unitSize: 1 }, BALANCE.economy, neutralModifiers(), { ...DIFF_NORMAL })).toBe(320);
    const s = withCompany(s0, { staff: [founder, eng('e1'), eng('e2')], cash: 25_000 });
    const s1 = step(s, [], makeContext(s, TEST_DATA));
    expect(s1.company.burn).toEqual({ salaries: 640, rent: 0, compute: 0, other: 180, contracts: 0, total: 820 });
    expect(s1.company.cash).toBe(25_000 - 820);
    const runway = runwayWeeks(withCompany(s1, { cash: 25_000 }));
    expect(runway).toBeCloseTo(30.5, 1);
  });

  it('runway is null while the company is not losing money', () => {
    const s = withCompany(game(), { revenueLastWeek: 10_000 });
    expect(runwayWeeks(s)).toBeNull();
  });
});

describe('economy §8.2 bankruptcy', () => {
  const NO_BURN = balanceWith({ otherOpexPerHead: 0 });

  it('cash <= 0 for 3 weeks keeps running; the 4th consecutive week is bankruptcy', () => {
    for (const startCash of [0, -1]) {
      let s = withCompany(game(NO_BURN), { cash: startCash });
      s = run(s, 3, NO_BURN);
      expect(s.status).toBe('running');
      expect(s.company.negativeCashWeeks).toBe(3);
      s = run(s, 1, NO_BURN);
      expect(s.status).toBe('lost');
      expect(s.outcome).toEqual({ kind: 'defeat', reason: 'bankruptcy', tick: 3 });
      expect(s.log.at(-1)?.text).toMatch(/bankrupt/);
    }
  });

  it('a positive week in between resets the counter', () => {
    let s = withCompany(game(NO_BURN), { cash: 0 });
    s = run(s, 3, NO_BURN);
    s = run(withCompany(s, { cash: 100 }), 1, NO_BURN);
    expect(s.company.negativeCashWeeks).toBe(0);
    s = run(withCompany(s, { cash: 0 }), 3, NO_BURN);
    expect(s.status).toBe('running');
    s = run(s, 1, NO_BURN);
    expect(s.status).toBe('lost');
  });

  it('cash flow books revenue, COGS and marketing alongside burn', () => {
    // The finance step books what the market wrote this tick (market.test covers the full pipeline).
    const s = withCompany(game(NO_BURN), { cash: 1000, revenueLastWeek: 500, cogsLastWeek: 120, marketingLastWeek: 80 });
    const burn = s.company.burn.total;
    expect(financeSystem(s, makeContext(s, TEST_DATA, NO_BURN)).company.cash).toBe(1000 + 500 - 120 - 80 - burn);
  });
});

describe('economy §8.3 skill curve', () => {
  it('skill 75 vs 50 researchers produce RP in ratio 1.5^1.5', () => {
    const rp = (skill: number): number =>
      step(stateWith([researcher('r', { skill, morale: 70 })], STATIC), [], makeContext(game(STATIC), TEST_DATA, STATIC))
        .company.rpRate.hardware;
    expect(rp(75) / rp(50)).toBeCloseTo(1.5 ** 1.5, 9);
    expect(Math.abs(rp(75) / rp(50) - 1.5 ** 1.5)).toBeLessThan(1e-9);
  });
});

describe('economy §8.4 crunch is net-negative long term', () => {
  it('crunch wins weeks 1-8 but loses cumulatively by week 26', () => {
    const bal = balanceWith({ quitBase: 0, burnoutQuit: 0 });
    const team = ['a', 'b', 'c', 'd'].map((id) => researcher(id));
    const base = stateWith(team, bal);
    const crunched = withCompany(base, { staff: base.company.staff.map((e) => ({ ...e, crunch: true })) });
    const normal = rpSeries(base, 26, bal);
    const crunch = rpSeries(crunched, 26, bal);
    for (let w = 0; w < 8; w++) expect(crunch[w]).toBeGreaterThan(normal[w] as number);
    expect(sum(crunch)).toBeLessThan(sum(normal));
    expect(Math.min(...crunch)).toBe(0); // burnout leave: the whole team produced nothing for a while
  });

  it('burnout at 100 sends an employee on paid leave for burnoutLeaveWeeks and ends their crunch', () => {
    const s = stateWith([researcher('r', { burnout: 98, crunch: true })], STATIC);
    const series = rpSeries(s, 8, STATIC);
    expect(series.slice(0, BALANCE.economy.burnoutLeaveWeeks)).toEqual(new Array(BALANCE.economy.burnoutLeaveWeeks).fill(0));
    expect(series[BALANCE.economy.burnoutLeaveWeeks]).toBeGreaterThan(0);
    const after = run(s, 1, STATIC).company.staff[0] as Employee;
    expect(after.crunch).toBe(false);
    expect(after.burnout).toBe(BALANCE.economy.burnoutAfterLeave);
    expect(after.leaveWeeksLeft).toBe(BALANCE.economy.burnoutLeaveWeeks - 1);
    expect(run(s, 1, STATIC).company.burn.salaries).toBe(360); // still paid
  });
});

describe('economy §8.5 coordination', () => {
  const one = (): number => rpSeries(stateWith([researcher('solo')], STATIC), 1, STATIC)[0] as number;
  const team = (n: number): Employee[] => Array.from({ length: n }, (_, i) => researcher(`r${i}`));

  it('16 unmanaged researchers produce (8/16)^coordExp of 16 individuals', () => {
    const rp16 = rpSeries(stateWith(team(16), STATIC), 1, STATIC)[0] as number;
    expect(rp16 / (16 * one())).toBeCloseTo((8 / 16) ** BALANCE.economy.coordExp, 9);
  });

  it('one skill-50 manager raises it to (15/16)^coordExp; managers produce nothing themselves', () => {
    const mgr = makeEmployee({ id: 'm', role: 'manager', salary: 380 });
    const rp = rpSeries(stateWith([...team(16), mgr], STATIC), 1, STATIC)[0] as number;
    expect(rp / (16 * one())).toBeCloseTo((15 / 16) ** BALANCE.economy.coordExp, 9);
  });

  it('teams of up to freeSpan need no manager', () => {
    const rp8 = rpSeries(stateWith(team(8), STATIC), 1, STATIC)[0] as number;
    expect(rp8 / (8 * one())).toBeCloseTo(1, 9);
  });
});

describe('economy §8.6 morale and quits', () => {
  // 5 disciplines × (15 researchers + 1 manager): coordination stays at 1, so pay drives morale.
  function org(payFrac: number): GameState {
    const staff: Employee[] = [];
    for (const d of ['hardware', 'software', 'networking', 'data', 'design'] as const) {
      for (let i = 0; i < 15; i++) {
        staff.push(researcher(`${d}-${i}`, { salary: 360 * payFrac, assignment: { kind: 'research', discipline: d } }));
      }
      staff.push(makeEmployee({ id: `${d}-mgr`, role: 'manager', salary: 380, assignment: { kind: 'research', discipline: d } }));
    }
    return stateWith(staff);
  }

  it('at 0.6× market pay morale converges below 40 and people quit within a year', () => {
    const s0 = org(0.6);
    const s = run(s0, 52);
    expect(s.company.morale.avg).toBeLessThan(40);
    const quits = s0.company.staff.length - s.company.staff.length;
    expect(quits).toBeGreaterThan(0);
    expect(s.log.some((l) => l.text.includes('quit'))).toBe(true);
    expect(s.company.winsLosses).toBeLessThan(0);
  });

  it('at 1.1× market pay nobody quits', () => {
    const s0 = org(1.1);
    const s = run(s0, 52);
    expect(s.company.staff.length).toBe(s0.company.staff.length);
    expect(s.company.morale.quitsLast13w).toBe(0);
  });

  it('the founder never quits and keeps max morale', () => {
    const s0 = game();
    const s = run(withCompany(s0, { cash: 1e9, winsLosses: -20 }), 52);
    expect(s.company.staff[0]?.isFounder).toBe(true);
    expect(s.company.staff[0]?.morale).toBe(BALANCE.economy.founder.morale);
  });
});

describe('economy §8.9 determinism, purity and candidate pools', () => {
  function script(st: GameState): Action[] {
    const c = st.company.candidates[0];
    const actions: Action[] = [];
    if (c && st.tick % 5 === 0) actions.push({ type: 'hire', candidateId: c.id, salary: c.askSalary * 0.9 });
    if (st.company.staff.length >= (BALANCE.economy.officeTiers[st.company.officeTier]?.cap ?? 0)) {
      actions.push({ type: 'moveOffice', tier: st.company.officeTier + 1 });
    }
    if (st.tick % 40 === 0) actions.push({ type: 'setCrunch', employeeIds: null, on: st.tick % 80 === 0 });
    return actions;
  }

  function frozenRun(seed: number): GameState {
    let s = deepFreeze(withCompany(game(BALANCE, seed), { cash: 1e9 }));
    const ctx = makeContext(s, TEST_DATA);
    for (let i = 0; i < 500; i++) s = deepFreeze(step(s, script(s), ctx));
    return s;
  }

  it('500 ticks on deep-frozen states with the same seed give identical company slices', () => {
    const a = frozenRun(1234);
    const b = frozenRun(1234);
    expect(a.tick).toBe(500);
    expect(a.company.staff.length).toBeGreaterThan(10);
    expect(JSON.stringify(a.company)).toBe(JSON.stringify(b.company));
    expect(JSON.stringify(frozenRun(4321).company)).not.toBe(JSON.stringify(a.company));
  });

  it('candidate pools differ across eras in size and role mix', () => {
    const gen = (era: number, count: number) =>
      generateCandidates(
        count,
        { era, tick: 0, unitSize: 1, wageIndex: 1, repAvg: 30, mods: neutralModifiers(), diff: DIFF_NORMAL, nextId: 1, names: TEST_DATA.names },
        BALANCE.economy,
        createRng(seedRngState(5)),
      ).candidates;
    expect(gen(1, BALANCE.economy.poolSize[0] as number)).toHaveLength(3);
    expect(gen(6, BALANCE.economy.poolSize[5] as number)).toHaveLength(12);
    const share = (era: number, role: string): number => gen(era, 4000).filter((c) => c.role === role).length / 4000;
    expect(share(6, 'researcher')).toBeGreaterThan(share(1, 'researcher') + 0.05);
    expect(share(6, 'designer')).toBeGreaterThan(share(1, 'designer'));
    const sample = gen(1, 50);
    expect(sample.every((c) => c.skill >= 5 && c.skill <= 95)).toBe(true);
    expect(sample.filter((c) => c.role === 'engineer').every((c) => c.specialty !== null)).toBe(true);
    expect(sample.filter((c) => c.role !== 'engineer').every((c) => c.specialty === null)).toBe(true);
    expect(sample[0]?.name).toMatch(/^\w+ \w+$/);
  });

  it('every pool in every era holds a fulfillment candidate; a garage typically sees an Ops candidate per refresh', () => {
    const FULFILL = ['ops', 'sales', 'support'];
    for (let era = 1; era <= 6; era++) {
      const size = BALANCE.economy.poolSize[era - 1] as number;
      let withOps = 0;
      for (let seed = 1; seed <= 400; seed++) {
        const pool = generateCandidates(
          size,
          { era, tick: 0, unitSize: 1, wageIndex: 1, repAvg: 30, mods: neutralModifiers(), diff: DIFF_NORMAL, nextId: 1, names: TEST_DATA.names },
          BALANCE.economy,
          createRng(seedRngState(seed)),
        ).candidates;
        expect(pool).toHaveLength(size);
        expect(pool.filter((c) => FULFILL.includes(c.role)).length).toBeGreaterThanOrEqual(BALANCE.economy.minFulfillmentCandidates);
        if (pool.some((c) => c.role === 'ops')) withOps += 1;
      }
      // Era 1 (3 candidates per refresh) is the binding case: more than half the refreshes offer Ops.
      expect(withOps / 400).toBeGreaterThan(0.5);
    }
  });

  it('a new garage can hire Ops within its first year (fulfillment roles hireable from era 1)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      let s = game(BALANCE, seed);
      let seen = s.company.candidates.some((c) => c.role === 'ops');
      const ctx = makeContext(s, TEST_DATA);
      for (let t = 0; t < 52 && !seen; t++) {
        s = step(s, [], ctx);
        seen = s.company.candidates.some((c) => c.role === 'ops');
      }
      expect(seen).toBe(true);
    }
  });

  it('a pool smaller than the minimum is all fulfillment; an empty pool stays empty', () => {
    const gen = (count: number, min: number) =>
      generateCandidates(
        count,
        { era: 1, tick: 0, unitSize: 1, wageIndex: 1, repAvg: 30, mods: neutralModifiers(), diff: DIFF_NORMAL, nextId: 1, names: TEST_DATA.names },
        { ...BALANCE.economy, minFulfillmentCandidates: min },
        createRng(seedRngState(9)),
      ).candidates;
    expect(gen(0, 1)).toHaveLength(0);
    expect(gen(2, 5).every((c) => ['ops', 'sales', 'support'].includes(c.role))).toBe(true);
  });

  it('the pool refreshes every refreshWeeks and candidates expire after candidateLifeWeeks', () => {
    const s0 = game();
    expect(s0.company.candidates).toHaveLength(3);
    const first = s0.company.candidates.map((c) => c.id);
    const s7 = run(s0, 7);
    expect(s7.company.candidates.map((c) => c.id)).toEqual(first);
    const s9 = run(s0, 9);
    expect(s9.company.candidates.some((c) => first.includes(c.id))).toBe(false);
    expect(s9.company.candidates).toHaveLength(3);
    expect(s9.company.nextCandidateRefreshTick).toBe(16);
  });
});

describe('economy §8.10 unitSize scaling', () => {
  it('forcing era 5: unitSize reaches ~12 in 100 ticks; salaries and RP scale by the same factor', () => {
    // M30 E2: the pay level ramps separately (design-m30-b.md §2); start it at era 5's level to isolate the unit size.
    const W5 = BALANCE.economy.wageIndex[4] as number;
    const s0 = stateWith([researcher('r', { salary: 360 })], STATIC, { wageIndex: W5, wageScale: W5 });
    const era5: GameState = { ...s0, world: { ...s0.world, era: 5 } };
    const t1 = run(era5, 1, STATIC);
    const t100 = run(t1, 99, STATIC);
    const u1 = t1.company.unitSize;
    const u100 = t100.company.unitSize;
    expect(Math.abs(u100 - 12) / 12).toBeLessThan(0.02);
    const e1 = t1.company.staff[0] as Employee;
    const e100 = t100.company.staff[0] as Employee;
    expect(e100.salary / e1.salary).toBeCloseTo(u100 / u1, 9);
    expect(t100.company.rpRate.hardware / t1.company.rpRate.hardware).toBeCloseTo(u100 / u1, 9);
  });

  it('salaries are re-indexed at an era change so the pay ratio (and morale) is unchanged', () => {
    // M30 E2: the pay level climbs to the era's wageIndex over wageRampWeeks (it was x1.6 at once).
    const s0 = stateWith([researcher('r', { salary: 360 })], STATIC);
    const first = 1 + 0.6 / BALANCE.economy.wageRampWeeks;
    const era2 = run({ ...s0, world: { ...s0.world, era: 2 } }, 1, STATIC);
    expect(era2.company.staff[0]?.salary).toBeCloseTo(360 * first, 9);
    expect(era2.company.burn.other).toBeCloseTo(60 * first, 9);
    const full = run(era2, BALANCE.economy.wageRampWeeks - 1, STATIC);
    expect(full.company.staff[0]?.salary).toBeCloseTo(360 * 1.6, 9);
    expect(full.company.burn.other).toBeCloseTo(60 * 1.6, 9);
  });
});

describe('staff system details', () => {
  const product: ProductState = makeProduct({ id: 'p1', name: 'Kit One' });

  it('product teams produce DP/QP and passive RP; benched staff produce nothing', () => {
    const eng = makeEmployee({ id: 'e', role: 'engineer', specialty: 'software', salary: 320, assignment: { kind: 'product', productId: 'p1' } });
    const des = makeEmployee({ id: 'd', role: 'designer', salary: 280, assignment: { kind: 'product', productId: 'p1' } });
    const bench = makeEmployee({ id: 'b', role: 'engineer', specialty: 'hardware', salary: 320, assignment: { kind: 'company' } });
    const s = { ...stateWith([eng, des, bench], STATIC), products: [product] };
    const c = run(s, 1, STATIC).company;
    const out = c.dpByProduct.p1 as number;
    expect(out).toBeGreaterThan(0);
    expect(c.qpByProduct.p1).toBeCloseTo(out, 9); // same skill/morale → same individual output
    expect(c.rpRate.software).toBeCloseTo(0.1 * out, 9);
    expect(c.rpRate.design).toBeCloseTo(0.25 * out, 9);
    expect(c.rpRate.hardware).toBe(0);
    expect(c.rpBreakdown.software).toMatchObject({ team: 0, modMult: 1 });
  });

  it('engineers research at engineerResearchEff; designers only add to design', () => {
    const r = rpSeries(stateWith([researcher('r')], STATIC), 1, STATIC)[0] as number;
    const e = rpSeries(stateWith([makeEmployee({ id: 'e', role: 'engineer', specialty: 'hardware', salary: 320 })], STATIC), 1, STATIC)[0] as number;
    expect(e / r).toBeCloseTo(BALANCE.economy.engineerResearchEff, 9);
  });

  it('company functions sum sales/marketing/support/ops output', () => {
    const staff = (['sales', 'marketing', 'support', 'ops'] as const).map((role) =>
      makeEmployee({ id: role, role, salary: BALANCE.economy.roleBaseSalary[role], assignment: { kind: 'company' } }),
    );
    const f = run(stateWith(staff, STATIC), 1, STATIC).company.functions;
    expect(f.sales).toBeGreaterThan(0);
    expect(f.marketing).toBeCloseTo(f.sales, 9);
    expect(f.support).toBeCloseTo(f.sales, 9); // raw out-units: the market turns them into capacity
    expect(f.ops).toBeCloseTo(f.sales, 9);
  });

  it('rp modifiers multiply RP; salaryCost raises the market salary (and so lowers the pay term)', () => {
    const s = stateWith([researcher('r')], STATIC);
    const boosted: GameState = {
      ...s,
      research: { ...s.research, modifiers: { ...s.research.modifiers, 'rp.hardware': 1.2, 'rp.all': 1.5 } },
    };
    const base = run(s, 1, STATIC).company;
    const mod = run(boosted, 1, STATIC).company;
    expect(mod.rpRate.hardware / base.rpRate.hardware).toBeCloseTo(1.8, 9);
    expect(mod.rpBreakdown.hardware.modMult).toBeCloseTo(1.8, 9);
    expect(marketSalary('engineer', 50, { wageIndex: 1, unitSize: 1 }, BALANCE.economy, { salaryCost: 1.25 }, DIFF_NORMAL)).toBe(400);
  });

  it('data RP gets the data-pool bonus and, from the compute era gate, the compute-shortfall throttle', () => {
    const dataResearcher = researcher('r', { assignment: { kind: 'research', discipline: 'data' } });
    const base = stateWith([dataResearcher], STATIC);
    const plain = run(base, 1, STATIC).company.rpRate.data;
    const withData = run(withCompany(base, { data: { amount: 9_000, liability: 0 } }), 1, STATIC).company;
    expect(withData.rpRate.data / plain).toBeCloseTo(1 + 0.35 * Math.log10(1 + 9_000 / 1_000), 9);
    // With a compute feature (rent/own), the shortfall throttles (held-fixes.md A1 phase 3).
    const era5 = { ...base, world: { ...base.world, era: 5 }, research: { ...base.research, unlocked: { ...base.research.unlocked, features: ['rentCompute' as const] } } };
    const short = withCompany(era5, { compute: { owned: 25, building: [], rented: 25, demand: 100, shortfall: 0, bundled: 0 } });
    const c = run(short, 1, STATIC).company;
    expect(c.compute.shortfall).toBe(50);
    expect(c.rpBreakdown.data.computeMult).toBeCloseTo(0.5, 9);
  });

  it('compute builds come online at their ready tick; rent and upkeep show up in burn', () => {
    const era4 = { ...game(), world: { ...game().world, era: 4 } };
    const s = withCompany(era4, { cash: 1e9, compute: { owned: 2, building: [{ units: 3, readyTick: 2 }], rented: 4, demand: 0, shortfall: 0, bundled: 0 } });
    const t1 = run(s, 1);
    expect(t1.company.compute.owned).toBe(2);
    const t3 = run(s, 3);
    expect(t3.company.compute.owned).toBe(5);
    expect(t3.company.compute.building).toEqual([]);
    expect(t3.company.burn.compute).toBeCloseTo(4 * 900 + 5 * 250, 9);
  });

  it('tech debt decays, reputation drifts to its anchor, wins/losses decay', () => {
    const s = withCompany(game(), { techDebt: 100, winsLosses: 10, reputation: { consumer: 80, enterprise: 0, investor: 30 } });
    const c = run(s, 1).company;
    expect(c.techDebt).toBeCloseTo(100 * (1 - 0.002), 9);
    expect(c.debtRatio).toBeCloseTo(c.techDebt / c.debtCapacity, 9);
    expect(c.reputation.consumer).toBeCloseTo(80 - 50 * 0.005, 9);
    expect(c.reputation.enterprise).toBeCloseTo(30 * 0.005, 9);
    expect(c.reputation.investor).toBe(30);
    expect(c.winsLosses).toBeCloseTo(10 * 0.97, 9);
  });

  it('skills grow toward the cap, but not while badly burned out', () => {
    const s = stateWith([researcher('a', { skill: 50 }), researcher('b', { skill: 50, burnout: 80 })]);
    const [a, b] = run(s, 1).company.staff as [Employee, Employee];
    expect(a.skill).toBeCloseTo(50 + 0.06 * 0.5, 9);
    expect(b.skill).toBe(50);
  });

  it('new-hire ramp halves output until it runs out', () => {
    const s = stateWith([researcher('r', { rampWeeksLeft: 2 })], STATIC);
    const [w1, w2, w3] = rpSeries(s, 3, STATIC) as [number, number, number];
    expect(w1 / w3).toBeCloseTo(0.5, 9);
    expect(w2 / w3).toBeCloseTo(0.5, 9);
  });
});

describe('review fixes: salary re-indexing has no drift', () => {
  it('unitSize snaps to its era target, after which salaries and asks stop changing exactly', () => {
    const s0 = stateWith([researcher('r', { salary: 360 })], STATIC);
    const era5 = run({ ...s0, world: { ...s0.world, era: 5 } }, 400, STATIC);
    expect(era5.company.unitSize).toBe(12);
    const later = run(era5, 50, STATIC);
    expect(later.company.staff[0]?.salary).toBe(era5.company.staff[0]?.salary);
    expect(later.company.wageScale).toBe(era5.company.wageScale);
  });

  it('candidate asks are stored unrounded and re-indexed by the same factor as salaries', () => {
    const s0 = game();
    expect(s0.company.candidates.some((c) => !Number.isInteger(c.askSalary))).toBe(true);
    const era2 = run({ ...s0, world: { ...s0.world, era: 2 } }, 1);
    const before = s0.company.candidates[0];
    const after = era2.company.candidates.find((c) => c.id === before?.id);
    // M30 E2: one week into the pay-level ramp (design-m30-b.md §2).
    expect(after?.askSalary).toBeCloseTo((before?.askSalary ?? 0) * (1 + 0.6 / BALANCE.economy.wageRampWeeks), 9);
  });
});
