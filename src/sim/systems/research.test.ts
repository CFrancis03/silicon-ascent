// Research spec (docs/specs/research.md) §11 test cases + actions, selectors and integration.
// All tests use small hand-built fixture trees, never the real content.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { applyAction, createGame, deserialize, makeContext, serialize, step } from '../index';
import { breakthroughChance, recomputeResearchCache, techIndex } from '../research';
import { createRng } from '../rng';
import {
  nodeStatus,
  nodeStatuses,
  pathToTarget,
  researchCost,
  researchEta,
  researchProgress,
  researchQueue,
  researchSlots,
} from '../selectors';
import { PERF_STRICT, PERF_TEST_TIMEOUT_MS, TEST_DATA, deepFreeze, makeEmployee, runTicks, withCompany, useNeutralNormalDifficulty } from '../test-utils';
import { researchSystem } from './research';
import type { Action, Balance, Discipline, DoctrineGroup, GameData, GameState, Rng, TechNode, TickContext } from '../types';

// These formula tests were written for a Normal row of all 1s (economy.md §9: M22 retuned Normal).
useNeutralNormalDifficulty();


// --- fixtures ------------------------------------------------------------------------------------

function tech(id: string, over: Partial<TechNode> = {}): TechNode {
  return {
    id,
    name: id.toUpperCase(),
    discipline: 'hardware',
    era: 1,
    type: 'tech',
    baseCost: 30,
    prereqs: { all: [], any: [], era: 1 },
    doctrineGroup: null,
    effects: [],
    moonshot: null,
    starting: false,
    flavor: '',
    ...over,
  };
}

const pre = (all: string[] = [], any: string[] = [], era = 1) => ({ all, any, era });

function fixture(nodes: TechNode[], groups: DoctrineGroup[] = []): GameData {
  return { ...TEST_DATA, techTree: nodes, doctrineGroups: groups };
}

// Victory-moonshot knobs at their neutral reference values (victory.md §6): M6 tunes the live ones.
const NO_BT: Balance = {
  ...BALANCE,
  research: { ...BALANCE.research, btBase: 0 },
  victory: { ...BALANCE.victory, moonshot: { minEra: 1, costMult: 1, chanceAdd: 0 } },
};

/** A run of `data` on Normal with plenty of cash. */
function game(data: GameData, balance: Balance = BALANCE, seed = 3): GameState {
  return withCompany(createGame({ seed, difficulty: 'normal' }, data, balance), { cash: 1e9 });
}

/** Sets RP rates and banks directly (research-only tests bypass the staff system). */
function withRp(s: GameState, rate: Partial<Record<Discipline, number>>, bank: Partial<Record<Discipline, number>> = {}): GameState {
  return {
    ...s,
    company: { ...s.company, rpRate: { ...s.company.rpRate, ...rate } },
    research: { ...s.research, banks: { ...s.research.banks, ...bank } },
  };
}

function withQueue(s: GameState, queue: string[], patch: Partial<GameState['research']> = {}): GameState {
  return { ...s, research: { ...s.research, queue, ...patch } };
}

/** Runs only the research system for `n` ticks (rpRate stays as set). */
function research(s: GameState, n: number, data: GameData, balance: Balance = BALANCE, rng?: Rng): GameState {
  const ctx = makeContext(s, data, balance);
  let cur = s;
  for (let i = 0; i < n; i++) {
    const r = rng ?? createRng(cur.rng);
    cur = researchSystem(cur, { ...ctx, rng: r });
    cur = { ...cur, tick: cur.tick + 1, rng: rng ? cur.rng : r.getState() };
  }
  return cur;
}

/** An Rng whose every uniform draw is `u` (0 → every chance(p > 0) hits; 0.999… → every chance(p < 1) misses). */
function forcedRng(u: number): Rng {
  return {
    next: () => u,
    int: (lo) => lo,
    chance: (p) => u < p,
    pick: <T>(items: readonly T[]) => items[0] as T,
    weighted: <T>(items: readonly T[]) => items[0] as T,
    normal: (mean) => mean,
    shuffle: <T>(items: readonly T[]) => items.slice(),
    getState: () => [1, 2, 3, 4],
  };
}

const ctxFor = (s: GameState, data: GameData, balance: Balance = BALANCE): TickContext => makeContext(s, data, balance);

// --- §11.1 cost ------------------------------------------------------------------------------------

