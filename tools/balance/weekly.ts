// Weekly challenge harness (docs/specs/weekly-m36.md §11): one week (`--weekly W`) or a sweep (`--weekly-sweep A..B`).
// Each week plays every bot `runs` times on derived seeds plus the week-seed check (each strategy bot × WEEKLY_GATE.seedRuns
// bot seeds on the week's own seed), then applies the gate. Pure helpers here; index.ts does the IO.
import { weeklyChallenge } from '../../src/sim';
import type { WeeklyChallenge } from '../../src/sim';
import type { BalanceArgs } from './args';
import { STRATEGY_BOTS } from './bots/registry';
import type { BotDef } from './bots/types';
import { fingerprint } from './harness';
import { pct } from './stats';
import type { RunJob, RunRecord } from './types';

/** The weekly gate (weekly-m36.md §11): design requirements, not tuning knobs. */
export const WEEKLY_GATE = {
  /** The best strategy bot wins at least this share of its runs... */
  minBestWin: 0.15,
  /** ...and no bot wins more than this share. */
  maxWin: 0.85,
  /** Week-seed check: bot seeds per strategy bot on the week's own seed, and the wins needed in total. */
  seedRuns: 10,
  minSeedWins: 1,
} as const;

/** Run index offset of the week-seed check jobs (their bot seeds differ from the main runs'). */
const SEED_CHECK_RUN_OFFSET = 1_000_000;

const STRATEGY_IDS: ReadonlySet<string> = new Set(STRATEGY_BOTS.map((b) => b.id));

export interface WeekJobs {
  challenge: WeeklyChallenge;
  /** bots × runs on derived seeds. */
  main: RunJob[];
  /** Strategy bots × seedRuns on the week's seed. */
  seedCheck: RunJob[];
}

/** Every job of week `w`. */
export function weekJobs(w: number, args: Pick<BalanceArgs, 'runs' | 'seed' | 'maxTicks'>, bots: readonly BotDef[], seedRuns: number = WEEKLY_GATE.seedRuns): WeekJobs {
  const c = weeklyChallenge(w);
  const base = { baseSeed: args.seed, difficulty: c.difficulty, maxTicks: args.maxTicks, weekly: w };
  const main: RunJob[] = [];
  for (const b of bots) for (let i = 0; i < args.runs; i++) main.push({ ...base, botId: b.id, runIndex: i });
  const seedCheck: RunJob[] = [];
  for (const b of bots) {
    if (!STRATEGY_IDS.has(b.id)) continue;
    for (let i = 0; i < seedRuns; i++) seedCheck.push({ ...base, botId: b.id, runIndex: SEED_CHECK_RUN_OFFSET + i, gameSeed: c.seed });
  }
  return { challenge: c, main, seedCheck };
}

export interface BotWeekRate {
  id: string;
  strategy: boolean;
  runs: number;
  wins: number;
  /** wins / finished runs (0 when none finished). */
  rate: number;
  errors: number;
}

export interface WeekResult {
  challenge: WeeklyChallenge;
  bots: BotWeekRate[];
  /** Best strategy bot win rate (0 with no strategy bot). */
  best: number;
  bestBot: string | null;
  /** Highest win rate of any bot, and that bot. */
  max: number;
  maxBot: string | null;
  seedCheck: { runs: number; wins: number };
  pass: boolean;
  /** Why the week fails (empty when it passes). */
  reasons: string[];
  fingerprint: string;
}

/** Win rates and the gate for one week's records (main runs and week-seed runs). */
export function evaluateWeek(
  challenge: WeeklyChallenge,
  bots: readonly Pick<BotDef, 'id'>[],
  main: readonly RunRecord[],
  seedCheck: readonly RunRecord[],
  strategyIds: ReadonlySet<string> = STRATEGY_IDS,
): WeekResult {
  const rates: BotWeekRate[] = bots.map((b) => {
    const mine = main.filter((r) => r.bot === b.id);
    const done = mine.filter((r) => r.outcome === 'won' || r.outcome === 'lost');
    const wins = done.filter((r) => r.outcome === 'won').length;
    return { id: b.id, strategy: strategyIds.has(b.id), runs: done.length, wins, rate: done.length > 0 ? wins / done.length : 0, errors: mine.filter((r) => r.outcome === 'error').length };
  });
  let best = 0;
  let bestBot: string | null = null;
  let max = 0;
  let maxBot: string | null = null;
  for (const r of rates) {
    if (r.strategy && (bestBot === null || r.rate > best)) [best, bestBot] = [r.rate, r.id];
    if (maxBot === null || r.rate > max) [max, maxBot] = [r.rate, r.id];
  }
  const seedWins = seedCheck.filter((r) => r.outcome === 'won').length;
  const reasons: string[] = [];
  if (best < WEEKLY_GATE.minBestWin) reasons.push(`best strategy bot ${bestBot ?? 'none'} wins ${pct(best)} < ${pct(WEEKLY_GATE.minBestWin)}`);
  if (max > WEEKLY_GATE.maxWin) reasons.push(`${maxBot ?? '?'} wins ${pct(max)} > ${pct(WEEKLY_GATE.maxWin)}`);
  if (seedCheck.length > 0 && seedWins < WEEKLY_GATE.minSeedWins) reasons.push(`week seed ${challenge.seed}: ${seedWins} wins in ${seedCheck.length} runs`);
  const errors = rates.reduce((a, r) => a + r.errors, 0) + seedCheck.filter((r) => r.outcome === 'error').length;
  if (errors > 0) reasons.push(`${errors} run(s) errored`);
  return {
    challenge,
    bots: rates,
    best,
    bestBot,
    max,
    maxBot,
    seedCheck: { runs: seedCheck.length, wins: seedWins },
    pass: reasons.length === 0,
    reasons,
    fingerprint: fingerprint([...main, ...seedCheck]),
  };
}

