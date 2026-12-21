// M28 chunk A (docs/specs/held-fixes.md §6 tests 1–5): compute before it can be bought, the target-segment
// fallback, the researcher default, coordination seats and the standing staff policies.
import { describe, expect, it } from 'vitest';
import { botById } from '../../tools/balance/bots/registry';
import { deriveSeed } from '../../tools/balance/seeds';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyAction } from './actions';
import { computeThrottle, computeThrottleText } from './capacityExplain';
import { makeContext } from './context';
import { createGame } from './create';
import { coordMultOf, defaultAssignment, hireFee, marketSalary, researchFocus, rosterSeatWeights, seatWeight, seatWeights, vacanciesAfterQuit } from './economy';
import { createRng, seedRngState } from './rng';
import { INITIAL_CURSOR, RAW_CODE, Reader, encodeAction, readBody, readHeader } from './replay/codec';
import { fmtMoney } from './figures';
import { applySaveDefaults } from './saveDefaults';
import { diffModsOf, quitRisk, staffRows } from './selectors';
import { rehirePreview } from './staffImpact';
import { researchSystem } from './systems/research';
import { staffSystem } from './systems/staff';
import { step } from './tick';
import {
  MARKET_DATA,
  TEST_DATA,
  liveProduct,
  makeEmployee,
  makeProduct,
  marketGame,
  productById,
  runMarket,
  runTicks,
  segEra,
  withCompany,
  useNeutralNormalDifficulty,
} from './test-utils';
import type { Balance, Candidate, Employee, GameData, GameState, Rng, TechNode } from './types';

useNeutralNormalDifficulty();

const E = BALANCE.economy;
const SIX = <T>(v: T): [T, T, T, T, T, T] => [v, v, v, v, v, v];

/** A hosted subscription service (computePerKUser 1) in the fixture content. */
const svc = (over: Partial<Parameters<typeof liveProduct>[0]> = {}) =>
  liveProduct({ id: 'svc', name: 'Svc', categoryId: 'svc', componentIds: ['core1'], price: 20, businessModel: 'subscription', targetSegmentId: 'home', ...over });

function inEra(s: GameState, era: number, features: ('rentCompute' | 'ownCompute')[] = []): GameState {
  return {
    ...s,
    world: { ...s.world, era },
    research: { ...s.research, unlocked: { ...s.research.unlocked, features } },
  };
}

/** Unlimited founder capacity, so the full pipeline (whose staff step resets functions) never caps fulfillment. */
const OPEN: Balance = { ...BALANCE, market: { ...BALANCE.market, founderCap: 1e9 } };

/** Runs the full pipeline (staff → … → market → finance) `n` times on `data`. */
function steps(s: GameState, n: number, data: GameData, balance: Balance = OPEN): GameState {
  return runTicks(s, n, makeContext(s, data, balance));
}

// --- 1. A1 compute ----------------------------------------------------------------------------------------------