describe('research §11.1 cost formula', () => {
  const data = fixture([tech('n', { era: 3, baseCost: 30 })]);

  it('base 30, era 3, 10 purchases → 30 × 16 × 1.4 = 672; observed → 504; one era ahead → ×1.5', () => {
    const s0 = game(data);
    const s = { ...s0, world: { ...s0.world, era: 3 }, research: { ...s0.research, purchasedCount: 10 } };
    expect(researchCost(s, 'n', data)?.total).toBeCloseTo(672, 9);
    const observed = { ...s, research: { ...s.research, observed: { n: 5 } } };
    expect(researchCost(observed, 'n', data)?.total).toBeCloseTo(504, 9);
    const behind = { ...s, world: { ...s.world, era: 2 } };
    expect(researchCost(behind, 'n', data)).toMatchObject({ eraMult: 16, scaling: 1.4, ahead: 1.5 });
    expect(researchCost(behind, 'n', data)?.total).toBeCloseTo(672 * 1.5, 9);
  });

  it('applies researchCost/moonshotCost modifiers, the observed-discount modifier and difficulty', () => {
    const d2 = fixture([tech('n'), tech('m', { type: 'moonshot', baseCost: 200 })]);
    const s0 = game(d2);
    const mods = { ...s0.research.modifiers, researchCost: 1.1, moonshotCost: 0.8, observedDiscount: 0.15 };
    const s = { ...s0, research: { ...s0.research, modifiers: mods, observed: { n: 0 } } };
    expect(researchCost(s, 'n', d2)?.total).toBeCloseTo(30 * 1.1 * (1 - 0.4), 9);
    expect(researchCost(s, 'm', d2)?.total).toBeCloseTo(200 * 1.1 * 0.8, 9);
    expect(researchCost({ ...s, difficulty: 'hard' }, 'm', d2)?.total).toBeCloseTo(200 * 1.1 * 0.8 * DIFFICULTY.hard.researchCostMult, 9);
  });
});

// --- §11.2 / §11.3 / §11.5 / §11.9 ------------------------------------------------------------------

describe('research §11.2 discipline isolation', () => {
  it('1000 RP in the hardware bank does nothing for a queued software node', () => {
    const data = fixture([tech('sw', { discipline: 'software' })]);
    const s = withQueue(withRp(game(data), { hardware: 10 }, { hardware: 1000 }), ['sw']);
    const out = research(s, 10, data, NO_BT);
    expect(out.research.progress.sw ?? 0).toBe(0);
    // M29 E1: with no Software RP banked it cannot progress, so it does not hold a slot.
    expect(out.research.active).toEqual([]);
    expect(out.research.owned.sw).toBeUndefined();
  });
});

describe('research §11.3 prerequisites', () => {
  const data = fixture([
    tech('a'),
    tech('b'),
    tech('c'),
    tech('d'),
    tech('x', { prereqs: pre(['a', 'b'], ['c', 'd'], 2), era: 2 }),
  ]);

  it('startable only with A, B, one of C/D and world era ≥ prereqs.era', () => {
    const s0 = game(data);
    const own = (ids: string[], era = 2): GameState => ({
      ...s0,
      world: { ...s0.world, era },
      research: { ...s0.research, owned: Object.fromEntries(ids.map((id) => [id, 0])) },
    });
    const status = (s: GameState) => nodeStatus(s, 'x', data)?.status;
    expect(status(own(['a', 'b', 'c']))).toBe('available');
    expect(status(own(['a', 'b', 'd']))).toBe('available');
    expect(status(own(['a', 'b']))).toBe('locked');
    expect(status(own(['a', 'c', 'd']))).toBe('locked');
    expect(status(own(['a', 'b', 'c'], 1))).toBe('locked');
    const st = nodeStatus(own(['a'], 1), 'x', data);
    expect(st?.reasons.map((r) => r.kind)).toEqual(['missingAll', 'missingAny', 'eraGate']);
    expect(st?.reasonText).toEqual(['Requires B.', 'Requires one of C / D.', 'Available from era 2.']);
    expect(nodeStatus(own(['x']), 'x', data)?.status).toBe('owned');
  });

  it('one era ahead is startable (at the premium); two eras ahead is not', () => {
    const d2 = fixture([tech('e2', { era: 2 }), tech('e3', { era: 3 })]);
    const s = game(d2);
    expect(nodeStatuses(s, d2)).toEqual({ e2: 'available', e3: 'locked' });
    expect(nodeStatus(s, 'e3', d2)?.reasons).toEqual([{ kind: 'tooFarAhead', era: 3 }]);
  });
});

