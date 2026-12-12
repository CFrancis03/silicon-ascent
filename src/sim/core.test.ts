import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { garage1978 } from '../data/scenarios';
import {
  ACTION_TYPES,
  SAVE_VERSION,
  applyAction,
  createGame,
  deserialize,
  makeContext,
  serialize,
  step,
} from './index';
import { allocateId } from './ids';
import { seedRngState } from './rng';
import { migrate } from './save';
import { PERF_STRICT, PERF_TEST_TIMEOUT_MS, TEST_DATA, assertPlainJson, deepFreeze, runTicks } from './test-utils';
import type { Action, GameData, GameState } from './types';


const gameData = TEST_DATA;
/** Enough cash that scripted runs never go bankrupt, so they reach the 2045 timeout. */
const RICH = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e13 } };

/**
 * A fixed action script that depends only on the state, so two runs get the same action list. It grows
 * the company (hires, office moves, raises, crunch, reassignment) to exercise the economy each run.
 */
function scripted(state: GameState): Action[] {
  const t = state.tick;
  const co = state.company;
  const actions: Action[] = [{ type: 'noop' }];
  if (t % 50 === 0) actions.push({ type: 'setCompanyName', name: `Garage Co ${t}` });
  if (t % 77 === 0) actions.push({ type: 'setCompanyName', name: '   ' }); // invalid: ignored by step
  const cand = co.candidates[0];
  if (t % 8 === 0 && cand) actions.push({ type: 'hire', candidateId: cand.id, salary: cand.askSalary });
  const cap = BALANCE.economy.officeTiers[co.officeTier]?.cap ?? 0;
  if (co.staff.length >= cap) actions.push({ type: 'moveOffice', tier: co.officeTier + 1 });
  if (t % 26 === 0) actions.push({ type: 'setCrunch', employeeIds: null, on: true });
  if (t % 26 === 6) actions.push({ type: 'setCrunch', employeeIds: null, on: false });
  const someone = co.staff[1 + (t % Math.max(1, co.staff.length - 1))];
  if (t % 13 === 5 && someone) actions.push({ type: 'setSalary', employeeId: someone.id, salary: someone.salary * 1.08 });
  if (t % 17 === 3 && someone && someone.role === 'engineer') {
    actions.push({ type: 'assign', employeeId: someone.id, assignment: { kind: 'research', discipline: 'software' } });
  }
  return actions;
}

function play(seed: number, ticks: number, difficulty: GameState['difficulty'] = 'hard'): GameState {
  const start = createGame({ seed, difficulty }, gameData, RICH);
  return runTicks(start, ticks, makeContext(start, gameData, RICH), scripted);
}

describe('createGame', () => {
  it('builds a plain-JSON initial state from balance and difficulty', () => {
    const s = createGame({ seed: 42, difficulty: 'normal' }, gameData);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.seed).toBe(42);
    // The rng starts from the seed and has advanced only by the initial candidate pool's draws.
    expect(s.rng).not.toEqual(seedRngState(42));
    expect(createGame({ seed: 42, difficulty: 'normal' }, gameData).rng).toEqual(s.rng);
    expect(s.tick).toBe(0);
    expect(s.status).toBe('running');
    expect(s.outcome).toBeNull();
    expect(s.nextId).toBe(2 + (BALANCE.economy.poolSize[0] ?? 0)); // founder + initial candidates
    expect(s.company.cash).toBe(BALANCE.economy.startCash * DIFFICULTY.normal.startingCashMult);
    expect(s.company.name).toBe(gameData.meta.defaultCompanyName);
    expect(s.world.era).toBe(BALANCE.world.startEra);
    assertPlainJson(s);
  });

  it('applies difficulty multipliers', () => {
    const brutal = createGame({ seed: 1, difficulty: 'brutal' }, gameData);
    expect(brutal.company.cash).toBe(Math.round(BALANCE.economy.startCash * DIFFICULTY.brutal.startingCashMult));
  });

  it('uses injected balance and data; a scenario start takes the scenario era for unit size and wages', () => {
    const balance = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1234 } };
    const data: GameData = {
      ...gameData,
      scenarios: [{ ...garage1978, id: 'web-1995', name: 'Web upstart', era: 3, startTick: 884 }],
    };
    const s = createGame({ seed: 1, difficulty: 'normal', scenarioId: 'web-1995' }, data, balance);
    const scale = (BALANCE.economy.wageIndex[2] ?? 0) * (BALANCE.economy.unitSizeByEra[2] ?? 0);
    expect(s.company.cash).toBe(Math.round(1234 * scale * DIFFICULTY.normal.startingCashMult));
    expect(s.tick).toBe(884);
    expect(s.world.era).toBe(3);
    expect(s.company.unitSize).toBe(BALANCE.economy.unitSizeByEra[2]);
    expect(s.company.wageScale).toBeCloseTo(scale, 12);
    expect(s.meta.scenarioId).toBe('web-1995');
    expect(s.world.eraHistory.map((h) => h.era)).toEqual([1, 2, 3]);
  });

  it('rejects invalid options', () => {
    expect(() => createGame({ seed: 1.5, difficulty: 'hard' }, gameData)).toThrow();
    expect(() => createGame({ seed: 1, difficulty: 'impossible' as GameState['difficulty'] }, gameData)).toThrow();
    expect(() => createGame({ seed: 1, difficulty: 'hard', scenarioId: 'nope' }, gameData)).toThrow();
    expect(() => createGame({ seed: 1, difficulty: 'hard', founderRole: 'ceo' as 'manager' }, gameData)).toThrow();
  });
});

