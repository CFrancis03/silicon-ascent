// Runs `--weekly W` or `--weekly-sweep A..B` (weekly-m36.md §11) and writes the report. Every week's jobs go to one
// worker pool together, so the sweep keeps all workers busy; results are stored by job index, so the numbers don't
// depend on the worker count.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import type { BalanceArgs } from './args';
import type { BotDef } from './bots/types';
import { commandLine } from './harness';
import { runJobs } from './pool';
import type { RunJob } from './types';
import { BALANCE } from '../../src/data/balance';
import { gameData } from '../../src/data';
import { eraScale } from '../../src/sim/scale';
import {
  WEEKLY_GATE,
  evaluateSprintWeek,
  evaluateWeek,
  renderSprintTargets,
  renderSweepReport,
  renderWeekReport,
  sprintTargetJobs,
  sprintTargetRows,
  weekJobs,
} from './weekly';
import type { SprintTargetRow } from './weekly';
import type { WeekResult } from './weekly';

export interface WeeklyRunOptions {
  workers: number;
  /** Week-seed check runs per strategy bot (tests shrink it). */
  seedRuns?: number;
  log?: (line: string) => void;
}

export interface WeeklyRunResult {
  results: WeekResult[];
  /** Report files written. */
  paths: string[];
  pass: boolean;
}

/** Plays the week(s) in `args` and writes `<out>/weekly-<w>.md` or `<out>/weekly-sweep.md` (+ .json). */
export async function runWeeklyMode(args: BalanceArgs, bots: readonly BotDef[], opts: WeeklyRunOptions): Promise<WeeklyRunResult> {
  const log = opts.log ?? ((line: string) => console.error(line));
  const range = args.weeklySweep ?? (args.weekly !== null ? { from: args.weekly, to: args.weekly } : null);
  if (range === null) throw new Error('runWeeklyMode needs --weekly or --weekly-sweep');
  const weeks = Array.from({ length: range.to - range.from + 1 }, (_, i) => weekJobs(range.from + i, args, bots, opts.seedRuns ?? WEEKLY_GATE.seedRuns));
  const jobs: RunJob[] = weeks.flatMap((w) => [...w.main, ...w.seedCheck, ...w.baseline]);
  const extra = weeks.some((w) => w.sprint) ? 'sprints: + the same runs without twists' : '+ week-seed checks';
  log(`weekly: weeks ${range.from}..${range.to}, ${jobs.length} games (${bots.map((b) => b.id).join(', ')} × ${args.runs} ${extra}), ${opts.workers} worker(s)`);

  const t0 = performance.now();
  let shown = 0;
  const records = await runJobs(jobs, opts.workers, (done, total) => {
    const step = Math.floor((done * 20) / total);
    if (step > shown || done === total) {
      shown = step;
      log(`  ${done}/${total} games (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
    }
  });
  const wallMs = performance.now() - t0;

  const results: WeekResult[] = [];
  let at = 0;
  for (const w of weeks) {
    const main = records.slice(at, at + w.main.length);
    at += w.main.length;
    const seed = records.slice(at, at + w.seedCheck.length);
    at += w.seedCheck.length;
    const baseline = records.slice(at, at + w.baseline.length);
    at += w.baseline.length;
    results.push(w.sprint ? evaluateSprintWeek(w.challenge, bots, main, baseline) : evaluateWeek(w.challenge, bots, main, seed));
  }

  mkdirSync(args.out, { recursive: true });
  const command = commandLine(args);
  const paths: string[] = [];
  if (args.weeklySweep !== null) {
    const timing = `${jobs.length} games in ${(wallMs / 1000).toFixed(0)} s wall (${opts.workers} workers).`;
    const md = join(args.out, 'weekly-sweep.md');
    writeFileSync(md, renderSweepReport(results, bots.map((b) => b.id), command, timing) + '\n');
    const json = join(args.out, 'weekly-sweep.json');
    writeFileSync(json, JSON.stringify({ command, results }, null, 1) + '\n');
    paths.push(md, json);
  } else {
    const r = results[0] as WeekResult;
    const md = join(args.out, `weekly-${r.challenge.weekIndex}.md`);
    writeFileSync(md, renderWeekReport(r, command) + '\n');
    paths.push(md);
  }
  for (const r of results) {
    const head = r.sprint
      ? `best ${r.bestBot ?? '-'} median ${Math.round(r.best)}; ${r.sprint.dropBot ?? '?'} ${r.sprint.baselineBest === null ? '?' : Math.round(r.sprint.baselineBest)} without twists, paired drop ${r.sprint.drop === null ? '?' : `${(r.sprint.drop * 100).toFixed(1)}%`}`
      : `best ${r.bestBot ?? '-'} ${(100 * r.best).toFixed(0)}%, max ${(100 * r.max).toFixed(0)}%`;
    log(`${r.pass ? 'PASS' : 'FAIL'} week ${r.challenge.weekIndex}: ${head}${r.pass ? '' : ` — ${r.reasons.join('; ')}`}`);
  }
  return { results, paths, pass: results.every((r) => r.pass) };
}

/** M39 G `--sprint-targets`: plays the calibration and writes `<out>/sprint-targets.md` (+ .json). */
export async function runSprintTargets(args: BalanceArgs, bots: readonly BotDef[], opts: WeeklyRunOptions): Promise<{ rows: SprintTargetRow[]; paths: string[] }> {
  const log = opts.log ?? ((line: string) => console.error(line));
  const sets = sprintTargetJobs(args, bots, BALANCE.weekly.scenarioPool);
  const jobs = sets.flatMap((s) => s.jobs);
  log(`sprint targets: ${sets.length} scenarios, ${jobs.length} games, ${opts.workers} worker(s)`);
  const t0 = performance.now();
  const records = await runJobs(jobs, opts.workers, (done, total) => {
    if (done === total || done % Math.max(1, Math.floor(total / 10)) === 0) log(`  ${done}/${total} games (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  });
  const rows = sprintTargetRows(
    sets,
    records,
    bots,
    (era) => eraScale(era, BALANCE),
    (id) => gameData.scenarios.find((x) => x.id === id)?.sprintTarget ?? null,
  );
  mkdirSync(args.out, { recursive: true });
  const command = commandLine(args);
  const md = join(args.out, 'sprint-targets.md');
  writeFileSync(md, renderSprintTargets(rows, bots.map((b) => b.id), command) + '\n');
  const json = join(args.out, 'sprint-targets.json');
  writeFileSync(json, JSON.stringify({ command, rows }, null, 1) + '\n');
  return { rows, paths: [md, json] };
}