describe('research §11.5 slots and minimum weeks', () => {
  it('3 researchers → 1 slot, 5 → 2, capped at maxSlots; M(researchSlots) adds', () => {
    const s = game(fixture([]));
    const staffOf = (n: number) => withCompany(s, { staff: Array.from({ length: n }, (_, i) => makeEmployee({ id: `r${i}` })) });
    expect(researchSlots(staffOf(3))).toBe(1);
    expect(researchSlots(staffOf(5))).toBe(2);
    expect(researchSlots(staffOf(100))).toBe(BALANCE.research.maxSlots);
    const boosted = staffOf(3);
    expect(researchSlots({ ...boosted, research: { ...boosted.research, modifiers: { ...boosted.research.modifiers, researchSlots: 1 } } })).toBe(2);
  });

  it('only the first `slots` startable queue entries are active (unstartable ones are skipped)', () => {
    const data = fixture([tech('a'), tech('b'), tech('c', { prereqs: pre(['zz']) }), tech('d')]);
    const s = withQueue(withRp(game(data), { hardware: 1 }), ['c', 'a', 'b', 'd']);
    expect(research(s, 1, data, NO_BT).research.active).toEqual(['a']); // founder only → 1 slot
  });

  it('a node can’t complete in fewer than minWeeks ticks even with a full bank', () => {
    const data = fixture([tech('n')]);
    const s = withQueue(withRp(game(data), { hardware: 1000 }, { hardware: 1e6 }), ['n']);
    expect(research(s, 3, data, NO_BT).research.owned.n).toBeUndefined();
    const done = research(s, 4, data, NO_BT);
    expect(done.research.owned.n).toBe(3);
    expect(done.research.queue).toEqual([]);
    expect(done.research.progress.n).toBeUndefined();
    expect(done.research.purchasedCount).toBe(1);
    expect(done.log.at(-1)?.text).toMatch(/Research complete: N/);
  });
});

describe('research §11.9 bank cap', () => {
  it('with nothing to research for 52 weeks the bank holds 26 weeks of output', () => {
    const s = withRp(game(fixture([])), { software: 10, design: 1 });
    const out = research(s, 52, fixture([]));
    expect(out.research.banks.software).toBe(26 * 10);
    expect(out.research.banks.design).toBe(52); // under its cap: slow disciplines get bankCapFloor
    expect(research(s, 200, fixture([])).research.banks.design).toBe(26 * BALANCE.research.bankCapFloor);
  });
});

// --- §11.4 doctrines ---------------------------------------------------------------------------------

describe('research §11.4 doctrine lock-out', () => {
  const data = fixture(
    [
      tech('mf', { type: 'doctrine', doctrineGroup: 'velocity', baseCost: 10, effects: [{ kind: 'modifier', key: 'devSpeed', op: 'mul', value: 1.25 }] }),
      tech('fn', { type: 'doctrine', doctrineGroup: 'velocity', baseCost: 10 }),
      tech('after', { prereqs: pre(['fn']) }),
    ],
    [{ id: 'velocity', name: 'Velocity', era: 1, options: ['mf', 'fn'] }],
  );

  it('completing Move Fast locks Five Nines, drops it from the queue, discards its progress', () => {
    let s = withRp(game(data), { hardware: 100 }, { hardware: 1000 });
    s = { ...s, research: { ...s.research, queue: ['mf'], progress: { fn: 4 } } };
    s = research(s, 4, data, NO_BT);
    expect(s.research.owned.mf).toBeDefined();
    expect(s.research.doctrines).toEqual({ velocity: 'mf' });
    expect(s.research.locked).toEqual({ fn: 'velocity' });
    expect(s.research.progress.fn).toBeUndefined();
    expect(s.research.modifiers.devSpeed).toBe(1.25);
    const r = applyAction(s, { type: 'queueResearch', nodeId: 'fn', index: null }, ctxFor(s, data));
    expect(r.error).toMatch(/locked out by MF/);
    expect(r.state).toBe(s);
    expect(nodeStatus(s, 'fn', data)).toMatchObject({ status: 'doctrineLocked', reasonText: ['Locked out by the MF doctrine.'] });
    expect(pathToTarget(s, 'after', data)).toMatchObject({ reachable: false, blockedBy: ['fn'] });
  });

  it('only one option of a group can be queued at a time', () => {
    const s = withQueue(game(data), ['mf']);
    const r = applyAction(s, { type: 'queueResearch', nodeId: 'fn', index: null }, ctxFor(s, data));
    expect(r.error).toMatch(/same doctrine group/);
    expect(applyAction(s, { type: 'queueResearch', nodeId: 'mf', index: 0 }, ctxFor(s, data)).error).toBeNull();
  });
});