describe('determinism', () => {
  it('same seed + same actions -> identical serialized state after 500 ticks', () => {
    const a = play(1978, 500);
    const b = play(1978, 500);
    expect(a.tick).toBe(500);
    expect(serialize(a)).toBe(serialize(b));
  });

  it('different seed -> different state (beyond the seed field)', () => {
    const a = play(1978, 500);
    const b = play(1979, 500);
    expect(serialize(a)).not.toBe(serialize(b));
    expect(a.rng).not.toEqual(b.rng);
    expect(a.world.macro.noise).not.toBe(b.world.macro.noise);
  });

  it('the RNG actually advances every tick', () => {
    const s0 = createGame({ seed: 5, difficulty: 'hard' }, gameData, RICH);
    const s1 = step(s0, [], makeContext(s0, gameData, RICH));
    expect(s1.rng).not.toEqual(s0.rng);
  });

  it('reusing one ctx equals building a fresh ctx every tick', () => {
    const start = createGame({ seed: 7, difficulty: 'hard' }, gameData, RICH);
    const reused = runTicks(start, 200, makeContext(start, gameData, RICH), scripted);
    let fresh = start;
    for (let i = 0; i < 200; i++) fresh = step(fresh, scripted(fresh), makeContext(fresh, gameData, RICH));
    expect(serialize(fresh)).toBe(serialize(reused));
  });

  it('a stale ctx (rng from an older state) cannot desync the run', () => {
    const start = createGame({ seed: 7, difficulty: 'hard' }, gameData, RICH);
    const staleCtx = makeContext(start, gameData, RICH);
    const mid = runTicks(start, 100, makeContext(start, gameData, RICH), scripted);
    const viaStale = runTicks(mid, 100, staleCtx, scripted);
    const viaFresh = runTicks(mid, 100, makeContext(mid, gameData, RICH), scripted);
    expect(serialize(viaStale)).toBe(serialize(viaFresh));
  });

  it('saving and loading mid-run does not change the outcome', () => {
    const continuous = play(31337, 500);
    const firstHalf = play(31337, 250);
    const loaded = deserialize(serialize(firstHalf));
    const resumed = runTicks(loaded, 250, makeContext(loaded, gameData, RICH), scripted);
    expect(serialize(resumed)).toBe(serialize(continuous));
  });

  it('applyAction outside step draws from the same stream as inside step', () => {
    const s0 = createGame({ seed: 9, difficulty: 'hard' }, gameData, RICH);
    const ctx = makeContext(s0, gameData, RICH);
    const action: Action = { type: 'setCompanyName', name: 'Paused Rename Inc' };
    const viaStep = step(s0, [action], ctx);
    const viaApply = step(applyAction(s0, action, ctx).state, [], ctx);
    expect(serialize(viaApply)).toBe(serialize(viaStep));
  });
});

