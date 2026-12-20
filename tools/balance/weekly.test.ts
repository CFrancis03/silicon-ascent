// docs/specs/weekly-m36.md §12.10: harness flags, the weekly gate and a smoke run.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { weeklyChallenge } from '../../src/sim';
import { DEFAULT_BALANCE_ARGS, parseBalanceArgs } from './args';
import { resolveBots } from './bots/registry';
import { buildJobs, commandLine } from './harness';
import type { RunRecord } from './types';
import { BALANCE } from '../../src/data/balance';
import { SPRINT_GATE, WEEKLY_GATE, evaluateSprintWeek, pairedDrop, evaluateWeek, normalWeekOf, renderSweepReport, renderWeekReport, sprintTargetJobs, sprintTargetRows, weekJobs } from './weekly';
import { runWeeklyMode } from './weeklyRun';

/** M39 G: the M36 weekly rules (sprints off). */
const M36 = { ...BALANCE, weekly: { ...BALANCE.weekly, sprint: { ...BALANCE.weekly.sprint, weeks: 0 } } };

/** A finished sprint record of `bot`'s run `run` with `score`. */
function sp(bot: string, score: number, run = 0): RunRecord {
  return { bot, run, outcome: 'lost', sprint: { score, wealth: score, target: 1, startEra: 1 } } as RunRecord;
}
/** Runs 0, 1, … of `bot` (run i of the twisted set pairs with run i of the baseline). */
function sprints(bot: string, scores: readonly number[]): RunRecord[] {
  return scores.map((x, i) => sp(bot, x, i));
}

function rec(bot: string, outcome: RunRecord['outcome']): RunRecord {
  return { bot, outcome } as RunRecord;
}
function many(bot: string, wins: number, losses: number): RunRecord[] {
  return [...Array.from({ length: wins }, () => rec(bot, 'won')), ...Array.from({ length: losses }, () => rec(bot, 'lost'))];
}

describe('harness flags', () => {
  it('--weekly sets the challenge: its difficulty and scenario, and the strategy bots', () => {
    const c = weeklyChallenge(3);
    const a = parseBalanceArgs(['--weekly', '3']);
    expect(a.weekly).toBe(3);
    expect(a.difficulty).toBe(c.difficulty);
    expect(a.scenarioId).toBe(c.scenarioId);
    expect(a.bots).toEqual(['strategy']);
    expect(parseBalanceArgs(['--weekly', '3', '--bots', 'naive']).bots).toEqual(['naive']);
    expect(commandLine(a)).toBe('npm run balance -- --runs 200 --weekly 3 --seed 1 --bots strategy');
  });

  it('--weekly with --difficulty (or --scenario, or a sweep) is an error', () => {
    expect(() => parseBalanceArgs(['--weekly', '3', '--difficulty', 'hard'])).toThrow(/--difficulty/);
    expect(() => parseBalanceArgs(['--difficulty', 'normal', '--weekly', '3'])).toThrow(/--difficulty/);
    expect(() => parseBalanceArgs(['--weekly', '3', '--scenario', 'web-1995'])).toThrow(/--scenario/);
    expect(() => parseBalanceArgs(['--weekly', '3', '--weekly-sweep', '0..2'])).toThrow();
    expect(() => parseBalanceArgs(['--weekly-sweep', '0..2', '--difficulty', 'hard'])).toThrow(/--difficulty/);
    expect(() => parseBalanceArgs(['--weekly', '-1'])).toThrow();
  });

  it('--weekly-sweep A..B and --scenario', () => {
    expect(parseBalanceArgs(['--weekly-sweep', '0..25']).weeklySweep).toEqual({ from: 0, to: 25 });
    expect(() => parseBalanceArgs(['--weekly-sweep', '5..2'])).toThrow();
    expect(() => parseBalanceArgs(['--weekly-sweep', '5'])).toThrow();
    const s = parseBalanceArgs(['--scenario', 'web-1995', '--difficulty', 'hard']);
    expect(s).toEqual({ ...DEFAULT_BALANCE_ARGS, scenarioId: 'web-1995', difficulty: 'hard' });
    expect(commandLine(s)).toBe('npm run balance -- --runs 200 --difficulty hard --seed 1 --scenario web-1995');
    expect(() => parseBalanceArgs(['--scenario', 'mars-2100'])).toThrow(/--scenario/);
  });

  it('jobs carry the scenario only when one is given (garage jobs keep their shape and fingerprint)', () => {
    const bots = resolveBots(['naive']);
    const plain = buildJobs({ ...DEFAULT_BALANCE_ARGS, runs: 1 }, bots);
    expect(plain[0]).toEqual({ botId: 'naive', runIndex: 0, baseSeed: 1, difficulty: 'hard', maxTicks: null });
    expect(buildJobs({ ...DEFAULT_BALANCE_ARGS, runs: 1, scenarioId: 'web-1995' }, bots)[0]?.scenarioId).toBe('web-1995');
    // M36 weeklies (sprints off): main runs plus the week-seed check.
    const w = weekJobs(4, { runs: 2, seed: 1, maxTicks: null }, resolveBots(['strategy']), WEEKLY_GATE.seedRuns, M36);
    expect(w.sprint).toBe(false);
    expect(w.main.length).toBe(8);
    expect(w.main.every((j) => j.weekly === 4 && j.difficulty === w.challenge.difficulty && j.gameSeed === undefined)).toBe(true);
    expect(w.seedCheck.length).toBe(4 * WEEKLY_GATE.seedRuns);
    expect(w.seedCheck.every((j) => j.gameSeed === w.challenge.seed)).toBe(true);
    expect(w.baseline).toEqual([]);
    // Baseline bots are not in the week-seed check.
    expect(weekJobs(4, { runs: 1, seed: 1, maxTicks: null }, resolveBots(['naive']), WEEKLY_GATE.seedRuns, M36).seedCheck).toEqual([]);
    // M39 G sprint weeks: no week-seed check; the same jobs again without twists (the baseline).
    const sp = weekJobs(4, { runs: 2, seed: 1, maxTicks: null }, resolveBots(['strategy']));
    expect(sp.sprint).toBe(true);
    expect(sp.seedCheck).toEqual([]);
    expect(sp.baseline).toEqual(sp.main.map((j) => ({ ...j, weeklyMutatorIds: [] })));
  });
});