describe('A1: no compute before it can be bought', () => {
  it('web-1995 (seed 44, Hard, era 3): the hosted portal and a security-suite subscription keep selling', () => {
    let s = createGame({ seed: 44, difficulty: 'hard', scenarioId: 'web-1995' });
    expect(s.world.era).toBe(3);
    const template = s.products[0] as GameState['products'][number];
    const suite = { ...template, id: 'prod-suite', name: 'Suite', categoryId: 'security_suite', componentIds: [], businessModel: 'subscription' as const, targetSegmentId: 'smb', price: 60, platformId: null };
    s = { ...s, products: [...s.products, suite], research: { ...s.research, unlocked: { ...s.research.unlocked, businessModels: [...s.research.unlocked.businessModels, 'subscription'] } } };
    s = runTicks(s, 8, makeContext(s));
    const portal = s.products.find((p) => p.name === 'Webgate Portal');
    const sec = s.products.find((p) => p.id === 'prod-suite');
    // Under the M27 rules the portal's fill fell to 0 from the second week (100% compute shortfall in era 3).
    expect(portal?.last.fill).toBeGreaterThan(0);
    expect(portal?.last.revenue).toBeGreaterThan(0);
    expect(sec?.last.fill).toBeGreaterThan(0);
    expect(sec?.last.revenue).toBeGreaterThan(0);
    expect(s.company.compute).toMatchObject({ demand: 0, shortfall: 0, bundled: 0 });
  });

  it('E < computeUnlockEra: demand 0, shortfall 0, no alert, no compute bill', () => {
    const s = steps(inEra(marketGame(MARKET_DATA, [svc()]), 3), 3, MARKET_DATA);
    expect(s.company.compute.demand).toBe(0);
    expect(s.company.compute.shortfall).toBe(0);
    expect(s.company.compute.bundled).toBe(0);
    expect(s.company.burn.compute).toBe(0);
    expect(productById(s, 'svc').last.fill).toBe(1);
    expect(computeThrottleText(computeThrottle(s, MARKET_DATA))).toBeNull();
  });

  it('E = 4 without a feature: bundled = demand (all served), billed at 1.5× rent, fill not capped', () => {
    const s0 = inEra(marketGame(MARKET_DATA, [svc()]), 4);
    const s1 = steps(s0, 1, MARKET_DATA);
    const c1 = s1.company.compute;
    expect(c1.demand).toBeGreaterThan(1);
    expect(c1.bundled).toBeCloseTo(c1.demand, 9); // unlimited fulfillment: everything desired is served
    expect(c1.shortfall).toBe(0);
    const s2 = steps(s1, 1, MARKET_DATA);
    // This week's burn bills last week's bundled compute.
    expect(s2.company.burn.compute).toBeCloseTo(c1.bundled * 900 * E.computeBundledMult, 6);
    expect(E.computeBundledMult).toBe(1.5);
    expect(productById(s2, 'svc').last.fill).toBe(1);
    expect(computeThrottleText(computeThrottle(s2, MARKET_DATA))).toBeNull();
    const t = computeThrottle(s2, MARKET_DATA);
    expect(t.bundled).toBeCloseTo(s2.company.compute.bundled, 9);
  });

  it('bundled compute is what was served: a support-starved service only pays for the users it can serve', () => {
    const s0 = withCompany(inEra(marketGame(MARKET_DATA, [svc()]), 4), { functions: { ops: 0, sales: 0, support: 0, marketing: 0 } });
    // M39 C: the support gate (service off) is what starves fill here.
    const s1 = steps(s0, 1, MARKET_DATA, { ...BALANCE, market: { ...BALANCE.market, founderCap: 0.001, service: { ...BALANCE.market.service, enabled: false } } });
    expect(s1.company.compute.demand).toBeGreaterThan(1);
    const p = productById(s1, 'svc');
    expect(p.last.fill).toBeLessThan(0.5);
    expect(s1.company.compute.bundled).toBeCloseTo(s1.company.compute.demand * p.last.fill, 6);
  });

  it('on the feature unlock tick: rented = ceil(bundled), bundled 0, and the next week is not throttled', () => {
    const cloud: TechNode = {
      id: 'cloud', name: 'Cloud', discipline: 'networking', era: 1, type: 'tech', baseCost: 1, prereqs: { all: [], any: [], era: 1 },
      doctrineGroup: null, effects: [{ kind: 'unlockFeature', feature: 'rentCompute' }], moonshot: null, starting: false, flavor: '',
    };
    const data: GameData = { ...MARKET_DATA, techTree: [cloud] };
    let s = inEra(marketGame(data, [svc()]), 4);
    s = steps(s, 2, data);
    const bundled = s.company.compute.bundled;
    expect(bundled).toBeGreaterThan(1);
    // Fully paid for: completes on this research step.
    s = { ...s, research: { ...s.research, queue: ['cloud'], progress: { cloud: 1e9 } } };
    const r = researchSystem(s, makeContext(s, data));
    expect(r.research.owned.cloud).toBe(s.tick);
    expect(r.company.compute.rented).toBe(Math.ceil(bundled));
    expect(r.company.compute.bundled).toBe(0);
    // Through the full pipeline: unlock, then a week with the feature: fill 1.
    let full = s;
    full = steps(full, 1, data);
    expect(full.research.owned.cloud).toBeDefined();
    expect(full.company.compute.rented).toBe(Math.ceil(bundled));
    const next = steps(full, 1, data);
    expect(productById(next, 'svc').last.fill).toBeCloseTo(1, 2);
  });

  it('handoff with fill < 1 (support-starved): rented covers 1.5× what was served (the bundle\'s money, M29 D1), so the served users are not throttled', () => {
    const cloud: TechNode = {
      id: 'cloud', name: 'Cloud', discipline: 'networking', era: 1, type: 'tech', baseCost: 1, prereqs: { all: [], any: [], era: 1 },
      doctrineGroup: null, effects: [{ kind: 'unlockFeature', feature: 'rentCompute' }], moonshot: null, starting: false, flavor: '',
    };
    const data: GameData = { ...MARKET_DATA, techTree: [cloud] };
    // M39 C: support starvation needs the support gate (service.enabled false); with service on support never caps fill.
    const STARVED: Balance = { ...BALANCE, market: { ...BALANCE.market, founderCap: 0.2, service: { ...BALANCE.market.service, enabled: false } } };
    let s = withCompany(inEra(marketGame(data, [svc()]), 4), { functions: { ops: 0, sales: 0, support: 0, marketing: 0 } });
    s = steps(s, 2, data, STARVED);
    const c = s.company.compute;
    const fill = productById(s, 'svc').last.fill;
    expect(fill).toBeLessThan(0.5);
    expect(c.bundled).toBeLessThan(c.demand);
    s = { ...s, research: { ...s.research, queue: ['cloud'], progress: { cloud: 1e9 } } };
    const r = researchSystem(s, makeContext(s, data, STARVED));
    expect(r.company.compute.rented).toBe(Math.ceil(c.bundled * E.computeBundledMult));
    expect(r.company.compute.bundled).toBe(0);
    // Full pipeline: the unlock week, then the week after: fill not cut below the starved fill.
    const unlock = steps(s, 1, data, STARVED);
    expect(unlock.research.owned.cloud).toBeDefined();
    const after = steps(unlock, 1, data, STARVED);
    expect(productById(after, 'svc').last.fill).toBeGreaterThan(0.9 * productById(unlock, 'svc').last.fill);
  });

  it('a feature acquired outside research hands the bundled compute over in the staff step', () => {
    let s = steps(inEra(marketGame(MARKET_DATA, [svc()]), 4), 2, MARKET_DATA);
    const bundled = s.company.compute.bundled;
    s = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, features: ['ownCompute'] } } };
    const out = staffSystem(s, makeContext(s, MARKET_DATA));
    expect(out.company.compute.rented).toBe(Math.ceil(bundled));
    expect(out.company.compute.bundled).toBe(0);
    expect(out.company.compute.shortfall).toBe(Math.max(0, s.company.compute.demand - Math.ceil(bundled)));
  });

  it('with the feature and nothing rented: the M27 throttle', () => {
    let s = inEra(marketGame(MARKET_DATA, [svc()]), 5, ['rentCompute']);
    s = steps(s, 2, MARKET_DATA);
    expect(s.company.compute.bundled).toBe(0);
    expect(s.company.compute.shortfall).toBeGreaterThan(0);
    expect(productById(s, 'svc').last.fill).toBe(0); // nothing owned or rented: 100% short
    expect(computeThrottleText(computeThrottle(s, MARKET_DATA))).toMatch(/^Compute is \d+% short, throttling Svc/);
  });

  it('chunk D round 2: a unit-sale installed base draws deviceComputeMult × its need from era 4, billed, never throttled', () => {
    const data: GameData = {
      ...MARKET_DATA,
      categories: MARKET_DATA.categories.map((c) => (c.id === 'kit' ? { ...c, computePerKUser: 0.5 } : c)),
    };
    const kit = () => liveProduct({ id: 'kit', installedBase: 1e6 });
    const K = BALANCE.market;
    // Before computeUnlockEra: nothing.
    const e3 = steps(inEra(marketGame(data, [kit()]), 3), 2, data);
    expect(e3.company.compute.demand).toBe(0);
    // With the feature and nothing rented: the installed base asks for compute, the hosted-only throttle leaves the
    // device's fill alone (same as with the knob at 0).
    const run = (mult: number, era: number, f: ('rentCompute' | 'ownCompute')[]) => {
      const b: Balance = { ...OPEN, market: { ...OPEN.market, deviceComputeMult: mult } };
      return steps(inEra(marketGame(data, [kit()]), era, f), 2, data, b);
    };
    const on = run(K.deviceComputeMult, 5, ['rentCompute']);
    const off = run(0, 5, ['rentCompute']);
    const p = productById(on, 'kit');
    expect(p.last.computeDemand).toBeCloseTo((p.installedBase / K.usersPerK) * 0.5 * K.deviceComputeMult, 6);
    expect(on.company.compute.demand).toBeCloseTo(p.last.computeDemand, 6);
    expect(on.company.compute.shortfall).toBeGreaterThan(0);
    expect(p.last.fill).toBeGreaterThan(0);
    expect(p.last.fill).toBe(productById(off, 'kit').last.fill);
    expect(p.last.units).toBe(productById(off, 'kit').last.units);
    expect(off.company.compute.demand).toBe(0);
    // Era 4 without a feature: all of it is served and bundled, so it is billed at computeBundledMult × rent.
    const e4 = run(K.deviceComputeMult, 4, []);
    expect(e4.company.compute.bundled).toBeCloseTo(e4.company.compute.demand, 9);
    expect(e4.company.compute.bundled).toBeGreaterThan(0);
    const next = steps(e4, 1, data, { ...OPEN, market: { ...OPEN.market, deviceComputeMult: K.deviceComputeMult } });
    expect(next.company.burn.compute).toBeCloseTo(e4.company.compute.bundled * 900 * E.computeBundledMult, 6);
  });
});