describe('save / load', () => {
  it('save -> load -> save is byte-identical after 500 ticks of play', () => {
    const s = play(2024, 500);
    const first = serialize(s);
    const second = serialize(deserialize(first));
    expect(second).toBe(first);
    expect(deserialize(first)).toEqual(s);
  });

  it('state stays plain JSON after 500 ticks', () => {
    assertPlainJson(play(2024, 500));
  });

  it('serialize refuses non-JSON values instead of silently corrupting the save', () => {
    const s = createGame({ seed: 1, difficulty: 'hard' }, gameData, RICH);
    expect(() => serialize({ ...s, company: { ...s.company, cash: Number.NaN } })).toThrow(/cash/);
    expect(() => serialize({ ...s, company: { ...s.company, cash: Number.POSITIVE_INFINITY } })).toThrow();
    expect(() => serialize({ ...s, outcome: undefined } as unknown as GameState)).toThrow(/outcome/);
    expect(() => serialize({ ...s, market: new Map() } as unknown as GameState)).toThrow(/market/);
  });

  it('deserialize rejects garbage, missing fields and saves from the future', () => {
    const good = JSON.parse(serialize(createGame({ seed: 1, difficulty: 'hard' }, gameData, RICH))) as Record<string, unknown>;
    expect(() => deserialize('not json')).toThrow();
    expect(() => deserialize('[]')).toThrow();
    expect(() => deserialize(JSON.stringify({ ...good, version: SAVE_VERSION + 1 }))).toThrow(/newer/);
    expect(() => deserialize(JSON.stringify({ ...good, version: 0 }))).toThrow();
    expect(() => deserialize(JSON.stringify({ ...good, rng: [1, 2, 3] }))).toThrow(/rng/);
    expect(() => deserialize(JSON.stringify({ ...good, tick: -1 }))).toThrow(/tick/);
    expect(() => deserialize(JSON.stringify({ ...good, difficulty: 'easy' }))).toThrow(/difficulty/);
    const { company: _company, ...noCompany } = good;
    expect(() => deserialize(JSON.stringify(noCompany))).toThrow(/company/);
  });

  it('deserialize rejects hand-edited saves with malformed nested fields as corrupt (not a crash in step)', () => {
    const s0 = createGame({ seed: 3, difficulty: 'normal' }, gameData, RICH);
    const json = serialize(runTicks(s0, 5, makeContext(s0, gameData, RICH)));
    type Obj = Record<string, unknown>;
    type Save = { company: Obj; research: Obj; finance: Obj; products: unknown; rivals: unknown };
    const edit = (f: (o: Save) => void): string => {
      const o = JSON.parse(json) as Save;
      f(o);
      return JSON.stringify(o);
    };
    const cases: [string, (o: Save) => void, RegExp][] = [
      ['empty company', (o) => (o.company = {}), /company\.cash/],
      ['cash as a string', (o) => (o.company.cash = '1e9'), /company\.cash/],
      ['staff not a list', (o) => (o.company.staff = 'everyone'), /company\.staff/],
      ['a null employee', (o) => (o.company.staff = [null]), /company\.staff\[0\]/],
      ['an unknown role', (o) => (((o.company.staff as Obj[])[0] as Obj).role = 'wizard'), /company\.staff\[0\]\.role/],
      ['office tier out of range', (o) => (o.company.officeTier = 99), /company\.officeTier/],
      ['research.owned as a list', (o) => (o.research.owned = ['hw_basics']), /research\.owned/],
      ['research.owned with a bad tick', (o) => (o.research.owned = { x: 'soon' }), /research\.owned/],
      ['null and empty products', (o) => (o.products = [null, {}]), /products\[0\]/],
      ['a product with a bad stage', (o) => (o.products = [{ id: 'p1', stage: 'hype' }]), /products\[0\]\.stage/],
      ['an empty rival', (o) => (o.rivals = [{}]), /rivals\[0\]/],
      ['a rival with string cash', (o) => (o.rivals = [{ id: 'r1', status: 'active', cash: 'rich' }]), /rivals\[0\]\.cash/],
      ['a rival product without an id', (o) => (o.rivals = [{ id: 'r1', products: [{}] }]), /rivals\[0\]\.products\[0\]/],
      ['equity above 1', (o) => (o.finance.founderEquity = 3), /finance\.founderEquity/],
      ['an unknown stage', (o) => (o.finance.stage = 'moon'), /finance\.stage/],
      ['a null loan', (o) => (o.finance.loans = [null]), /finance\.loans\[0\]/],
    ];
    for (const [name, f, field] of cases) {
      expect(() => deserialize(edit(f)), name).toThrow(/^Corrupt save: invalid or missing/);
      expect(() => deserialize(edit(f)), name).toThrow(field);
    }
    // The untouched save still loads.
    expect(deserialize(json)).toEqual(deserialize(serialize(deserialize(json))));
  });

  it('runs migrations in order from the save version to the target version', () => {
    const migrations = {
      1: (s: Record<string, unknown>) => ({ ...s, added: 'by-v1-to-v2' }),
      2: (s: Record<string, unknown>) => ({ ...s, added: `${String(s.added)}+v2-to-v3` }),
    };
    const out = migrate({ version: 1, keep: true }, migrations, 3);
    expect(out).toEqual({ version: 3, keep: true, added: 'by-v1-to-v2+v2-to-v3' });
    expect(migrate({ version: 3 }, migrations, 3)).toEqual({ version: 3 });
    expect(() => migrate({ version: 1 }, { 1: migrations[1] }, 3)).toThrow(/migration/i);
  });

  it('the v1 → v2 migration adds a neutral, unbound meta slice (M7)', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(2);
    const mid = play(8, 40);
    const raw = JSON.parse(serialize(mid)) as Record<string, unknown>;
    delete raw.meta;
    const v1 = JSON.stringify({ ...raw, version: 1 });
    const loaded = deserialize(v1, gameData);
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.meta.runId).toBeNull();
    expect(loaded.meta.profileId).toBeNull();
    expect(loaded.meta.scenarioId).toBe(BALANCE.meta.defaultScenarioId);
    expect(loaded.meta.traitId).toBe(BALANCE.meta.defaultTraitId);
    expect(loaded.meta.bonuses.impact.total).toBe(0);
    expect(loaded.meta.bonuses.mods).toEqual({});
    expect(loaded.meta.lpMult).toBe(1);
    expect(loaded.meta.earned).toEqual([]);
    expect(loaded.meta.nextAchievementCheck).toBe(mid.tick);
    // The neutral meta changes nothing: research modifiers equal the original run's.
    expect(loaded.research.modifiers).toEqual(mid.research.modifiers);
    // And the loaded run plays on exactly like the original (apart from the meta trackers).
    const ctx = makeContext(mid, gameData, RICH);
    const a = runTicks(mid, 30, ctx, scripted);
    const b = runTicks(loaded, 30, ctx, scripted);
    // (v2 → v3 then restarts the market history from the load: compared separately in marketHistory.test.ts.)
    const strip = (s: GameState): string => {
      // The migrated save has no replay log (null): it is unverifiable, otherwise identical.
      const { meta: _meta, history, replay: _replay, ...rest } = s;
      return JSON.stringify({ ...rest, history: { ...history, market: null } });
    };
    expect(strip(b)).toBe(strip(a));
    expect(serialize(deserialize(serialize(loaded), gameData))).toBe(serialize(loaded));
  });

  it('deserialize fills company/research/employee fields missing from older or partial saves', () => {
    const mid = play(5, 60);
    const raw = JSON.parse(serialize(mid)) as Record<string, Record<string, unknown>>;
    const co = raw.company as Record<string, unknown>;
    for (const k of ['negativeCashWeeks', 'recentQuitTicks', 'wageScale', 'nextCandidateRefreshTick', 'rpBreakdown']) delete co[k];
    co.unitSize = 'big'; // wrong JSON type -> default
    const staff = co.staff as Record<string, unknown>[];
    delete staff[1]?.lastSalaryChangeTick;
    delete staff[1]?.rampWeeksLeft;
    const research = raw.research as Record<string, unknown>;
    for (const k of ['modifiers', 'unlocked', 'observed', 'moonshots', 'victoryMoonshot']) delete research[k];

    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.company).toMatchObject({ negativeCashWeeks: 0, recentQuitTicks: [], wageScale: 0, unitSize: 1 });
    expect(loaded.company.nextCandidateRefreshTick).toBe(mid.tick);
    expect(loaded.company.staff[1]).toMatchObject({ lastSalaryChangeTick: null, rampWeeksLeft: 0 });
    expect(loaded.company.staff.map((e) => e.salary)).toEqual(mid.company.staff.map((e) => e.salary));
    expect(loaded.research).toMatchObject({ observed: {}, moonshots: {}, victoryMoonshot: null });
    expect(loaded.research.modifiers['rp.all']).toBe(1);
    expect(loaded.research.modifiers.managerSpan).toBe(0);
    // wageScale 0 = unknown: the first tick records the scale instead of re-indexing salaries.
    const next = runTicks(loaded, 40, makeContext(loaded, gameData, RICH), scripted);
    expect(() => serialize(next)).not.toThrow(); // serialize rejects NaN/undefined
    expect(next.company.wageScale).toBeGreaterThan(0);
    // A full save round-trips unchanged through the defaults merge.
    expect(deserialize(serialize(mid))).toEqual(mid);
  });

  it('loads an M0-shaped save (company with only name and cash, no research fields) and keeps playing', () => {
    const good = JSON.parse(serialize(createGame({ seed: 3, difficulty: 'normal' }, gameData, RICH))) as Record<string, unknown>;
    const m0 = { ...good, company: { name: 'Garage Co', cash: 25_000 }, research: {}, finance: { zeroCashWeeks: 0 } };
    const loaded = deserialize(JSON.stringify(m0));
    expect(loaded.company).toMatchObject({ name: 'Garage Co', cash: 25_000, staff: [], negativeCashWeeks: 0, officeTier: 0 });
    expect(loaded.research.queue).toEqual([]);
    const next = runTicks(loaded, 20, makeContext(loaded, gameData, RICH));
    expect(() => serialize(next)).not.toThrow();
    expect(next.tick).toBe(loaded.tick + 20);
    expect(Number.isFinite(next.company.cash)).toBe(true);
  });
});

