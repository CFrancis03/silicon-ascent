// docs/specs/weekly-m36.md §12 test cases 1–3, 5–7: rotation, applyMutators, createGame, bans, saves.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { beigeBox1986, garage1978, web1995 } from '../../data/scenarios';
import { applyAction } from '../actions';
import { makeContext } from '../context';
import { createGame } from '../create';
import { ipoBlockers, loanQuote, termSheetBlocked } from '../financeActions';
import { MIGRATIONS, SAVE_VERSION, deserialize, migrate, serialize } from '../save';
import { eraScale } from '../scale';
import { step } from '../tick';
import type { Balance, GameData, GameState, WeeklyMutatorDef } from '../types';
import {
  applyMutators,
  isBannedPair,
  legalMutatorSets,
  weekIndexAt,
  weekStartMs,
  weeklyActiveMods,
  weeklyBansOf,
  weeklyBudget,
  weeklyChallenge,
} from './weekly';

const W = BALANCE.weekly;
const DAY_MS = 86_400_000;
const mut = (id: string): WeeklyMutatorDef => {
  const m = gameData.weeklyMutators.find((x) => x.id === id);
  if (!m) throw new Error(`no mutator ${id}`);
  return m;
};

/** Content and knobs where week 0 is `scenarioId` with exactly `mutators` on `difficulty` (any seed). */
function only(scenarioId: string, mutators: WeeklyMutatorDef[], difficulty: 'normal' | 'hard' = 'normal'): { data: GameData; balance: Balance } {
  const data: GameData = { ...gameData, weeklyMutators: mutators, weeklyBannedPairs: [] };
  const balance: Balance = {
    ...BALANCE,
    weekly: {
      ...BALANCE.weekly,
      scenarioPool: [scenarioId],
      difficulties: [{ id: difficulty, weight: 1 }],
      twoMutatorChance: mutators.length > 1 ? 1 : 0,
      severityBudget: { normal: 9, hard: 9 },
      scenarioBudget: {},
      // M36 rules: these tests pin weekly mutators, not the M39 sprint draw.
      sprint: { ...BALANCE.weekly.sprint, weeks: 0 },
    },
  };
  return { data, balance };
}

function weeklyGame(scenarioId: string, mutators: WeeklyMutatorDef[], seed = 11): { state: GameState; data: GameData; balance: Balance } {
  const { data, balance } = only(scenarioId, mutators);
  return { state: createGame({ seed, difficulty: 'normal', weekly: 0 }, data, balance), data, balance };
}