// --- 2. A2 target-segment fallback ------------------------------------------------------------------------------

describe('A2: target-segment fallback', () => {
  /** 'home' drops svc from its mix (era drift); 'biz' still buys it. */
  const drifted: GameData = {
    ...MARKET_DATA,
    segments: [
      { id: 'home', name: 'Home', requiresUnlock: false, eras: SIX(segEra({ categoryMix: { kit: 1 } })) },
      { id: 'biz', name: 'Business', requiresUnlock: false, eras: SIX(segEra({ categoryMix: { svc: 1 }, brandTrack: 'enterprise' })) },
    ],
  };

  it('target no longer buys the category: targetShare = share where it sells most; shareEma follows; a hit can fire', () => {
    const s0 = marketGame(drifted, [svc({ awareness: 1, users: 0 })]);
    const lowBar: Balance = { ...BALANCE, market: { ...BALANCE.market, winShare: 0.1 } };
    const s = runMarket(s0, 40, drifted, lowBar);
    const p = productById(s, 'svc');
    const bizShare = p.last.shareBySegment.biz ?? 0;
    expect(bizShare).toBeGreaterThan(0);
    expect(p.last.targetSegmentId).toBe('biz');
    expect(p.last.targetShare).toBe(bizShare);
    expect(p.shareEma).toBeGreaterThan(0.5 * bizShare);
    // Alone in its pool it leads it: the hit fires (the M27 rules never saw it: target share 0).
    expect(bizShare).toBeGreaterThan(lowBar.market.winShare);
    expect(p.wonShare).toBe(true);
  });

  it('target still valid: identical to the target pool share (M27 behaviour)', () => {
    const s = runMarket(marketGame(MARKET_DATA, [svc()]), 5, MARKET_DATA);
    const p = productById(s, 'svc');
    expect(p.last.targetSegmentId).toBe('home');
    expect(p.last.targetShare).toBe(p.last.shareBySegment.home ?? 0);
  });

  it('a product selling nowhere: none, share 0', () => {
    const nowhere: GameData = { ...drifted, segments: [drifted.segments[0] as GameData['segments'][number]] };
    const s = runMarket(marketGame(nowhere, [svc()]), 2, nowhere);
    const p = productById(s, 'svc');
    expect(p.last.targetSegmentId).toBeNull();
    expect(p.last.targetShare).toBe(0);
  });

  it('save defaults fill the effective target from the stored one', () => {
    const p = makeProduct({ id: 'p', targetSegmentId: 'home', stage: 'growth' });
    const last = { ...p.last, shareBySegment: { home: 0.3 } } as Record<string, unknown>;
    delete last.targetShare;
    delete last.targetSegmentId;
    const s = createGame({ seed: 1, difficulty: 'normal' }, TEST_DATA);
    const save = JSON.parse(JSON.stringify({ ...s, products: [{ ...p, last }] })) as Record<string, unknown>;
    const out = applySaveDefaults(save) as unknown as GameState;
    expect(out.products[0]?.last.targetSegmentId).toBe('home');
    expect(out.products[0]?.last.targetShare).toBe(0.3);
  });
});