describe('immutability', () => {
  it('step never mutates a deep-frozen input state (50 ticks with actions)', () => {
    let s = deepFreeze(createGame({ seed: 77, difficulty: 'hard' }, gameData, RICH));
    const ctx = makeContext(s, gameData, RICH);
    for (let i = 0; i < 50; i++) {
      const before = serialize(s);
      const next = step(s, [...scripted(s), { type: 'setCompanyName', name: `Frozen ${i}` }], ctx);
      expect(serialize(s)).toBe(before);
      s = deepFreeze(next);
    }
    expect(s.tick).toBe(50);
  });

  it('applyAction never mutates a deep-frozen input state', () => {
    const s = deepFreeze(createGame({ seed: 77, difficulty: 'hard' }, gameData, RICH));
    const before = serialize(s);
    applyAction(s, { type: 'setCompanyName', name: 'Ice Corp' }, makeContext(s, gameData, RICH));
    expect(serialize(s)).toBe(before);
  });
});

describe('applyAction', () => {
  const s0 = createGame({ seed: 3, difficulty: 'hard' }, gameData, RICH);
  const ctx = makeContext(s0, gameData, RICH);

  it('applies a valid action and logs it', () => {
    const { state, error } = applyAction(s0, { type: 'setCompanyName', name: '  Apricot Computer  ' }, ctx);
    expect(error).toBeNull();
    expect(state.company.name).toBe('Apricot Computer');
    expect(state.log.at(-1)?.text).toContain('Apricot Computer');
  });

  it('returns the unchanged state and an error for invalid actions', () => {
    for (const bad of [
      { type: 'setCompanyName', name: '' },
      { type: 'setCompanyName', name: 'x'.repeat(BALANCE.company.maxNameLength + 1) },
      { type: 'warpToTheFuture' },
      { type: 'setCompanyName' },
    ] as unknown as Action[]) {
      const r = applyAction(s0, bad, ctx);
      expect(r.state).toBe(s0);
      expect(r.error).toEqual(expect.any(String));
    }
  });

  it('noop succeeds without changing anything but the object identity', () => {
    const r = applyAction(s0, { type: 'noop' }, ctx);
    expect(r.error).toBeNull();
    expect(serialize(r.state)).toBe(serialize(s0));
  });

  it('rejects actions once the game is over', () => {
    const over: GameState = { ...s0, status: 'lost', outcome: { kind: 'defeat', reason: 'timeout', tick: 0 } };
    const r = applyAction(over, { type: 'noop' }, ctx);
    expect(r.state).toBe(over);
    expect(r.error).toMatch(/over/i);
  });
});