describe('weekly clock and purity (§12.1)', () => {
  it('weekIndexAt and weekStartMs follow the epoch in UTC', () => {
    expect(weekIndexAt(W.epochMs - 1)).toBe(-1);
    expect(weekIndexAt(W.epochMs)).toBe(0);
    // Mon 2026-12-14 00:00 UTC: 20,801 whole days after 1970-01-01 (a Thursday, weekday 4), so weekday (20801 + 4) mod 7 = 1.
    expect(W.epochMs % DAY_MS).toBe(0);
    expect(W.epochMs / DAY_MS).toBe(20_801);
    expect((W.epochMs / DAY_MS + 4) % 7).toBe(1);
    for (const w of [0, 1, 12, 500]) {
      const monday = weekStartMs(w + 1);
      expect(weekIndexAt(monday - 1)).toBe(w); // Sunday 23:59:59.999 UTC
      expect(weekIndexAt(monday)).toBe(w + 1);
      expect(weekStartMs(w + 1) - weekStartMs(w)).toBe(7 * DAY_MS);
    }
  });

  it('weeklyChallenge is pure: repeated calls deep-equal, and another process computes the same weeks', () => {
    const weeks = Array.from({ length: 201 }, (_, w) => weeklyChallenge(w));
    for (let w = 0; w <= 200; w++) expect(weeklyChallenge(w)).toEqual(weeks[w]);
    const script = "import { weeklyChallenge } from './src/sim/meta/weekly.ts'; console.log(JSON.stringify(Array.from({ length: 201 }, (_, w) => weeklyChallenge(w))));";
    const out = spawnSync('npx', ['tsx', '--eval', script], { cwd: new URL('../../../', import.meta.url), encoding: 'utf8' });
    expect(out.status, out.stderr).toBe(0);
    expect(JSON.parse(out.stdout)).toEqual(weeks);
  }, 60_000);

  it('the weekly module reads no clock and no global randomness', () => {
    const src = readFileSync(new URL('./weekly.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/\bDate\b/);
    expect(src).not.toMatch(/Math\.random/);
  });

  it('rejects a bad week index', () => {
    expect(() => weeklyChallenge(-1)).toThrow(/^Weekly: /);
    expect(() => weeklyChallenge(1.5)).toThrow(/^Weekly: /);
  });
});

describe('rotation rules (§12.2)', () => {
  const N = 1000;
  const weeks = Array.from({ length: N + 1 }, (_, w) => weeklyChallenge(w));
  const n = W.scenarioPool.length;

  it('no scenario twice in a row; every block of the pool size has each scenario once', () => {
    for (let w = 1; w <= N; w++) expect(weeks[w]?.scenarioId, `week ${w}`).not.toBe(weeks[w - 1]?.scenarioId);
    for (let b = 0; (b + 1) * n <= N; b++) {
      const block = weeks.slice(b * n, (b + 1) * n).map((c) => c.scenarioId);
      expect([...block].sort()).toEqual([...W.scenarioPool].sort());
    }
  });

  it('mutators: 1–2 distinct, content order, eligible, within budget, no banned pair', () => {
    const order = gameData.weeklyMutators.map((m) => m.id);
    for (const c of weeks) {
      expect(c.mutatorIds.length).toBeGreaterThanOrEqual(1);
      expect(c.mutatorIds.length).toBeLessThanOrEqual(2);
      expect(new Set(c.mutatorIds).size).toBe(c.mutatorIds.length);
      expect([...c.mutatorIds].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(c.mutatorIds);
      const defs = c.mutatorIds.map(mut);
      for (const m of defs) expect(m.excludeScenarios).not.toContain(c.scenarioId);
      const budget = weeklyBudget(c.scenarioId, c.difficulty);
      // M39 G: a sprint closer counts closerBudgetCost against the budget.
      expect(defs.reduce((a, m) => a + (m.sprintOnly === true ? W.sprint.closerBudgetCost : m.severity), 0)).toBeLessThanOrEqual(budget.budget);
      for (const m of defs) expect(m.severity).toBeGreaterThanOrEqual(budget.minSeverity);
      if (defs.length === 2) expect(isBannedPair(c.mutatorIds[0] as string, c.mutatorIds[1] as string)).toBe(false);
      expect(c.seed).toBeGreaterThanOrEqual(1);
      expect(c.seed).toBeLessThanOrEqual(BALANCE.replay.rankedSeedMax);
      expect(Number.isSafeInteger(c.seed)).toBe(true);
    }
  });

  it('difficulty shares are within ±5 pp of the weights; both counts appear', () => {
    for (const d of W.difficulties) {
      const share = weeks.filter((c) => c.difficulty === d.id).length / weeks.length;
      expect(Math.abs(share - d.weight)).toBeLessThan(0.05);
    }
    expect(weeks.some((c) => c.mutatorIds.length === 2)).toBe(true);
    expect(weeks.some((c) => c.mutatorIds.length === 1)).toBe(true);
  });

  it('per-scenario budgets: the override replaces the budget and sets the lowest severity drawn', () => {
    expect(weeklyBudget('garage-1978', 'hard')).toEqual({ budget: W.severityBudget.hard, minSeverity: 1 });
    // The M36 draw (sprints off): every eligible twist can be drawn alone.
    const b: Balance = {
      ...BALANCE,
      weekly: { ...BALANCE.weekly, sprint: { ...BALANCE.weekly.sprint, weeks: 0 }, scenarioBudget: { 'web-1995': { normal: { minSeverity: 2, budget: 3 } } } },
    };
    expect(weeklyBudget('web-1995', 'normal', b)).toEqual({ budget: 3, minSeverity: 2 });
    expect(weeklyBudget('web-1995', 'hard', b)).toEqual({ budget: W.severityBudget.hard, minSeverity: 1 });
    const sevs = new Set(legalMutatorSets('web-1995', 'normal', gameData, b).flat().map((m) => m.severity));
    expect([...sevs].sort()).toEqual([2, 3]);
  });

  it('legal sets of every pool scenario × difficulty are singles and allowed pairs only', () => {
    for (const id of W.scenarioPool) {
      for (const d of ['normal', 'hard'] as const) {
        for (const set of legalMutatorSets(id, d)) {
          expect(set.length === 1 || !isBannedPair(set[0]?.id ?? '', set[1]?.id ?? '')).toBe(true);
          // M39 G: a sprint closer counts closerBudgetCost against the budget.
          const cost = (m: (typeof set)[number]): number => (m.sprintOnly === true ? W.sprint.closerBudgetCost : m.severity);
          expect(set.reduce((a, m) => a + cost(m), 0)).toBeLessThanOrEqual(weeklyBudget(id, d).budget);
          expect(set.filter((m) => m.sprintOnly === true)).toHaveLength(1);
        }
      }
    }
  });
});

describe('applyMutators (§12.3)', () => {
  it('cashMult 1.5 on the garage: startCash × 1.5 × eraScale × the difficulty cash mult', () => {
    const { state } = weeklyGame('garage-1978', [mut('bootstrapped')]);
    const expected = Math.round(BALANCE.economy.startCash * 1.5 * eraScale(1, BALANCE) * DIFFICULTY.normal.startingCashMult);
    expect(state.company.cash).toBe(expected);
  });

  it('staffMult 0.5 on web-1995: per-entry floor (2+2+1+1+0+0) plus the founder', () => {
    const sc = applyMutators(web1995, [mut('skeleton-crew')]);
    expect(sc.staff.map((s) => s.count)).toEqual([2, 2, 1, 1, 0, 0]);
    const { state } = weeklyGame('web-1995', [mut('skeleton-crew')]);
    expect(state.company.staff.length).toBe(7);
  });

  it('leveraged on web-1995: one loan of 0.6 × 60k × eraScale and +10% equity', () => {
    const { state } = weeklyGame('web-1995', [mut('leveraged')]);
    expect(state.finance.loans.length).toBe(1);
    expect(state.finance.loans[0]?.principal).toBeCloseTo(0.6 * 60_000 * eraScale(3, BALANCE), 6);
    expect(state.finance.founderEquity).toBeCloseTo((web1995.finance.founderEquity ?? 1) + 0.1, 9);
  });

  it('equity is capped at 1; reputation is clamped to 0..scaleMax; the input is not mutated', () => {
    const gift: WeeklyMutatorDef = { ...mut('leveraged'), id: 'gift', start: { equityAdd: 0.2, rep: { consumer: -20, investor: 20 } } };
    const before = JSON.stringify(garage1978);
    const sc = applyMutators({ ...garage1978, reputation: { consumer: 5, enterprise: 50, investor: 95 } }, [gift]);
    expect(sc.finance.founderEquity).toBe(1);
    expect(sc.reputation).toEqual({ consumer: 0, enterprise: 50, investor: BALANCE.economy.scaleMax });
    expect(JSON.stringify(garage1978)).toBe(before);
    const frozen = structuredClone(beigeBox1986);
    applyMutators(frozen, [mut('skeleton-crew'), mut('leveraged'), mut('bad-press')]);
    expect(frozen).toEqual(beigeBox1986);
  });

  it('no mutators: the scenario itself; timed rules and bans resolve', () => {
    expect(applyMutators(web1995, [])).toBe(web1995);
    const mods = weeklyActiveMods([mut('supply-shock'), mut('stagflation')], 884);
    expect(mods.map((m) => m.eventId)).toEqual(['weekly:supply-shock', 'weekly:supply-shock', 'weekly:stagflation', 'weekly:stagflation', 'weekly:stagflation']);
    expect(mods[0]?.untilTick).toBe(884 + 104);
    expect(mods[2]?.untilTick).toBe(BALANCE.time.endTick);
    expect(weeklyBansOf([mut('patient-capital'), mut('cash-only')], 2)).toEqual({ loans: true, rounds: false, ipoBeforeEra: 4, sale: false, contracts: [] });
    expect(weeklyBansOf([mut('stagflation')], 2)).toEqual({ loans: false, rounds: false, ipoBeforeEra: 0, sale: false, contracts: [] });
    // M39 G: a sprint bans the sale; dear outsourcing bans ops and sales contracts.
    expect(weeklyBansOf([mut('dear-outsourcing')], 2, true)).toEqual({ loans: false, rounds: false, ipoBeforeEra: 0, sale: true, contracts: ['ops', 'sales'] });
  });
});

describe('createGame with a weekly challenge (§12.5)', () => {
  const w = 0;
  const c = weeklyChallenge(w);
  const other = c.difficulty === 'normal' ? 'hard' : 'normal';
  const wrongScenario = W.scenarioPool.find((id) => id !== c.scenarioId) as string;

  it('throws "Weekly: …" on a wrong scenario, difficulty, a founder bonus or ranked', () => {
    expect(() => createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w, scenarioId: wrongScenario })).toThrow(/^Weekly: /);
    expect(() => createGame({ seed: c.seed, difficulty: other, weekly: w })).toThrow(/^Weekly: /);
    expect(() => createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w, loadout: { traitId: 'hacker', passiveIds: [] } })).toThrow(/^Weekly: /);
    expect(() => createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w, loadout: { traitId: 'generalist', passiveIds: ['lean-ops'] } })).toThrow(
      /^Weekly: /,
    );
    expect(() => createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w, ranked: true, playerId: 'A'.repeat(22) })).toThrow(/^Weekly: /);
    expect(() => createGame({ seed: c.seed, difficulty: c.difficulty, weekly: -1 })).toThrow(/^Weekly: /);
  });

  it('a valid weekly run: Ironman, neutral bonuses, weekly:<id> mods, bans and the week in meta and the replay opts', () => {
    const s = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w, scenarioId: c.scenarioId });
    expect(s.meta.ironman).toBe(true);
    expect(s.meta.ranked).toBe(false);
    expect(s.meta.bonuses.impact.total).toBe(0);
    expect(s.meta.scenarioId).toBe(c.scenarioId);
    expect(s.meta.weekly?.weekIndex).toBe(w);
    expect(s.meta.weekly?.mutatorIds).toEqual(c.mutatorIds);
    const defs = c.mutatorIds.map(mut);
    expect(s.meta.weekly?.bans).toEqual(weeklyBansOf(defs, s.world.era, true));
    // Rules with an eras window count only when the start era is inside it (M39 G).
    const era0 = s.world.era;
    const ruleCount = defs.reduce((a, m) => a + m.rules.filter((r) => r.eras === undefined || (era0 >= r.eras[0] && era0 <= r.eras[1])).length, 0);
    expect(s.events.activeMods.filter((m) => m.eventId.startsWith('weekly:')).length).toBe(ruleCount);
    expect(s.replay?.opts.weekly).toBe(w);
    // Without scenarioId the week's scenario is used.
    expect(createGame({ seed: 3, difficulty: c.difficulty, weekly: w }).meta.scenarioId).toBe(c.scenarioId);
  });

  it('timed rules fold into the player modifiers', () => {
    const { state } = weeklyGame('web-1995', [mut('stagflation')]);
    const base = createGame({ seed: 11, difficulty: 'normal', scenarioId: 'web-1995' });
    expect(state.research.modifiers.interestRate).toBeCloseTo(base.research.modifiers.interestRate * 1.5, 9);
    expect(state.research.modifiers.salaryCost).toBeCloseTo(base.research.modifiers.salaryCost * 1.1, 9);
  });

  it('normal runs: meta.weekly is null, Ironman only on Brutal', () => {
    const s = createGame({ seed: 4, difficulty: 'hard' });
    expect(s.meta.weekly).toBeNull();
    expect(s.meta.ironman).toBe(false);
    expect(s.replay?.opts.weekly).toBeUndefined();
  });

  it('determinism: the same options and steps give an identical state after 500 ticks; save→load→save is byte-identical', () => {
    const run = (): GameState => {
      let s = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w });
      const ctx = makeContext(s);
      for (let i = 0; i < 500 && s.status === 'running'; i++) s = step(s, [], ctx);
      return s;
    };
    const a = run();
    const b = run();
    const ja = serialize(a);
    expect(serialize(b)).toBe(ja);
    expect(serialize(deserialize(ja))).toBe(ja);
  }, 60_000);
});