describe('researchProgress selector', () => {
  const data = fixture([tech('n', { baseCost: 40 }), tech('done')]);

  it('is progress / current cost, 1 once owned, strictly below 1 while unowned, 0 for unknown nodes', () => {
    const s0 = game(data);
    expect(researchProgress(s0, 'n', data)).toBe(0);
    const s = { ...s0, research: { ...s0.research, progress: { n: 10 }, owned: { ...s0.research.owned, done: 0 } } };
    expect(researchProgress(s, 'n', data)).toBeCloseTo(0.25, 12);
    expect(researchProgress(s, 'done', data)).toBe(1);
    expect(researchProgress(s, 'nope', data)).toBe(0);
    const full = { ...s, research: { ...s.research, progress: { n: 40 } } };
    expect(researchProgress(full, 'n', data)).toBeLessThan(1);
    expect(Math.floor(researchProgress(full, 'n', data) * 100)).toBe(99);
    // The cost rises with every purchase, so the same progress is a smaller fraction later.
    const later = { ...s, research: { ...s.research, purchasedCount: 10 } };
    expect(researchProgress(later, 'n', data)).toBeCloseTo(10 / (40 * 1.4), 12);
  });
});

// --- §11.6 breakthroughs -------------------------------------------------------------------------------

describe('research §11.6 breakthroughs', () => {
  it('p clamps at btMax; stars count up to btStarCap', () => {
    const B = BALANCE.research;
    expect(breakthroughChance(0, 0, {}, B)).toBeCloseTo(B.btBase, 12);
    expect(breakthroughChance(20, 0, {}, B)).toBeCloseTo(breakthroughChance(8, 0, {}, B), 12);
    expect(breakthroughChance(20, 0.5, { breakthroughChance: 1.6 }, B)).toBe(B.btMax);
  });

  const data = fixture([tech('big', { baseCost: 1e6, discipline: 'data' })]);
  const HOT: Balance = { ...BALANCE, research: { ...BALANCE.research, btBase: 0.02, btMax: 0.2 } };
  const eurekaTicks = (seed: number): number[] => {
    const s = withQueue(withRp(game(data, HOT, seed), { data: 1 }), ['big']);
    const out = research(s, 300, data, HOT);
    return out.log.filter((l) => l.text.startsWith('Eureka')).map((l) => l.tick);
  };

  it('same seed → same breakthrough ticks; a hit adds btProgress × cost', () => {
    const a = eurekaTicks(1);
    expect(a.length).toBeGreaterThan(2);
    expect(eurekaTicks(1)).toEqual(a);
    expect(eurekaTicks(2)).not.toEqual(a);
    const s = withQueue(withRp(game(data, HOT), { data: 1 }), ['big']);
    const hit = research(s, 1, data, HOT, forcedRng(0));
    expect(hit.research.progress.big).toBeCloseTo(1 + 0.25 * 1e6, 6);
    expect(hit.research.lastBreakthrough).toEqual({ nodeId: 'big', tick: s.tick });
  });

  it('no breakthroughs for a discipline nobody is producing RP in', () => {
    const s = withQueue(withRp(game(data, HOT), { data: 0 }, { data: 100 }), ['big']);
    expect(research(s, 1, data, HOT, forcedRng(0)).research.lastBreakthrough).toBeNull();
  });

  it('a project that received no RP this week cannot hit (the bank went to a higher-priority project)', () => {
    const d2 = fixture([tech('first', { baseCost: 1e6, discipline: 'data' }), tech('second', { baseCost: 1e6, discipline: 'data' })]);
    const s0 = withQueue(withRp(game(d2, HOT), { data: 1 }), ['first', 'second']);
    const s = { ...s0, research: { ...s0.research, modifiers: { ...s0.research.modifiers, researchSlots: 1 } } };
    const out = research(s, 1, d2, HOT, forcedRng(0));
    expect(out.research.active).toEqual(['first', 'second']);
    expect(out.research.progress.second ?? 0).toBe(0);
    expect(out.log.filter((l) => l.text.startsWith('Eureka')).map((l) => l.text)).toEqual([
      expect.stringContaining('FIRST'),
    ]);
  });

  it('a moonshot in the compute era rolls with its chance scaled by (1 − compute shortfall); none when starved', () => {
    const shot = tech('shot', {
      type: 'moonshot',
      discipline: 'data',
      era: 5,
      baseCost: 1e6,
      prereqs: pre([], [], 5),
      moonshot: {
        successBase: 0.25,
        related: [],
        maxChance: 0.85,
        computePerWeek: 1,
        failure: { keepFrac: 0.4, cooldownWeeks: 26, investorRepHit: 10, consumerRepHit: 3 },
        victory: null,
      },
    });
    const d2 = fixture([shot]);
    const base = withQueue(withRp(game(d2, HOT), { data: 1 }, { data: 1000 }), ['shot']);
    const era5 = { ...base, world: { ...base.world, era: 5 } };
    const withShortfall = (frac: number): GameState =>
      withCompany(era5, { compute: { owned: 0, building: [], rented: 0, demand: 100, shortfall: 100 * frac, bundled: 0 } });
    const p = breakthroughChance(0, 0, era5.research.modifiers, HOT.research);
    // u between p/2 and p: hits at full compute, misses at a 50% shortfall.
    const u = p * 0.75;
    expect(research(withShortfall(0), 1, d2, HOT, forcedRng(u)).research.lastBreakthrough).not.toBeNull();
    const half = research(withShortfall(0.5), 1, d2, HOT, forcedRng(u));
    expect(half.research.lastBreakthrough).toBeNull();
    expect(half.research.progress.shot).toBeGreaterThan(0);
    const starved = research(withShortfall(1), 1, d2, HOT, forcedRng(0));
    expect(starved.research.lastBreakthrough).toBeNull();
    expect(starved.research.progress.shot ?? 0).toBe(0);
  });
});