describe('ACTION_TYPES', () => {
  it('lists every Action type once, and the dispatcher knows each of them', () => {
    // Type-level: every member of the union is listed (a missing one would not compile).
    type Listed = (typeof ACTION_TYPES)[number];
    const complete: [Exclude<Action['type'], Listed>] extends [never] ? true : false = true;
    expect(complete).toBe(true);
    expect(new Set(ACTION_TYPES).size).toBe(ACTION_TYPES.length);
    const s0 = createGame({ seed: 3, difficulty: 'hard' }, gameData, RICH);
    const ctx = makeContext(s0, gameData, RICH);
    for (const type of ACTION_TYPES) {
      const r = applyAction(s0, { type } as Action, ctx);
      expect(r.error ?? '').not.toMatch(/Unknown action type/);
    }
    expect(applyAction(s0, { type: 'nope' } as unknown as Action, ctx).error).toMatch(/Unknown action type/);
  });
});

describe('tick loop', () => {
  it('advances one week per step', () => {
    const s0 = createGame({ seed: 1, difficulty: 'hard' }, gameData, RICH);
    expect(step(s0, [], makeContext(s0, gameData, RICH)).tick).toBe(1);
  });

  it('ends the run as a loss when the clock reaches 2045', () => {
    const s0 = { ...createGame({ seed: 1, difficulty: 'hard' }, gameData, RICH), tick: BALANCE.time.endTick - 1 };
    const ctx = makeContext(s0, gameData, RICH);
    const s1 = step(s0, [], ctx);
    expect(s1.tick).toBe(BALANCE.time.endTick);
    expect(s1.status).toBe('lost');
    expect(s1.outcome).toEqual({ kind: 'defeat', reason: 'timeout', tick: BALANCE.time.endTick - 1 });
    expect(step(s1, [{ type: 'noop' }], ctx)).toBe(s1);
  });

  it('keeps history and log bounded', () => {
    const s = play(4, BALANCE.history.maxWeeks + 40);
    expect(s.history.cash).toHaveLength(BALANCE.history.maxWeeks);
    const spammed = runTicks(s, 3, makeContext(s, gameData, RICH), (st) =>
      Array.from({ length: BALANCE.log.maxEntries }, (_, i) => ({ type: 'setCompanyName', name: `N${st.tick}-${i}` })),
    );
    expect(spammed.log.length).toBeLessThanOrEqual(BALANCE.log.maxEntries);
    expect(spammed.log.at(-1)?.text).toContain(`N${spammed.tick - 1}-${BALANCE.log.maxEntries - 1}`);
  });

  it('macro noise stays within its configured bounds', () => {
    const s = play(12, 2000);
    expect(Math.abs(s.world.macro.noise)).toBeLessThanOrEqual(BALANCE.world.macroNoise.maxAbs);
  });

  it('systems read numbers from ctx.balance (injected overrides take effect)', () => {
    const s0 = createGame({ seed: 1, difficulty: 'hard' }, gameData, RICH);
    const balance = { ...RICH, time: { ...BALANCE.time, endTick: 3 } };
    const s3 = runTicks(s0, 3, makeContext(s0, gameData, balance));
    expect(s3.status).toBe('lost');
  });
});