function challengeText(c: WeeklyChallenge): string {
  return `${c.scenarioId} · ${c.difficulty} · ${c.mutatorIds.join(' + ')}`;
}

/** Markdown report of one week (`reports/weekly-<w>.md`). */
export function renderWeekReport(r: WeekResult, command: string): string {
  const c = r.challenge;
  const lines = [
    `# Weekly challenge, week ${c.weekIndex}`,
    '',
    `\`${command}\``,
    '',
    `Challenge: ${challengeText(c)} (seed ${c.seed}). Fingerprint ${r.fingerprint}.`,
    '',
    '| Bot | Finished runs | Wins | Win % |',
    '|---|---:|---:|---:|',
    ...r.bots.map((b) => `| ${b.id}${b.strategy ? '' : ' (not strategy)'} | ${b.runs} | ${b.wins} | ${pct(b.rate)} |`),
    '',
    `Week-seed check: ${r.seedCheck.wins} wins in ${r.seedCheck.runs} runs on seed ${c.seed}.`,
    '',
    `Gate (best strategy bot ≥ ${pct(WEEKLY_GATE.minBestWin)}, no bot > ${pct(WEEKLY_GATE.maxWin)}, ≥ ${WEEKLY_GATE.minSeedWins} week-seed win): ` +
      (r.pass ? 'PASS' : `FAIL (${r.reasons.join('; ')})`),
  ];
  return lines.join('\n');
}

/** Markdown table of a sweep (`reports/weekly-sweep.md`): one row per week. */
export function renderSweepReport(results: readonly WeekResult[], botIds: readonly string[], command: string, timing: string): string {
  const pass = results.filter((r) => r.pass).length;
  const worst = [...results].sort((a, b) => a.best - b.best)[0];
  const hottest = [...results].sort((a, b) => b.max - a.max)[0];
  const lines = [
    '# Weekly challenge sweep',
    '',
    `\`${command}\``,
    '',
    `${pass}/${results.length} weeks pass. Gate per week: the best strategy bot wins ≥ ${pct(WEEKLY_GATE.minBestWin)}, no bot wins > ${pct(WEEKLY_GATE.maxWin)}, and ` +
      `the week's own seed gives ≥ ${WEEKLY_GATE.minSeedWins} win in ${WEEKLY_GATE.seedRuns} bot seeds per strategy bot.`,
    worst ? `Lowest best-bot rate: week ${worst.challenge.weekIndex} (${pct(worst.best)}, ${challengeText(worst.challenge)}).` : '',
    hottest ? `Highest single-bot rate: week ${hottest.challenge.weekIndex} (${hottest.maxBot ?? '?'} ${pct(hottest.max)}, ${challengeText(hottest.challenge)}).` : '',
    timing,
    '',
    `| Week | Scenario | Difficulty | Mutators | ${botIds.join(' | ')} | Week seed | Result |`,
    `|---:|---|---|---|${botIds.map(() => '---:').join('|')}|---:|---|`,
    ...results.map((r) => {
      const c = r.challenge;
      const cells = botIds.map((id) => {
        const b = r.bots.find((x) => x.id === id);
        return b ? pct(b.rate) : '–';
      });
      const seed = `${r.seedCheck.wins}/${r.seedCheck.runs}`;
      return `| ${c.weekIndex} | ${c.scenarioId} | ${c.difficulty} | ${c.mutatorIds.join(' + ')} | ${cells.join(' | ')} | ${seed} | ${r.pass ? 'PASS' : `FAIL: ${r.reasons.join('; ')}`} |`;
    }),
  ];
  return lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n');
}
