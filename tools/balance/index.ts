// Balance harness entry point:
//   npm run balance -- --runs N --difficulty D --seed S [--bots a,b,c] [--workers K] [--out DIR] [--max-ticks T]
// Plays N games per bot (seeds derived from S + bot + run index) across worker threads and writes
// <out>/balance-latest.md and <out>/balance-latest.json, plus <out>/balance-<difficulty>.json (per-bot rates, read
// back by a run at the other difficulty for the weak-bot alarm). Same args → same numbers, whatever the worker count.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { parseBalanceArgs } from './args';
import { resolveBots } from './bots/registry';
import { assembleReport, buildJobs } from './harness';
import type { GitInfo } from './harness';
import { runJobs } from './pool';
import { buildJson, renderMarkdown, stringifyJson } from './report';
import type { DifficultyRates } from './watch';
import { runSprintTargets, runWeeklyMode } from './weeklyRun';

function gitInfo(): GitInfo {
  try {
    const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const status = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return { commit, dirty: status.trim() !== '' };
  } catch {
    return { commit: null, dirty: false };
  }
}

/** Per-bot rates saved by the last run at another difficulty (weak-bot alarm); null if missing or unreadable. */
function loadRates(path: string): DifficultyRates | null {
  if (!existsSync(path)) return null;
  try {
    const v = JSON.parse(readFileSync(path, 'utf8')) as DifficultyRates;
    return typeof v === 'object' && v !== null && typeof v.rates === 'object' ? v : null;
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const args = parseBalanceArgs(process.argv.slice(2));
  const bots = resolveBots(args.bots);
  const workers = args.workers ?? availableParallelism();
  // M39 G: weekly sprint target calibration (its own report, no gate).
  if (args.sprintTargets) {
    const r = await runSprintTargets(args, bots, { workers });
    console.log(`wrote ${r.paths.join(' and ')}`);
    for (const row of r.rows) console.log(`${row.scenarioId}: suggested ${row.suggested === null ? '-' : Math.round(row.suggested)} (now ${String(row.current)}, median score ${String(row.medianScore)})`);
    return;
  }
  // Weekly challenge (weekly-m36.md §11): its own report and gate; exits non-zero when a week fails.
  if (args.weekly !== null || args.weeklySweep !== null) {
    const r = await runWeeklyMode(args, bots, { workers });
    console.log(`wrote ${r.paths.join(' and ')}; ${r.results.filter((x) => x.pass).length}/${r.results.length} weeks pass`);
    if (!r.pass) process.exitCode = 1;
    return;
  }
  const jobs = buildJobs(args, bots);
  const start = args.scenarioId !== null ? `, scenario ${args.scenarioId}` : '';
  console.error(`balance: ${jobs.length} games (${bots.map((b) => b.id).join(', ')} × ${args.runs}), ${args.difficulty}${start}, seed ${args.seed}, ${workers} worker(s)`);

  let lastShown = 0;
  const t0 = performance.now();
  const records = await runJobs(jobs, workers, (done, total) => {
    const tenth = Math.floor((done * 10) / total);
    if (tenth > lastShown || done === total) {
      lastShown = tenth;
      console.error(`  ${done}/${total} games (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
    }
  });
  const wallMs = performance.now() - t0;

  const otherDifficulty = args.difficulty === 'hard' ? 'normal' : 'hard';
  const report = assembleReport(
    args,
    bots,
    records,
    { workers: Math.min(workers, jobs.length), wallMs, games: records.length, ticks: records.reduce((a, r) => a + r.endTick, 0) },
    gitInfo(),
    undefined,
    loadRates(join(args.out, `balance-${otherDifficulty}.json`)),
  );
  mkdirSync(args.out, { recursive: true });
  // Per-difficulty rates feed the weak-bot alarm of garage runs only (a scenario run would overwrite them).
  if (args.scenarioId === null && (args.difficulty === 'normal' || args.difficulty === 'hard')) {
    writeFileSync(join(args.out, `balance-${args.difficulty}.json`), JSON.stringify(report.rates, null, 1) + '\n');
  }
  const mdPath = join(args.out, 'balance-latest.md');
  const jsonPath = join(args.out, 'balance-latest.json');
  writeFileSync(mdPath, renderMarkdown(report) + '\n');
  writeFileSync(jsonPath, stringifyJson(buildJson(report)));

  for (const r of report.requirements) console.log(`${r.status.padEnd(7)} ${r.requirement} — ${r.measured}`);
  const errors = report.bots.reduce((a, b) => a + b.errors, 0);
  console.log(
    `wrote ${mdPath} and ${jsonPath}; fingerprint ${report.meta.fingerprint}; ` +
      `${(wallMs / 1000).toFixed(1)} s wall, ${(wallMs / Math.max(1, records.length)).toFixed(1)} ms/game` +
      (errors > 0 ? `; ${errors} run(s) errored` : ''),
  );
  if (errors > 0) process.exitCode = 1;
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