describe('ids', () => {
  it('allocates sequential ids from state.nextId without mutating', () => {
    const s0 = deepFreeze(createGame({ seed: 1, difficulty: 'hard' }, gameData, RICH));
    const n = s0.nextId;
    const a = allocateId(s0, 'emp');
    const b = allocateId(a.state, 'prod');
    expect(a.id).toBe(`emp-${n}`);
    expect(b.id).toBe(`prod-${n + 1}`);
    expect(b.state.nextId).toBe(n + 2);
    expect(s0.nextId).toBe(n);
  });
});

describe('performance budget', () => {
  it('[perf] runs a full 3,500-tick headless game in under 0.5 s', () => {
    const run = () => {
      const s0 = createGame({ seed: 99, difficulty: 'hard' }, gameData, RICH);
      return runTicks(s0, 3500, makeContext(s0, gameData, RICH), scripted);
    };
    run(); // warm up the JIT
    const t0 = performance.now();
    const end = run();
    const elapsed = performance.now() - t0;
    // Reached 2045 (timeout) with a large late-game roster: the pipeline really ran to the end at scale.
    expect(end.outcome).toMatchObject({ kind: 'defeat', reason: 'timeout' });
    expect(end.company.staff.length).toBeGreaterThan(100);
    // Budget checked only under PERF_STRICT=1 (npm run test:perf); see test-utils.
    if (PERF_STRICT) expect(elapsed).toBeLessThan(500);
  }, PERF_TEST_TIMEOUT_MS);
});