describe('weekly gate', () => {
  const c = weeklyChallenge(0);
  const bots = [{ id: 'a' }, { id: 'b' }];
  const strategy = new Set(['a', 'b']);

  it('passes a fair week', () => {
    const r = evaluateWeek(c, bots, [...many('a', 20, 30), ...many('b', 5, 45)], many('a', 1, 9), strategy);
    expect(r.pass).toBe(true);
    expect(r.best).toBeCloseTo(0.4);
    expect(r.bestBot).toBe('a');
  });

  it('fails when a (stubbed) bot wins more than 85%', () => {
    const r = evaluateWeek(c, bots, [...many('a', 45, 5), ...many('b', 10, 40)], many('a', 1, 9), strategy);
    expect(r.pass).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/a wins 90.0% > 85.0%/);
  });

  it('fails when the best strategy bot wins under 15%, or the week seed never wins', () => {
    expect(evaluateWeek(c, bots, [...many('a', 7, 43), ...many('b', 1, 49)], many('a', 1, 9), strategy).pass).toBe(false);
    const noSeed = evaluateWeek(c, bots, [...many('a', 20, 30), ...many('b', 5, 45)], many('a', 0, 10), strategy);
    expect(noSeed.pass).toBe(false);
    expect(noSeed.reasons.join(' ')).toMatch(/week seed/);
    // A non-strategy bot never counts as the best, but does count toward the 85% cap.
    const probe = evaluateWeek(c, [...bots, { id: 'p' }], [...many('a', 20, 30), ...many('b', 5, 45), ...many('p', 49, 1)], many('a', 1, 9), strategy);
    expect(probe.bestBot).toBe('a');
    expect(probe.pass).toBe(false);
  });

  it('the sweep table has one row per week with a PASS/FAIL column', () => {
    const ok = evaluateWeek(c, bots, [...many('a', 20, 30), ...many('b', 5, 45)], many('a', 1, 9), strategy);
    const bad = evaluateWeek(weeklyChallenge(1), bots, [...many('a', 45, 5)], many('a', 1, 9), strategy);
    const md = renderSweepReport([ok, bad], ['a', 'b'], 'cmd', 'timing');
    expect(md).toMatch(/1\/2 weeks pass/);
    expect(md.split('\n').filter((l) => /^\| \d+ \|/.test(l)).length).toBe(2);
    expect(md).toMatch(/\| PASS \|/);
    expect(md).toMatch(/FAIL: a wins 90.0%/);
  });
});