// --- 3. A3 researcher default -----------------------------------------------------------------------------------

describe('A3: researcher default', () => {
  const node = (id: string, discipline: TechNode['discipline']): TechNode => ({
    id, name: id, discipline, era: 1, type: 'tech', baseCost: 30, prereqs: { all: [], any: [], era: 1 },
    doctrineGroup: null, effects: [], moonshot: null, starting: false, flavor: '',
  });
  const data: GameData = { ...MARKET_DATA, techTree: [node('s1', 'software'), node('s2', 'software'), node('s3', 'software'), node('h1', 'hardware')] };
  const fc = (s: GameState) => ({ state: s, data, balance: BALANCE, diff: makeContext(s, data).diff });

  it('3 Software items and 1 Hardware item, nobody on Software: a hired researcher goes to Software', () => {
    const s0 = marketGame(data);
    const s = { ...s0, research: { ...s0.research, queue: ['s1', 'h1', 's2', 's3'] }, company: { ...s0.company, rpRate: { ...s0.company.rpRate, hardware: 5, software: 0 } } };
    expect(researchFocus(fc(s))).toMatchObject({ discipline: 'software', reason: 'queue' });
    expect(defaultAssignment('researcher', null, E, fc(s))).toEqual({ kind: 'research', discipline: 'software' });
    // Two calls on the same state agree.
    expect(researchFocus(fc(s))).toEqual(researchFocus(fc(s)));
    // The hire action uses it.
    const cand: Candidate = { id: 'cand-r', name: 'R', role: 'researcher', skill: 50, specialty: null, askSalary: 360, expiresTick: 99 };
    const withCand = withCompany(s, { cash: 1e6, candidates: [cand] });
    const hired = applyAction(withCand, { type: 'hire', candidateId: 'cand-r', salary: 360 }, makeContext(withCand, data));
    expect(hired.error).toBeNull();
    expect(hired.state.company.staff.at(-1)?.assignment).toEqual({ kind: 'research', discipline: 'software' });
  });

  it('banked RP covering the queue does not count', () => {
    const s0 = marketGame(data);
    const s = { ...s0, research: { ...s0.research, queue: ['s1', 'h1'], banks: { ...s0.research.banks, software: 1e9 } } };
    expect(researchFocus(fc(s)).discipline).toBe('hardware');
  });

  it('empty queue with a top SaaS (service) product: Networking; no products: defaultResearchFocus', () => {
    const top = svc({ last: { ...svc().last, revenue: 1000 } });
    const kit = liveProduct({ id: 'kit', last: { ...liveProduct({ id: 'x' }).last, revenue: 10 } });
    expect(researchFocus(fc(marketGame(data, [kit, top])))).toMatchObject({ discipline: 'networking', reason: 'product' });
    expect(researchFocus(fc(marketGame(data, [])))).toMatchObject({ discipline: E.defaultResearchFocus, reason: 'default' });
    // Only a product in development: its kind.
    const dev = makeProduct({ id: 'd', categoryId: 'kit', stage: 'development' });
    expect(researchFocus(fc(marketGame(data, [dev]))).discipline).toBe('hardware');
  });

  it('a specialist engineer researches their specialty; designers Design; without a state, the M27 default', () => {
    const s = marketGame(data);
    expect(defaultAssignment('engineer', 'networking', E, fc(s))).toEqual({ kind: 'research', discipline: 'networking' });
    expect(defaultAssignment('designer', null, E, fc(s))).toEqual({ kind: 'research', discipline: 'design' });
    expect(defaultAssignment('researcher', null, E)).toEqual({ kind: 'research', discipline: E.defaultResearchFocus });
  });
});