// --- §11.7 moonshots -------------------------------------------------------------------------------------

describe('research §11.7 moonshots', () => {
  const failure = { keepFrac: 0.4, cooldownWeeks: 26, investorRepHit: 10, consumerRepHit: 3 };
  const agi = tech('agi', {
    type: 'moonshot',
    discipline: 'data',
    era: 1,
    baseCost: 200,
    moonshot: {
      successBase: 0.25,
      related: [
        { nodeId: 'rel1', bonus: 0.1 },
        { nodeId: 'rel2', bonus: 0.1 },
      ],
      maxChance: 0.85,
      computePerWeek: 10,
      failure,
      victory: 'agi',
    },
  });
  const data = fixture([agi, tech('rel1'), tech('rel2')]);
  const ready = (): GameState => {
    const s = withQueue(withRp(game(data, NO_BT), { data: 100 }, { data: 1e5 }), ['agi']);
    return { ...s, research: { ...s.research, progress: { agi: 150 } } };
  };

  it('failure keeps 40% progress, sets a cooldown, costs investor (and consumer) reputation, stays queued', () => {
    const s = ready();
    const out = research(s, 1, data, NO_BT, forcedRng(0.999));
    expect(out.research.owned.agi).toBeUndefined();
    expect(out.research.progress.agi).toBeCloseTo(200 * 0.4, 9);
    expect(out.research.moonshots.agi).toEqual({ attempts: 1, cooldownUntil: s.tick + 26, completed: false });
    expect(out.company.reputation.investor).toBeCloseTo(s.company.reputation.investor - 10, 9);
    expect(out.company.reputation.consumer).toBeCloseTo(s.company.reputation.consumer - 3, 9);
    expect(out.research.queue).toEqual(['agi']);
    expect(out.research.victoryMoonshot).toBeNull();
    expect(nodeStatus(out, 'agi', data)?.reasons).toEqual([{ kind: 'cooldown', untilTick: s.tick + 26 }]);
    // Cooling down: inactive until the cooldown ends, then it resumes.
    const waiting = research(out, 24, data, NO_BT, forcedRng(0.999));
    expect(waiting.research.active).toEqual([]);
    expect(waiting.research.progress.agi).toBeCloseTo(80, 9);
    expect(research(waiting, 2, data, NO_BT, forcedRng(0.999)).research.active).toEqual(['agi']);
  });

  it('success acquires the node and sets victoryMoonshot; the victory step ends the run as a win', () => {
    const out = research(ready(), 1, data, NO_BT, forcedRng(0));
    expect(out.research.owned.agi).toBeDefined();
    expect(out.research.moonshots.agi).toMatchObject({ attempts: 1, completed: true });
    expect(out.research.victoryMoonshot).toBe('agi');
    const won = step(ready(), [], ctxFor(ready(), data, NO_BT));
    expect(won.status === 'won' || won.research.owned.agi === undefined).toBe(true);
  });

  it('success chance adds owned related bonuses and M(moonshotChance), capped at maxChance', () => {
    const s = ready();
    const chanceAt = (owned: string[], extra = 0): number => {
      const st = {
        ...s,
        research: {
          ...s.research,
          owned: Object.fromEntries(owned.map((id) => [id, 0])),
          modifiers: { ...s.research.modifiers, moonshotChance: extra },
        },
      };
      // u just below the chance succeeds, just above fails: probe the threshold.
      const hits = (u: number) => research(st, 1, data, NO_BT, forcedRng(u)).research.owned.agi !== undefined;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (hits(mid)) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    expect(chanceAt([])).toBeCloseTo(0.25, 6);
    expect(chanceAt(['rel1'])).toBeCloseTo(0.35, 6);
    expect(chanceAt(['rel1', 'rel2'], 0.5)).toBeCloseTo(0.85, 6);
  });

  it('in the compute era an active moonshot requests compute and a shortfall throttles its spending', () => {
    const s0 = ready();
    const era5 = { ...s0, world: { ...s0.world, era: 5 }, research: { ...s0.research, progress: {} } };
    const out = research(era5, 1, data, NO_BT, forcedRng(0.999));
    expect(out.research.computeDemand).toBeCloseTo(10 * era5.company.unitSize, 9);
    const short = withCompany(era5, { compute: { owned: 0, building: [], rented: 0, demand: 100, shortfall: 75, bundled: 0 } });
    const cost = researchCost(short, 'agi', data, NO_BT)?.total ?? 0;
    const throttled = research(short, 1, data, NO_BT, forcedRng(0.999));
    expect(throttled.research.progress.agi).toBeCloseTo((cost / 4) * 0.25, 9);
    // The market placeholder forwards research compute demand into the company's demand.
    const stepped = step(era5, [], ctxFor(era5, data, NO_BT));
    expect(stepped.company.compute.demand).toBe(stepped.research.computeDemand);
  });
});

// --- §11.8 modifier cache ----------------------------------------------------------------------------------

describe('research §11.8 modifier cache', () => {
  const data = fixture([
    tech('fast', { effects: [{ kind: 'modifier', key: 'devSpeed', op: 'mul', value: 1.25 }] }),
    tech('slow', { effects: [{ kind: 'modifier', key: 'devSpeed', op: 'mul', value: 0.85 }, { kind: 'modifier', key: 'moraleTarget', op: 'add', value: 6 }] }),
    tech('kit', { starting: true, effects: [{ kind: 'unlockCategory', categoryId: 'kit_computer' }, { kind: 'unlockBusinessModel', model: 'oneTime' }] }),
    tech('cloud', { effects: [{ kind: 'unlockFeature', feature: 'rentCompute' }, { kind: 'unlockComponent', componentId: 'cpu1' }, { kind: 'unlockSegment', segmentId: 'gov' }] }),
  ]);

  it('starting nodes are owned at creation (not purchases) and their unlocks apply', () => {
    const s = game(data);
    expect(s.research.owned).toEqual({ kit: 0 });
    expect(s.research.purchasedCount).toBe(0);
    expect(s.research.unlocked).toMatchObject({ categories: ['kit_computer'], businessModels: ['oneTime'] });
  });

  it('×1.25 and ×0.85 devSpeed → 1.0625; identical after save/load and recomputation', () => {
    let s = withQueue(withRp(game(data), { hardware: 100 }, { hardware: 1000 }), ['fast', 'slow', 'cloud']);
    s = withCompany(s, { staff: [...s.company.staff, ...Array.from({ length: 10 }, (_, i) => makeEmployee({ id: `r${i}` }))] });
    s = research(s, 8, data, NO_BT);
    expect(Object.keys(s.research.owned).sort()).toEqual(['cloud', 'fast', 'kit', 'slow']);
    expect(s.research.modifiers.devSpeed).toBeCloseTo(1.0625, 12);
    expect(s.research.modifiers.moraleTarget).toBe(6);
    expect(s.research.unlocked.features).toEqual(['rentCompute']);
    expect(s.research.unlocked.components).toEqual(['cpu1']);
    expect(s.research.unlocked.segments).toEqual(['gov']);
    const loaded = deserialize(serialize(s), data);
    expect(loaded.research).toEqual(s.research);
    expect(recomputeResearchCache(loaded, data).research).toEqual(s.research);
    // The load path recomputes the cache from owned nodes, so a save with a stale/dropped cache heals.
    const stale = JSON.parse(serialize(s)) as { research: Record<string, unknown> };
    delete stale.research.modifiers;
    stale.research.unlocked = { components: ['gone'], categories: [], businessModels: [], segments: [], features: [] };
    expect(deserialize(JSON.stringify(stale), data).research).toEqual(s.research);
  });

  it('later projects in the same tick see the new cost (purchasedCount) after an acquisition', () => {
    const d2 = fixture([tech('a'), tech('b')]);
    let s = withQueue(withRp(game(d2), { hardware: 100 }, { hardware: 1e4 }), ['a', 'b']);
    s = withCompany(s, { staff: [...s.company.staff, ...Array.from({ length: 5 }, (_, i) => makeEmployee({ id: `r${i}` }))] });
    const out = research(s, 4, d2, NO_BT);
    expect(out.research.owned.a).toBe(3);
    expect(out.research.owned.b).toBeUndefined(); // b's cost rose by k after a completed
    expect(research(out, 1, d2, NO_BT).research.owned.b).toBe(4);
  });
});

// --- actions ------------------------------------------------------------------------------------------------

describe('queueResearch / dequeueResearch', () => {
  const data = fixture([tech('a'), tech('b'), tech('c'), tech('own', { starting: true })]);
  const ctxOf = (s: GameState) => ctxFor(s, data);
  const q = (s: GameState, nodeId: string, index: number | null = null) => applyAction(s, { type: 'queueResearch', nodeId, index }, ctxOf(s));

  it('appends, inserts at an index, and moves an already-queued node', () => {
    let s = game(data);
    s = q(s, 'a').state;
    s = q(s, 'b').state;
    s = q(s, 'c', 0).state;
    expect(s.research.queue).toEqual(['c', 'a', 'b']);
    s = q(s, 'b', 1).state;
    expect(s.research.queue).toEqual(['c', 'b', 'a']);
    s = q(s, 'c', 99).state;
    expect(s.research.queue).toEqual(['b', 'a', 'c']);
  });

  it('rejects unknown, owned, malformed and over-full requests without changing state', () => {
    const s = deepFreeze(game(data));
    for (const [id, idx] of [['nope', null], ['own', null], ['a', 1.5]] as const) {
      const r = q(s, id, idx);
      expect(r.error).toEqual(expect.any(String));
      expect(r.state).toBe(s);
    }
    const full = withQueue(game(data), Array.from({ length: BALANCE.research.maxQueue }, (_, i) => `x${i}`));
    expect(q(full, 'a').error).toMatch(/full/);
  });

  it('dequeue removes the node but keeps its progress', () => {
    const s = withQueue(game(data), ['a', 'b'], { progress: { a: 12 } });
    const r = applyAction(s, { type: 'dequeueResearch', nodeId: 'a' }, ctxOf(s));
    expect(r.state.research.queue).toEqual(['b']);
    expect(r.state.research.progress.a).toBe(12);
    expect(applyAction(s, { type: 'dequeueResearch', nodeId: 'c' }, ctxOf(s)).error).toMatch(/not queued/);
  });
});

// --- selectors -------------------------------------------------------------------------------------------------

describe('research selectors', () => {
  //   root ── cheapA ──┐
  //   root ── dear ────┼─(any)─ target ── (all) side
  //   side
  const data = fixture([
    tech('root', { starting: true }),
    tech('cheapA', { baseCost: 10, prereqs: pre(['root']) }),
    tech('dear', { baseCost: 50, prereqs: pre(['root']) }),
    tech('side', { baseCost: 20, discipline: 'software' }),
    tech('shared', { baseCost: 25 }),
    tech('viaShared', { baseCost: 15, prereqs: pre(['shared']) }),
    tech('target', { prereqs: pre(['side'], ['dear', 'cheapA']) }),
    tech('target2', { prereqs: pre(['shared'], ['dear', 'viaShared']) }),
  ]);

  it('pathToTarget picks the cheapest OR branch and orders prerequisites first', () => {
    const s = game(data);
    const p = pathToTarget(s, 'target', data);
    expect(p.reachable).toBe(true);
    expect(p.nodes).toEqual(['side', 'cheapA', 'target']);
    expect(p.totalCost).toBeCloseTo(20 + 10 + 30, 9);
    expect(p.costByDiscipline).toMatchObject({ software: 20, hardware: 40 });
    expect(pathToTarget(s, 'root', data)).toMatchObject({ reachable: true, nodes: [], totalCost: 0 });
  });

  it('counts what the path already needs when choosing an OR branch', () => {
    // viaShared alone costs 25 + 15 = 40 < dear (50), and `shared` is required anyway → marginal 15.
    const p = pathToTarget(game(data), 'target2', data);
    expect(p.nodes).toEqual(['shared', 'viaShared', 'target2']);
  });

  it('ETA uses the bank, the RP rate and the minimum duration', () => {
    const s = withRp(game(data), { software: 2 }, { software: 0 });
    expect(researchEta(s, 'side', data)).toBe(10); // 20 RP at 2/wk
    expect(researchEta(withRp(s, { software: 100 }), 'side', data)).toBe(4); // minWeeks
    expect(researchEta(withRp(s, { software: 2 }, { software: 16 }), 'side', data)).toBe(4);
    expect(researchEta(withRp(s, { software: 0 }), 'side', data)).toBeNull();
    expect(researchEta(s, 'root', data)).toBe(0);
  });

  it('researchQueue lists cost, progress, active flag, reasons and ETA', () => {
    let s = withQueue(withRp(game(data), { software: 5, hardware: 5 }), ['target', 'side'], { progress: { side: 5 } });
    s = research(s, 1, data, NO_BT);
    const q = researchQueue(s, data);
    expect(q.map((e) => [e.nodeId, e.active, e.startable])).toEqual([
      ['target', false, false],
      ['side', true, true],
    ]);
    expect(q[0]?.reasonText).toEqual(['Requires SIDE.', 'Requires one of DEAR / CHEAPA.']);
    expect(q[1]?.progress).toBeCloseTo(10, 9);
  });

  it('the tech index is built once per content set', () => {
    expect(techIndex(data)).toBe(techIndex(data));
    expect(techIndex(data).byId.get('dear')?.baseCost).toBe(50);
  });
});

// --- integration & performance ----------------------------------------------------------------------------------

/** A generated tree: 5 disciplines × 6 eras × 6 nodes with AND/OR prereqs and some cross-discipline links. */
function bigTree(): GameData {
  const ds: Discipline[] = ['hardware', 'software', 'networking', 'data', 'design'];
  const nodes: TechNode[] = [];
  for (let era = 1; era <= 6; era++) {
    ds.forEach((d, di) => {
      for (let i = 0; i < 6; i++) {
        const id = `${d}-${era}-${i}`;
        const prev = era > 1 ? [`${d}-${era - 1}-${i}`] : [];
        const any = era > 1 ? [`${d}-${era - 1}-${(i + 1) % 6}`, `${ds[(di + 1) % 5] as string}-${era - 1}-${i}`] : [];
        nodes.push(
          tech(id, {
            discipline: d,
            era: era as TechNode['era'],
            baseCost: 15 + ((i * 7 + era) % 40),
            prereqs: pre(prev, any, era),
            starting: era === 1 && i === 0,
            effects: [{ kind: 'modifier', key: 'devSpeed', op: 'mul', value: 1.01 }],
          }),
        );
      }
    });
  }
  return fixture(nodes);
}

describe('research integration', () => {
  it('staff-produced RP flows into banks and completes queued nodes through step()', () => {
    const data = fixture([tech('a'), tech('b', { prereqs: pre(['a']) })]);
    const s0 = withQueue(game(data), ['b', 'a']);
    const end = runTicks(s0, 200, ctxFor(s0, data));
    expect(end.research.owned.a).toBeDefined();
    expect(end.research.owned.b).toBeGreaterThan(end.research.owned.a as number);
  });

  it('[perf] a 3,500-tick game with a growing research company and a full queue stays within budget', () => {
    const data = bigTree();
    const RICH: Balance = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e12 } };
    const ids = data.techTree.map((n) => n.id);
    const bot = (st: GameState): Action[] => {
      const actions: Action[] = [];
      const c = st.company.candidates[0];
      if (c && st.tick % 6 === 0) actions.push({ type: 'hire', candidateId: c.id, salary: c.askSalary * 1.1 });
      const cap = BALANCE.economy.officeTiers[st.company.officeTier]?.cap ?? 0;
      if (st.company.staff.length >= cap) actions.push({ type: 'moveOffice', tier: st.company.officeTier + 1 });
      if (st.research.queue.length < 10) {
        const next = ids.find((id) => st.research.owned[id] === undefined && !st.research.queue.includes(id));
        if (next !== undefined) actions.push({ type: 'queueResearch', nodeId: next, index: null });
      }
      if (st.tick === 1000) {
        for (let e = 2; e <= 6; e++) actions.push({ type: 'noop' });
      }
      return actions;
    };
    const run = () => {
      let s = createGame({ seed: 8, difficulty: 'hard' }, data, RICH);
      const ctx = makeContext(s, data, RICH);
      for (let t = 0; t < 3500 && s.status === 'running'; t++) {
        // The world system doesn't advance eras yet (M5): step them forward so late-era nodes open up.
        const era = Math.min(6, 1 + Math.floor(t / 580));
        if (era !== s.world.era) s = { ...s, world: { ...s.world, era } };
        s = step(s, bot(s), ctx);
      }
      return s;
    };
    run(); // JIT warm-up
    const t0 = performance.now();
    const end = run();
    const elapsed = performance.now() - t0;
    expect(end.research.purchasedCount).toBeGreaterThan(25);
    expect(end.company.staff.length).toBeGreaterThan(100);
    if (PERF_STRICT) expect(elapsed).toBeLessThan(500);
  }, PERF_TEST_TIMEOUT_MS);
});