describe('weekly smoke run', () => {
  it('a --runs 2 run of week 0 completes and writes its report', async () => {
    const out = mkdtempSync(join(tmpdir(), 'weekly-smoke-'));
    try {
      const args = { ...parseBalanceArgs(['--weekly', '0', '--runs', '2', '--max-ticks', '8']), out };
      const r = await runWeeklyMode(args, resolveBots(args.bots), { workers: 1, seedRuns: 1, log: () => undefined });
      expect(r.results.length).toBe(1);
      expect(r.results[0]?.bots.every((b) => b.errors === 0)).toBe(true);
      const path = join(out, 'weekly-0.md');
      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path, 'utf8')).toMatch(/# Weekly sprint, week 0/);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 60_000);
});

describe('M39 G sprint gate (m39-living-market.md §G)', () => {
  const c = weeklyChallenge(0);
  const bots = [{ id: 'a' }, { id: 'b' }];
  const strategy = new Set(['a', 'b']);

  it('passes: best median in [700, 2000], spread ≤ 3×, twists lower the best bot ≥ 10%', () => {
    const r = evaluateSprintWeek(c, bots, [...sprints('a', [1000, 1100, 1200]), ...sprints('b', [600, 700, 800])], [...sprints('a', [1300, 1300, 1300]), ...sprints('b', [800, 800, 800])], strategy);
    expect(r.pass).toBe(true);
    expect(r.bestBot).toBe('a');
    expect(r.best).toBe(1100);
    expect(r.sprint?.baselineBest).toBe(1300);
    expect(r.sprint?.dropBot).toBe('a');
    // Paired per seed: median of (1300 − 1000, 1300 − 1100, 1300 − 1200) ÷ 1300.
    expect(r.sprint?.drop).toBeCloseTo(200 / 1300, 9);
    expect(r.sprint?.ratio).toBeCloseTo(1100 / 700, 9);
  });

  it('fails a best median outside [700, 2000]', () => {
    const low = evaluateSprintWeek(c, bots, [...sprints('a', [650]), ...sprints('b', [600])], [...sprints('a', [900]), ...sprints('b', [900])], strategy);
    expect(low.pass).toBe(false);
    expect(low.reasons.join(' ')).toMatch(/median 650 outside \[700, 2,000\]/);
    const high = evaluateSprintWeek(c, bots, [...sprints('a', [2100]), ...sprints('b', [1500])], [...sprints('a', [3000]), ...sprints('b', [3000])], strategy);
    expect(high.pass).toBe(false);
    expect(high.reasons.join(' ')).toMatch(/outside/);
  });

  it("fails when one bot's median is more than 3× another's (a bankrupt median of 0 included)", () => {
    const r = evaluateSprintWeek(c, bots, [...sprints('a', [1300]), ...sprints('b', [400])], [...sprints('a', [1600]), ...sprints('b', [500])], strategy);
    expect(r.pass).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/spread 3.25× > 3×/);
    const zero = evaluateSprintWeek(c, bots, [...sprints('a', [1300]), ...sprints('b', [0])], [...sprints('a', [1600]), ...sprints('b', [0])], strategy);
    expect(zero.reasons.join(' ')).toMatch(/spread vs 0/);
  });

  it('fails when the twists lower the best bot by less than 10% (or raise it)', () => {
    const r = evaluateSprintWeek(c, bots, [...sprints('a', [1000]), ...sprints('b', [900])], [...sprints('a', [1050]), ...sprints('b', [1000])], strategy);
    expect(r.pass).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/twists lower a's score 4.8% per seed < 10.0%/);
    expect(SPRINT_GATE.minTwistDrop).toBe(0.1);
    expect(SPRINT_GATE.runs).toBe(50);
  });

  it('the drop is read on the bot best without the twists, not the best with them', () => {
    // b is best without twists (1,500) and the twists cut it to 900; a gains from them (800 → 1,000).
    const r = evaluateSprintWeek(c, bots, [...sprints('a', [1000]), ...sprints('b', [900])], [...sprints('a', [800]), ...sprints('b', [1500])], strategy);
    expect(r.bestBot).toBe('a');
    expect(r.sprint?.dropBot).toBe('b');
    expect(r.sprint?.baselineBest).toBe(1500);
    expect(r.sprint?.drop).toBeCloseTo(600 / 1500, 9);
    expect(r.pass).toBe(true);
  });

  it('pairs runs by run index: a twist that costs every seed 10% passes even when the medians barely move', () => {
    // Unpaired medians: 1,000 with vs 1,000 without (0%); per seed every run lost 10%.
    const withT = [sp('a', 900, 0), sp('a', 1000, 1), sp('a', 1800, 2)];
    const without = [sp('a', 1000, 0), sp('a', 1111, 1), sp('a', 2000, 2)];
    const r = evaluateSprintWeek(c, [{ id: 'a' }], withT, without, new Set(['a']));
    expect(r.sprint?.drop).toBeCloseTo(111 / 1111, 9);
    expect(pairedDrop('a', withT, without, 1000)).toBeCloseTo(0.111, 9);
    // Unfinished or unmatched runs are skipped.
    expect(pairedDrop('a', [sp('a', 900, 5)], without, 1000)).toBeNull();
  });

  it('the sprint sweep table shows medians with / without twists, the drop and the spread', () => {
    const ok = evaluateSprintWeek(c, bots, [...sprints('a', [1100]), ...sprints('b', [700])], [...sprints('a', [1300]), ...sprints('b', [800])], strategy);
    const md = renderSweepReport([ok], ['a', 'b'], 'cmd', 'timing');
    expect(md).toMatch(/# Weekly sprint sweep/);
    expect(md).toMatch(/1\/1 weeks pass/);
    expect(md).toMatch(/\| 1,100 \/ 1,300 \| 700 \/ 800 \| 15.4% \(a\) \| 1.57× \| PASS \|/);
    expect(md).toMatch(/Indicative only: fewer than 50 finished runs per bot/);
    expect(renderWeekReport(ok, 'cmd')).toMatch(/# Weekly sprint, week 0/);
  });
});

describe('M39 G --sprint-targets', () => {
  it('parses: Normal, strategy bots; exclusive with the weekly flags', () => {
    const a = parseBalanceArgs(['--sprint-targets', '--runs', '5']);
    expect(a.sprintTargets).toBe(true);
    expect(a.difficulty).toBe('normal');
    expect(a.bots).toEqual(['strategy']);
    expect(commandLine(a)).toBe('npm run balance -- --runs 5 --sprint-targets --seed 1 --bots strategy');
    expect(() => parseBalanceArgs(['--sprint-targets', '--weekly', '2'])).toThrow(/--sprint-targets/);
    expect(() => parseBalanceArgs(['--sprint-targets', '--difficulty', 'hard'])).toThrow(/--sprint-targets/);
  });

  it('plays a Normal week of each pool scenario without twists, and the suggestion is the median real wealth', () => {
    const sets = sprintTargetJobs({ runs: 2, seed: 1, maxTicks: null }, resolveBots(['strategy']), ['web-1995']);
    const w = normalWeekOf('web-1995') as number;
    expect(weeklyChallenge(w)).toMatchObject({ scenarioId: 'web-1995', difficulty: 'normal' });
    expect(sets[0]?.jobs.length).toBe(8);
    expect(sets[0]?.jobs.every((j) => j.weekly === w && j.difficulty === 'normal' && j.weeklyMutatorIds?.length === 0)).toBe(true);
    const recs = (sets[0]?.jobs ?? []).map((j, i) => ({ bot: j.botId, outcome: 'lost', sprint: { score: 1, wealth: (i + 1) * 10, target: 1, startEra: 3 } }) as RunRecord);
    const rows = sprintTargetRows(sets, recs, [{ id: 'hardware' }], (era) => era, () => 5);
    expect(rows[0]?.suggested).toBeCloseTo(45 / 3, 9);
    expect(rows[0]?.perBot.hardware).toBeCloseTo(15 / 3, 9);
    expect(rows[0]?.current).toBe(5);
  });
});