describe('weekly bans (§12.6)', () => {
  it('bootstrapped: requestTermSheet fails with the twist text; state and RNG unchanged', () => {
    const { state, data, balance } = weeklyGame('beige-box-1986', [mut('bootstrapped')]);
    const ctx = makeContext(state, data, balance);
    expect(state.meta.weekly?.bans.rounds).toBe(true);
    expect(termSheetBlocked(state, 'seriesA', ctx)).toBe('Weekly twist: no venture rounds.');
    const r = applyAction(state, { type: 'requestTermSheet', roundId: 'seriesA' }, ctx);
    expect(r.error).toBe('Weekly twist: no venture rounds.');
    expect(r.state).toBe(state);
    expect(r.state.rng).toEqual(state.rng);
  });

  it('cash-only: takeLoan fails and the quote allows nothing', () => {
    const { state, data, balance } = weeklyGame('beige-box-1986', [mut('cash-only')]);
    const ctx = makeContext(state, data, balance);
    const q = loanQuote(state, 1000, 52, ctx);
    expect(q.limit).toBe(0);
    expect(q.available).toBe(0);
    expect(q.error).toBe('Weekly twist: no loans.');
    const r = applyAction(state, { type: 'takeLoan', amount: 1000, termWeeks: 52 }, ctx);
    expect(r.error).toBe('Weekly twist: no loans.');
    expect(r.state).toBe(state);
  });

  it('patient-capital on beige-box: no listing before era 4', () => {
    const { state, data, balance } = weeklyGame('beige-box-1986', [mut('patient-capital')]);
    const ctx = makeContext(state, data, balance);
    expect(state.meta.weekly?.bans.ipoBeforeEra).toBe(4);
    expect(ipoBlockers(state, ctx)).toContain('Weekly twist: no listing before era 4.');
    const era3 = { ...state, world: { ...state.world, era: 3 } };
    expect(ipoBlockers(era3, ctx)).toContain('Weekly twist: no listing before era 4.');
    const era4 = { ...state, world: { ...state.world, era: 4 } };
    expect(ipoBlockers(era4, ctx).some((m) => m.startsWith('Weekly twist'))).toBe(false);
    const r = applyAction(state, { type: 'ipo', floatFrac: 0.2 }, ctx);
    expect(r.error).not.toBeNull();
    expect(r.state).toBe(state);
  });

  it('with meta.weekly = null all three behave exactly as before', () => {
    const { state, data, balance } = weeklyGame('beige-box-1986', [mut('bootstrapped')]);
    const plain: GameState = { ...state, meta: { ...state.meta, weekly: null } };
    const ctx = makeContext(plain, data, balance);
    expect(termSheetBlocked(plain, 'seriesA', ctx) ?? '').not.toMatch(/Weekly/);
    expect(loanQuote(plain, 1000, 52, ctx).error ?? '').not.toMatch(/Weekly/);
    expect(loanQuote(plain, 1000, 52, ctx).limit).toBeGreaterThan(0);
    expect(ipoBlockers(plain, ctx).some((m) => m.includes('Weekly'))).toBe(false);
  });
});

describe('save version (§12.7)', () => {
  it('a v4 save migrates to the current version with meta.weekly = null', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(5);
    const s = createGame({ seed: 9, difficulty: 'normal' });
    const raw = JSON.parse(serialize(s)) as Record<string, unknown>;
    const meta = { ...(raw.meta as Record<string, unknown>) };
    delete meta.weekly;
    const v4 = { ...raw, version: 4, meta };
    const migrated = migrate(v4, MIGRATIONS);
    expect(migrated.version).toBe(SAVE_VERSION);
    expect((migrated.meta as Record<string, unknown>).weekly).toBeNull();
    const loaded = deserialize(JSON.stringify(v4));
    expect(loaded.meta.weekly).toBeNull();
    expect(serialize(loaded)).toBe(serialize(s));
  });
});