// --- 4. A4 seats ------------------------------------------------------------------------------------------------

/** The M27 team total: Σ v × min(1, c/n)^x. */
const oldTotal = (vs: number[], c: number): number => vs.reduce((t, v) => t + v, 0) * coordMultOf(c, vs.length, E);
/** Seated total: values sorted descending, Σ v_(k) w_k. */
const seatTotal = (vs: number[], c: number): number => {
  const w = seatWeights(c, vs.length, E);
  return [...vs].sort((a, b) => b - a).reduce((t, v, k) => t + v * (w[k] as number), 0);
};

function lcg(seed: number): Rng {
  return createRng(seedRngState(seed));
}

describe('A4: coordination seats', () => {
  it('a uniform team equals the M27 total, inside and past the span', () => {
    for (const c of [8, 8.5, 15, 22.3]) {
      for (const n of [1, 5, 8, 9, 20, 40, 120]) {
        const vs = Array.from({ length: n }, () => 1.7);
        expect(Math.abs(seatTotal(vs, c) - oldTotal(vs, c))).toBeLessThan(1e-12 * Math.max(1, oldTotal(vs, c)));
      }
    }
    // Inside the span every seat is worth exactly 1.
    expect(seatWeights(8, 8, E)).toEqual(Array(8).fill(1));
    expect(seatWeight(8, 9, E)).toBeLessThan(1);
  });

  it('1,000 random mixed teams: removing any one member never raises the total; mixed ≥ the M27 total', () => {
    const rng = lcg(42);
    for (let t = 0; t < 1000; t++) {
      const n = rng.int(1, 30);
      const c = 8 + rng.next() * 14 * rng.int(0, 2);
      const vs = Array.from({ length: n }, () => (rng.chance(0.3) ? 0.5 : 1) * (0.2 + rng.next() * 2));
      const total = seatTotal(vs, c);
      expect(total).toBeGreaterThanOrEqual(oldTotal(vs, c) - 1e-9);
      for (let j = 0; j < n; j++) {
        const rest = vs.filter((_, i) => i !== j);
        expect(seatTotal(rest, c)).toBeLessThanOrEqual(total + 1e-9);
      }
    }
  });

  it('the staff system routes v × seat (best first); staffRows agree with the system', () => {
    // 12 hardware researchers, no manager (span 8): skills 30..85.
    const staff: Employee[] = Array.from({ length: 12 }, (_, i) => makeEmployee({ id: `r${String(i)}`, skill: 30 + 5 * i, morale: 70 }));
    const STATIC: Balance = { ...BALANCE, economy: { ...BALANCE.economy, moraleLerp: 0, skillGrowth: 0, quitBase: 0, burnoutQuit: 0 } };
    const s0 = withCompany(createGame({ seed: 7, difficulty: 'normal' }, TEST_DATA, STATIC), { staff, cash: 1e9 });
    const s1 = staffSystem(s0, makeContext(s0, TEST_DATA, STATIC));
    const rows = staffRows(s1, STATIC).filter((r) => r.rpDiscipline === 'hardware');
    const sum = rows.reduce((t, r) => t + r.rpPerWeek, 0);
    expect(sum).toBeCloseTo(s1.company.rpRate.hardware, 9);
    // The best researcher sits in seat 1 (weight 1), the worst in seat 12.
    const best = rows.find((r) => r.id === 'r11');
    const worst = rows.find((r) => r.id === 'r0');
    expect(best?.seat).toBe(1);
    expect(worst?.seat).toBeCloseTo(seatWeight(E.freeSpan, 12, E), 12);
    // rosterSeatWeights: v = 0 gets no seat.
    expect(rosterSeatWeights(s1.company.staff, s1.company.staff.map(() => 0), 0, E).every((w) => w === 0)).toBe(true);
  });

  it('firing the weakest member of an over-span team never raises its RP (M27: it did)', () => {
    const mk = (id: string, skill: number, role: Employee['role'] = 'engineer'): Employee =>
      makeEmployee({ id, role, specialty: role === 'engineer' ? 'hardware' : null, skill, morale: 70 });
    const staff = [...Array.from({ length: 20 }, (_, i) => mk(`e${String(i)}`, 60)), mk('weak', 20, 'engineer')];
    const s0 = withCompany(createGame({ seed: 7, difficulty: 'normal' }, TEST_DATA), { staff, cash: 1e9 });
    const rp = (s: GameState): number => staffRows(s).reduce((t, r) => t + (r.rpDiscipline === 'hardware' ? r.rpPerWeek : 0), 0);
    const without = withCompany(s0, { staff: staff.filter((e) => e.id !== 'weak') });
    expect(rp(without)).toBeLessThanOrEqual(rp(s0));
  });
});

