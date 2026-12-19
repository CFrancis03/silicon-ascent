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
import { WEEKLY_GATE, evaluateWeek, renderSweepReport, weekJobs } from './weekly';
import { runWeeklyMode } from './weeklyRun';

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
    const w = weekJobs(4, { runs: 2, seed: 1, maxTicks: null }, resolveBots(['strategy']));
    expect(w.main.length).toBe(8);
    expect(w.main.every((j) => j.weekly === 4 && j.difficulty === w.challenge.difficulty && j.gameSeed === undefined)).toBe(true);
    expect(w.seedCheck.length).toBe(4 * WEEKLY_GATE.seedRuns);
    expect(w.seedCheck.every((j) => j.gameSeed === w.challenge.seed)).toBe(true);
    // Baseline bots are not in the week-seed check.
    expect(weekJobs(4, { runs: 1, seed: 1, maxTicks: null }, resolveBots(['naive'])).seedCheck).toEqual([]);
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
      expect(readFileSync(path, 'utf8')).toMatch(/# Weekly challenge, week 0/);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 60_000);
});
