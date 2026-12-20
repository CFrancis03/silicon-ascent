// Harness glue that doesn't touch the filesystem or threads: job list, fingerprint, report assembly.
import { gameData } from '../../src/data';
import type { GameData } from '../../src/sim';
import type { BalanceArgs } from './args';
import type { BotDef } from './bots/types';
import { evaluateRequirements } from './requirements';
import type { ReportInput, ReportTiming } from './report';
import { digest } from './seeds';
import { summarizeBot, toResultSet } from './summary';
import { degenerateWatch, difficultyRates, doctrineLift, weakBotAlarm } from './watch';
import type { DifficultyRates } from './watch';
import type { RunJob, RunRecord } from './types';

/** All (bot, run) jobs in report order: bots in the given order, run indices ascending. */
export function buildJobs(
  args: Pick<BalanceArgs, 'runs' | 'seed' | 'difficulty' | 'maxTicks'> & Partial<Pick<BalanceArgs, 'shadowMilestones' | 'noLabs' | 'scenarioId' | 'weekly'>>,
  bots: readonly BotDef[],
): RunJob[] {
  const jobs: RunJob[] = [];
  for (const b of bots) {
    for (let i = 0; i < args.runs; i++) {
      const job: RunJob = { botId: b.id, runIndex: i, baseSeed: args.seed, difficulty: args.difficulty, maxTicks: args.maxTicks };
      if (args.shadowMilestones === true) job.shadowMilestones = true;
      // A weekly job names the week (its scenario comes from the challenge); otherwise an explicit scenario.
      if (args.weekly !== undefined && args.weekly !== null) job.weekly = args.weekly;
      else if (args.scenarioId !== undefined && args.scenarioId !== null) job.scenarioId = args.scenarioId;
      if (args.noLabs === true) job.noLabs = true;
      jobs.push(job);
    }
  }
  return jobs;
}

/** Hash of every run's deterministic content (everything but wall time and the display-only bankruptcy cause). */
export function fingerprint(records: readonly RunRecord[]): string {
  return digest(JSON.stringify(records.map(({ wallMs: _wallMs, bankruptcyCause: _cause, ...rest }) => rest)));
}

/** The reproducible command line (no --workers/--out: they don't change the numbers). */
export function commandLine(args: BalanceArgs): string {
  const parts = ['npm run balance --', `--runs ${args.runs}`];
  if (args.sprintTargets) parts.push('--sprint-targets');
  else if (args.weeklySweep !== null) parts.push(`--weekly-sweep ${args.weeklySweep.from}..${args.weeklySweep.to}`);
  else if (args.weekly !== null) parts.push(`--weekly ${args.weekly}`);
  else parts.push(`--difficulty ${args.difficulty}`);
  parts.push(`--seed ${args.seed}`);
  if (args.weekly === null && args.scenarioId !== null) parts.push(`--scenario ${args.scenarioId}`);
  if (args.bots !== null) parts.push(`--bots ${args.bots.join(',')}`);
  if (args.maxTicks !== null) parts.push(`--max-ticks ${args.maxTicks}`);
  if (args.shadowMilestones) parts.push('--shadow-milestones');
  if (args.noLabs) parts.push('--no-labs');
  return parts.join(' ');
}

export interface GitInfo {
  commit: string | null;
  dirty: boolean;
}

export function assembleReport(
  args: BalanceArgs,
  bots: readonly BotDef[],
  records: readonly RunRecord[],
  timing: ReportTiming,
  git: GitInfo,
  data: GameData = gameData,
  /** Rates saved by the last run at the other difficulty (weak-bot alarm), if any. */
  other: DifficultyRates | null = null,
): ReportInput {
  const summaries = bots.map((b) => summarizeBot(b, records));
  const nodeName = new Map(data.techTree.map((n) => [n.id, n.name]));
  const doctrineGroups = data.doctrineGroups.map((g) => ({
    id: g.id,
    name: g.name,
    options: g.options.map((id) => ({ id, name: nodeName.get(id) ?? id })),
  }));
  const doctrines = data.doctrineGroups.flatMap((g) => g.options);
  const requirements = evaluateRequirements({
    bots: summaries.map(toResultSet),
    doctrines,
    difficulty: args.difficulty,
  });
  const watch = degenerateWatch(records, bots, { nodeCount: data.techTree.filter((n) => !n.starting).length });
  const lift = doctrineLift(records, doctrines);
  const fp = fingerprint(records);
  const rates = difficultyRates(args.difficulty, fp, args.runs, summaries);
  const normal = args.difficulty === 'normal' ? rates : (other?.difficulty === 'normal' ? other : null);
  const hard = args.difficulty === 'hard' ? rates : (other?.difficulty === 'hard' ? other : null);
  const weak = weakBotAlarm(normal, hard);
  return {
    meta: {
      command: commandLine(args),
      runsPerBot: args.runs,
      difficulty: args.difficulty,
      seed: args.seed,
      maxTicks: args.maxTicks,
      commit: git.commit,
      dirty: git.dirty,
      fingerprint: fp,
      doctrineGroups,
    },
    bots: summaries,
    requirements,
    watch,
    weak,
    lift,
    rates,
    runs: [...records],
    timing,
  };
}