// --- 5. A5 standing policies ------------------------------------------------------------------------------------

describe('A5: standing pay and rehire policies', () => {
  const STATIC: Balance = { ...BALANCE, economy: { ...BALANCE.economy, moraleLerp: 0, skillGrowth: 0, quitBase: 0, burnoutQuit: 0 } };
  const base = (staff: Employee[], balance: Balance = STATIC): GameState =>
    withCompany(createGame({ seed: 7, difficulty: 'normal' }, TEST_DATA, balance), { staff, cash: 1e7, officeTier: 2 });
  const mktOf = (s: GameState, e: Employee): number => marketSalary(e.role, e.skill, s.company, STATIC.economy, s.research.modifiers, makeContext(s, TEST_DATA, STATIC).diff);

  it('setStaffPolicy validates its inputs and round-trips through the replay codec', () => {
    const s = base([]);
    const ctx = makeContext(s, TEST_DATA, STATIC);
    expect(applyAction(s, { type: 'setStaffPolicy', payFloor: 0.5, rehire: false }, ctx).error).toMatch(/pay floor/);
    expect(applyAction(s, { type: 'setStaffPolicy', payFloor: 1, rehire: 'yes' as unknown as boolean }, ctx).error).toMatch(/Rehire/);
    const ok = applyAction(s, { type: 'setStaffPolicy', payFloor: 1.05, rehire: true }, ctx);
    expect(ok.error).toBeNull();
    expect(ok.state.company.policies).toEqual({ payFloor: 1.05, rehire: true });
    expect(ok.state.company.cash).toBe(s.company.cash);
    for (const action of [{ type: 'setStaffPolicy', payFloor: 1.05, rehire: true }, { type: 'setStaffPolicy', payFloor: null, rehire: false }] as const) {
      const enc = encodeAction(s, action, INITIAL_CURSOR, ctx);
      expect(enc.action).toEqual(action);
      const r = new Reader(enc.text);
      const cursor = { ...INITIAL_CURSOR };
      const { code } = readHeader(r, cursor);
      expect(code).not.toBe(RAW_CODE); // schema-coded, not the raw fallback
      expect(readBody(r, code, s, cursor, ctx)).toEqual(action);
    }
  });

  it('payFloor 1.0: a 0.9× employee is raised to ceil(1.02 × mkt) once; nothing inside the cooldown; never a cut', () => {
    const e = makeEmployee({ id: 'e', role: 'engineer', specialty: 'hardware', skill: 50 });
    const rich = makeEmployee({ id: 'rich', role: 'engineer', specialty: 'hardware', skill: 50, salary: 1000 });
    let s = base([e, rich]);
    const mkt = mktOf(s, e);
    s = withCompany(s, { staff: [{ ...e, salary: 0.9 * mkt }, rich], policies: { payFloor: 1, rehire: false } });
    const ctx = makeContext(s, TEST_DATA, STATIC);
    const s1 = staffSystem(s, ctx);
    const e1 = s1.company.staff.find((x) => x.id === 'e') as Employee;
    expect(e1.salary).toBe(Math.ceil(1 * mkt * 1.02));
    expect(e1.lastSalaryChangeTick).toBe(s.tick);
    expect(e1.loyalty).toBeGreaterThan(e.loyalty);
    expect(s1.company.staff.find((x) => x.id === 'rich')?.salary).toBe(1000);
    expect(s1.log.at(-1)?.text).toMatch(/^Pay policy: 1 raise \(\+\$[\d.]+k?\/wk\)\.$/);
    // Inside the cooldown: no change even if pushed below the floor again.
    const again = staffSystem(withCompany({ ...s1, tick: s.tick + 5 }, { staff: s1.company.staff.map((x) => (x.id === 'e' ? { ...x, salary: 0.5 * mkt } : x)) }), ctx);
    expect(again.company.staff.find((x) => x.id === 'e')?.salary).toBe(0.5 * mkt);
  });

  it('rehirePreview: expected refills = Σ weekly quit chances, fees = Σ pQuit × hireFee(salary); none without quit risk', () => {
    const risky: Balance = { ...STATIC, economy: { ...STATIC.economy, quitBase: 0.05 } };
    const a = makeEmployee({ id: 'a', role: 'engineer', specialty: 'hardware', skill: 50, morale: 0, loyalty: 0, salary: 800 });
    const b = makeEmployee({ id: 'b', role: 'designer', skill: 50, morale: 10, loyalty: 20, salary: 500 });
    const s = base([a, b], risky);
    const p = rehirePreview(s, { data: TEST_DATA, balance: risky, diff: diffModsOf(s, DIFFICULTY) });
    const risk = quitRisk(s, risky, DIFFICULTY);
    expect(p.refillsPerWeek).toBeGreaterThan(0);
    expect(p.refillsPerWeek).toBeCloseTo(risk.expectedPerWeek, 12);
    const fee = (e: Employee): number => hireFee(e.salary, risky.economy, s.research.modifiers);
    const pq = (id: string): number => risk.employees.find((x) => x.employeeId === id)?.pQuit ?? 0;
    expect(p.feesPerWeek).toBeCloseTo(pq('a') * fee(a) + pq('b') * fee(b), 9);
    expect(p.maxPayRatio).toBe(E.policies.rehireMaxPayRatio);
    const calm = base([{ ...a, morale: 100, loyalty: 100 }]);
    expect(rehirePreview(calm, { data: TEST_DATA, balance: STATIC, diff: diffModsOf(calm, DIFFICULTY) })).toMatchObject({ refillsPerWeek: 0, feesPerWeek: 0 });
  });

  it('a raise to someone who then quits is not counted in the pay-policy line, and the RNG stream is unchanged', () => {
    const always: Balance = { ...STATIC, economy: { ...STATIC.economy, quitBase: 1, loyaltyQuitDiv: 1e9 } };
    const quitter = makeEmployee({ id: 'q', role: 'engineer', specialty: 'hardware', skill: 50, morale: 0, loyalty: 0 });
    // On leave: no quit roll, but still raised by the policy.
    const stayer = makeEmployee({ id: 'st', role: 'engineer', specialty: 'hardware', skill: 50, leaveWeeksLeft: 5 });
    const s0 = base([quitter, stayer], always);
    const mkt = mktOf(s0, quitter);
    const low = (e: Employee): Employee => ({ ...e, salary: 0.9 * mkt });
    const on = withCompany(s0, { staff: [low(quitter), low(stayer)], policies: { payFloor: 1, rehire: false } });
    const off = withCompany(on, { policies: { payFloor: null, rehire: false } });
    const ctx = makeContext(on, TEST_DATA, always);
    const a = staffSystem(on, ctx);
    const b = staffSystem(off, ctx);
    expect(a.company.staff.map((x) => x.id)).toEqual(['st']);
    const raised = Math.ceil(mkt * 1.02);
    expect(a.company.staff[0]?.salary).toBe(raised);
    const line = a.log.find((l) => l.text.startsWith('Pay policy:'));
    expect(line?.text).toBe(`Pay policy: 1 raise (+${fmtMoney(raised - 0.9 * mkt)}/wk).`);
    expect(a.rng).toEqual(b.rng);
  });

  it('quit with rehire on: filled the same week by the top-skill candidate within ratio and runway, same assignment, no extra RNG draw', () => {
    const quitter = makeEmployee({ id: 'q', role: 'engineer', specialty: 'software', skill: 50, morale: 0, loyalty: 0, assignment: { kind: 'research', discipline: 'software' } });
    const always: Balance = { ...STATIC, economy: { ...STATIC.economy, quitBase: 1, loyaltyQuitDiv: 1e9 } };
    const s0 = base([quitter], always);
    const mkt = (skill: number): number => marketSalary('engineer', skill, { wageIndex: 1, unitSize: 1 }, always.economy, s0.research.modifiers, makeContext(s0, TEST_DATA, always).diff);
    const cands: Candidate[] = [
      { id: 'cand-a', name: 'A', role: 'engineer', skill: 70, specialty: 'hardware', askSalary: mkt(70) * 1.1, expiresTick: 99 },
      { id: 'cand-b', name: 'B', role: 'engineer', skill: 90, specialty: 'hardware', askSalary: mkt(90) * 1.3, expiresTick: 99 }, // asks too much
      { id: 'cand-c', name: 'C', role: 'designer', skill: 95, specialty: null, askSalary: 100, expiresTick: 99 },
    ];
    const on = withCompany(s0, { candidates: cands, nextCandidateRefreshTick: 1e9, policies: { payFloor: null, rehire: true } });
    const off = withCompany(on, { policies: { payFloor: null, rehire: false } });
    const ctx = makeContext(on, TEST_DATA, always);
    const a = step(on, [], ctx);
    const b = step(off, [], ctx);
    expect(b.company.staff.some((x) => x.id === 'q')).toBe(false);
    const hire = a.company.staff.find((x) => x.name === 'A');
    expect(hire).toBeDefined();
    expect(hire?.assignment).toEqual({ kind: 'research', discipline: 'software' });
    expect(hire?.salary).toBe(Math.round(mkt(70) * 1.1));
    expect(a.company.vacancies).toEqual([]);
    // No RNG drawn for the rehire: the stream is identical with the policy off.
    expect(a.rng).toEqual(b.rng);
    expect(a.log.some((l) => /^Auto-rehire: hired A \(engineer\)/.test(l.text))).toBe(true);
  });

  it('office full: the vacancy waits, then is dropped after rehireWaitWeeks', () => {
    const P = E.policies;
    const cand: Candidate = { id: 'cand-a', name: 'A', role: 'engineer', skill: 60, specialty: 'hardware', askSalary: 300, expiresTick: 1e9 };
    const staff = Array.from({ length: 4 }, (_, i) => makeEmployee({ id: `e${String(i)}`, role: 'engineer', specialty: 'hardware' }));
    let s = withCompany(base(staff), {
      officeTier: 0,
      candidates: [cand],
      nextCandidateRefreshTick: 1e9,
      policies: { payFloor: null, rehire: true },
      vacancies: [{ role: 'engineer', assignment: { kind: 'research', discipline: 'hardware' }, salary: 300, tick: 0 }],
    });
    const ctx = makeContext(s, TEST_DATA, STATIC);
    s = staffSystem(s, ctx);
    expect(s.company.vacancies).toHaveLength(1);
    s = staffSystem({ ...s, tick: P.rehireWaitWeeks - 1 }, ctx);
    expect(s.company.vacancies).toHaveLength(1);
    s = staffSystem({ ...s, tick: P.rehireWaitWeeks }, ctx);
    expect(s.company.vacancies).toHaveLength(0);
    expect(s.log.at(-1)?.text).toMatch(/vacancy was dropped/);
    expect(s.company.staff).toHaveLength(4);
  });

  it('runway test: no rehire that would leave a loss-making company with less than rehireRunwayWeeks of cash', () => {
    const cand: Candidate = { id: 'cand-a', name: 'A', role: 'engineer', skill: 60, specialty: 'hardware', askSalary: 300, expiresTick: 1e9 };
    const s0 = withCompany(base([]), {
      cash: 2_000,
      candidates: [cand],
      nextCandidateRefreshTick: 1e9,
      policies: { payFloor: null, rehire: true },
      vacancies: [{ role: 'engineer', assignment: { kind: 'company' }, salary: 300, tick: 0 }],
    });
    const out = staffSystem(s0, makeContext(s0, TEST_DATA, STATIC));
    expect(out.company.staff).toHaveLength(0);
    expect(out.company.vacancies).toHaveLength(1);
  });

  it('turning rehire off drops the vacancies; firing never creates one', () => {
    const e = makeEmployee({ id: 'e', role: 'engineer', specialty: 'hardware' });
    let s = withCompany(base([e]), { policies: { payFloor: null, rehire: true } });
    const ctx = makeContext(s, TEST_DATA, STATIC);
    s = applyAction(s, { type: 'fire', employeeId: 'e' }, ctx).state;
    expect(s.company.vacancies).toEqual([]);
    s = withCompany(s, { vacancies: [{ role: 'engineer', assignment: { kind: 'company' }, salary: 1, tick: 0 }] });
    s = applyAction(s, { type: 'setStaffPolicy', payFloor: null, rehire: false }, ctx).state;
    expect(s.company.vacancies).toEqual([]);
  });

  it('vacanciesAfterQuit appends only with rehire on (shared with event-driven quits)', () => {
    const leaver = { role: 'engineer' as const, assignment: { kind: 'company' as const }, salary: 500 };
    const off = vacanciesAfterQuit({ policies: { payFloor: null, rehire: false }, vacancies: [] }, leaver, 7);
    expect(off).toEqual([]);
    const on = vacanciesAfterQuit({ policies: { payFloor: null, rehire: true }, vacancies: [] }, leaver, 7);
    expect(on).toEqual([{ role: 'engineer', assignment: { kind: 'company' }, salary: 500, tick: 7 }]);
  });

  it('bots leave the policies off: a bot game never raises by policy, rehires or records a vacancy', () => {
    const def = botById('saas');
    if (!def) throw new Error('no saas bot');
    const bot = def.create();
    let s = createGame({ seed: deriveSeed(1, 'saas', 0, 'game'), difficulty: 'hard' });
    const ctx = makeContext(s);
    const botRng = createRng(seedRngState(deriveSeed(1, 'saas', 0, 'bot')));
    while (s.status === 'running' && s.tick < 156) {
      for (const action of bot.act(s, ctx, botRng)) {
        const r = applyAction(s, action, ctx);
        if (r.error === null) s = r.state;
      }
      s = step(s, [], ctx);
    }
    expect(s.company.policies).toEqual({ payFloor: null, rehire: false });
    expect(s.company.vacancies).toEqual([]);
    expect(s.log.some((l) => /^(Pay policy|Auto-rehire)/.test(l.text))).toBe(false);
  });

  it('an M27 save loads with the policies off, no vacancies and no bundled compute', () => {
    const s = createGame({ seed: 1, difficulty: 'normal' }, TEST_DATA);
    const raw = JSON.parse(JSON.stringify(s)) as { company: Record<string, unknown> & { compute: Record<string, unknown> } };
    delete raw.company.policies;
    delete raw.company.vacancies;
    delete raw.company.compute.bundled;
    const out = applySaveDefaults(raw as unknown as Record<string, unknown>) as unknown as GameState;
    expect(out.company.policies).toEqual({ payFloor: null, rehire: false });
    expect(out.company.vacancies).toEqual([]);
    expect(out.company.compute.bundled).toBe(0);
  });
});
