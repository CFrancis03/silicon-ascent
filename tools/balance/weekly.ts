// Weekly challenge harness (docs/specs/weekly-m36.md §11): one week (`--weekly W`) or a sweep (`--weekly-sweep A..B`).
// Each week plays every bot `runs` times on derived seeds plus the week-seed check (each strategy bot × WEEKLY_GATE.seedRuns
// bot seeds on the week's own seed), then applies the gate. M39 G (m39-living-market.md §G): a sprint week instead
// plays every bot `runs` times with the week's twists and the same seeds without them, and applies the sprint gate on
// median scores. Pure helpers here; index.ts does the IO.
import { challengeSprint, weeklyChallenge } from '../../src/sim';
import type { Balance, DeepReadonly, WeeklyChallenge } from '../../src/sim';
import { BALANCE } from '../../src/data/balance';
import { gameData } from '../../src/data';
import type { BalanceArgs } from './args';
import { STRATEGY_BOTS } from './bots/registry';
import type { BotDef } from './bots/types';
import { fingerprint } from './harness';
import { median, pct } from './stats';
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

/**
 * The sprint gate (m39-living-market.md §G, replaces the win-rate gate for sprints): design requirements, not tuning
 * knobs. Per week: the best strategy bot's median score in [minBest, maxBest] (par ≈ 1,000); no bot's median above
 * maxRatio × another's; the twists lower the best bot's median by at least minTwistDrop against the same seeds
 * without them.
 */
export const SPRINT_GATE = {
  minBest: 700,
  maxBest: 2000,
  maxRatio: 3,
  minTwistDrop: 0.1,
  /**
   * Runs per bot the gate is read at (lead decision 2026-12-20): bot medians swing 20–40% at 10–20 runs, so the
   * report flags sweeps below this as indicative only.
   */
  runs: 50,
} as const;

/** Run index offset of the week-seed check jobs (their bot seeds differ from the main runs'). */
const SEED_CHECK_RUN_OFFSET = 1_000_000;

const STRATEGY_IDS: ReadonlySet<string> = new Set(STRATEGY_BOTS.map((b) => b.id));

export interface WeekJobs {
  challenge: WeeklyChallenge;
  /** M39 G: the week is a sprint (scored on founder value; the sprint gate applies). */
  sprint: boolean;
  /** bots × runs on derived seeds. */
  main: RunJob[];
  /** Strategy bots × seedRuns on the week's seed (win-rate weeks only). */
  seedCheck: RunJob[];
  /** M39 G sprint weeks: the main jobs again without the twists (same seeds). Empty otherwise. */
  baseline: RunJob[];
}

/** Every job of week `w`. */
export function weekJobs(
  w: number,
  args: Pick<BalanceArgs, 'runs' | 'seed' | 'maxTicks'>,
  bots: readonly BotDef[],
  seedRuns: number = WEEKLY_GATE.seedRuns,
  balance: DeepReadonly<Balance> = BALANCE,
): WeekJobs {
  const c = weeklyChallenge(w, gameData, balance);
  const sprint = challengeSprint(c, gameData, balance) !== null;
  const base = { baseSeed: args.seed, difficulty: c.difficulty, maxTicks: args.maxTicks, weekly: w };
  const main: RunJob[] = [];
  for (const b of bots) for (let i = 0; i < args.runs; i++) main.push({ ...base, botId: b.id, runIndex: i });
  const seedCheck: RunJob[] = [];
  const baseline: RunJob[] = sprint ? main.map((j) => ({ ...j, weeklyMutatorIds: [] })) : [];
  if (!sprint) {
    for (const b of bots) {
      if (!STRATEGY_IDS.has(b.id)) continue;
      for (let i = 0; i < seedRuns; i++) seedCheck.push({ ...base, botId: b.id, runIndex: SEED_CHECK_RUN_OFFSET + i, gameSeed: c.seed });
    }
  }
  return { challenge: c, sprint, main, seedCheck, baseline };
}

export interface BotWeekRate {
  id: string;
  strategy: boolean;
  runs: number;
  wins: number;
  /** wins / finished runs (0 when none finished). */
  rate: number;
  errors: number;
  /** M39 G sprint weeks: median score of the finished runs, and the same without the twists (null otherwise). */
  median?: number | null;
  baselineMedian?: number | null;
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
  /**
   * M39 G sprint weeks: `best`/`max` above are then median scores (with the twists). `dropBot` is the strategy bot
   * best without the twists, `baselineBest` its median without them, `drop` the median over paired seeds of
   * (without − with) ÷ baselineBest, and `ratio` the highest median over the lowest.
   */
  sprint?: { baselineBest: number | null; dropBot: string | null; drop: number | null; ratio: number | null };
}

/** Median sprint score of a bot's finished runs (null when none finished). */
function sprintMedian(records: readonly RunRecord[]): number | null {
  const scores = records.filter((r) => (r.outcome === 'won' || r.outcome === 'lost') && r.sprint !== undefined).map((r) => r.sprint?.score ?? 0);
  return median(scores);
}

/** Finished sprint score by run index for one bot. */
function scoresByRun(records: readonly RunRecord[], bot: string): Map<number, number> {
  const out = new Map<number, number>();
  for (const r of records) if (r.bot === bot && (r.outcome === 'won' || r.outcome === 'lost') && r.sprint !== undefined) out.set(r.run, r.sprint.score);
  return out;
}

/** Median over the run indices both sets finished of (without − with), ÷ `scale` (null when none pair up). */
export function pairedDrop(bot: string, main: readonly RunRecord[], baseline: readonly RunRecord[], scale: number): number | null {
  const withT = scoresByRun(main, bot);
  const diffs: number[] = [];
  for (const [run, without] of scoresByRun(baseline, bot)) {
    const w = withT.get(run);
    if (w !== undefined) diffs.push(without - w);
  }
  const m = median(diffs);
  return m === null ? null : m / scale;
}

/**
 * M39 G: the sprint gate for one week (SPRINT_GATE): median scores per bot with and without the twists (`baseline`:
 * the same jobs without them).
 */
export function evaluateSprintWeek(
  challenge: WeeklyChallenge,
  bots: readonly Pick<BotDef, 'id'>[],
  main: readonly RunRecord[],
  baseline: readonly RunRecord[],
  strategyIds: ReadonlySet<string> = STRATEGY_IDS,
): WeekResult {
  const G = SPRINT_GATE;
  const rates: BotWeekRate[] = bots.map((b) => {
    const mine = main.filter((r) => r.bot === b.id);
    const done = mine.filter((r) => r.outcome === 'won' || r.outcome === 'lost');
    return {
      id: b.id,
      strategy: strategyIds.has(b.id),
      runs: done.length,
      wins: 0,
      rate: 0,
      errors: mine.filter((r) => r.outcome === 'error').length + baseline.filter((r) => r.bot === b.id && r.outcome === 'error').length,
      median: sprintMedian(mine),
      baselineMedian: sprintMedian(baseline.filter((r) => r.bot === b.id)),
    };
  });
  let best = 0;
  let bestBot: string | null = null;
  let max = 0;
  let maxBot: string | null = null;
  let min: number | null = null;
  for (const r of rates) {
    const m = r.median ?? null;
    if (m === null) continue;
    if (r.strategy && (bestBot === null || m > best)) [best, bestBot] = [m, r.id];
    if (maxBot === null || m > max) [max, maxBot] = [m, r.id];
    min = min === null ? m : Math.min(min, m);
  }
  // The twist drop is read on the strategy bot that is best without the twists, per seed: the median of the paired
  // differences (same bot, same run index, with and without) over that bot's median without them.
  let dropBot: string | null = null;
  let baselineBest: number | null = null;
  for (const r of rates) {
    const m = r.baselineMedian ?? null;
    if (m === null || !r.strategy) continue;
    if (baselineBest === null || m > baselineBest) [baselineBest, dropBot] = [m, r.id];
  }
  const drop = dropBot !== null && baselineBest !== null && baselineBest > 0 ? pairedDrop(dropBot, main, baseline, baselineBest) : null;
  const ratio = min === null ? null : min > 0 ? max / min : max > 0 ? Number.POSITIVE_INFINITY : 1;
  const reasons: string[] = [];
  const f0 = (x: number): string => Math.round(x).toLocaleString('en-US');
  if (bestBot === null) reasons.push('no strategy bot finished a run');
  else if (best < G.minBest || best > G.maxBest) reasons.push(`best strategy bot ${bestBot} median ${f0(best)} outside [${f0(G.minBest)}, ${f0(G.maxBest)}]`);
  if (ratio !== null && ratio > G.maxRatio) reasons.push(`medians spread ${Number.isFinite(ratio) ? `${ratio.toFixed(2)}×` : 'vs 0'} > ${G.maxRatio}×`);
  if (drop === null || drop < G.minTwistDrop) {
    reasons.push(`twists lower ${dropBot ?? '?'}'s score ${drop === null ? 'by ?' : pct(drop)} per seed < ${pct(G.minTwistDrop)} (median ${baselineBest === null ? '?' : f0(baselineBest)} without them)`);
  }
  const errors = rates.reduce((a, r) => a + r.errors, 0);
  if (errors > 0) reasons.push(`${errors} run(s) errored`);
  return {
    challenge,
    bots: rates,
    best,
    bestBot,
    max,
    maxBot,
    seedCheck: { runs: 0, wins: 0 },
    pass: reasons.length === 0,
    reasons,
    fingerprint: fingerprint([...main, ...baseline]),
    sprint: { baselineBest, dropBot, drop, ratio },
  };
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

const fmtScore = (x: number | null | undefined): string => (x === null || x === undefined ? '–' : Math.round(x).toLocaleString('en-US'));

/** M39 G: the sprint-gate sentence. */
function sprintGateText(): string {
  const G = SPRINT_GATE;
  return (
    `best strategy bot's median score in [${fmtScore(G.minBest)}, ${fmtScore(G.maxBest)}], no bot's median > ${G.maxRatio}× another's, ` +
    `the twists lower the score of the bot best without them ≥ ${pct(G.minTwistDrop)} (median paired drop per seed ÷ its median without twists; read at ≥ ${G.runs} runs per bot)`
  );
}

/** Markdown report of one week (`reports/weekly-<w>.md`). */
export function renderWeekReport(r: WeekResult, command: string): string {
  const c = r.challenge;
  if (r.sprint !== undefined) {
    return [
      `# Weekly sprint, week ${c.weekIndex}`,
      '',
      `\`${command}\``,
      '',
      `Challenge: ${challengeText(c)} (seed ${c.seed}). Fingerprint ${r.fingerprint}.`,
      '',
      '| Bot | Finished runs | Median score | Without twists |',
      '|---|---:|---:|---:|',
      ...r.bots.map((b) => `| ${b.id}${b.strategy ? '' : ' (not strategy)'} | ${b.runs} | ${fmtScore(b.median)} | ${fmtScore(b.baselineMedian)} |`),
      '',
      `Gate (${sprintGateText()}): ${r.pass ? 'PASS' : `FAIL (${r.reasons.join('; ')})`}`,
    ].join('\n');
  }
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

/** Fewest finished runs of any bot in any week (Infinity with no rows). */
function fewestRuns(results: readonly WeekResult[]): number {
  return Math.min(...results.flatMap((r) => r.bots.map((b) => b.runs)));
}

/** M39 G: the sprint sweep table (median score per bot, with / without twists). */
function renderSprintSweep(results: readonly WeekResult[], botIds: readonly string[], command: string, timing: string): string {
  const pass = results.filter((r) => r.pass).length;
  const lowest = [...results].sort((a, b) => a.best - b.best)[0];
  const highest = [...results].sort((a, b) => b.best - a.best)[0];
  const lines = [
    '# Weekly sprint sweep',
    '',
    `\`${command}\``,
    '',
    `${pass}/${results.length} weeks pass. Gate per week: ${sprintGateText()}. Cells: median score with twists / without.`,
    fewestRuns(results) < SPRINT_GATE.runs ? `Indicative only: fewer than ${SPRINT_GATE.runs} finished runs per bot (fewest ${fewestRuns(results)}).` : '',
    lowest ? `Lowest best-bot median: week ${lowest.challenge.weekIndex} (${lowest.bestBot ?? '?'} ${fmtScore(lowest.best)}, ${challengeText(lowest.challenge)}).` : '',
    highest ? `Highest best-bot median: week ${highest.challenge.weekIndex} (${highest.bestBot ?? '?'} ${fmtScore(highest.best)}, ${challengeText(highest.challenge)}).` : '',
    timing,
    '',
    `| Week | Scenario | Difficulty | Mutators | ${botIds.join(' | ')} | Twist drop | Spread | Result |`,
    `|---:|---|---|---|${botIds.map(() => '---:').join('|')}|---:|---:|---|`,
    ...results.map((r) => {
      const c = r.challenge;
      const cells = botIds.map((id) => {
        const b = r.bots.find((x) => x.id === id);
        return b ? `${fmtScore(b.median)} / ${fmtScore(b.baselineMedian)}` : '–';
      });
      const drop = r.sprint?.drop;
      const dropBot = r.sprint?.dropBot ?? '?';
      const ratio = r.sprint?.ratio;
      const spread = ratio === null || ratio === undefined ? '–' : Number.isFinite(ratio) ? `${ratio.toFixed(2)}×` : '∞';
      return `| ${c.weekIndex} | ${c.scenarioId} | ${c.difficulty} | ${c.mutatorIds.join(' + ')} | ${cells.join(' | ')} | ${drop === null || drop === undefined ? '–' : `${pct(drop)} (${dropBot})`} | ${spread} | ${r.pass ? 'PASS' : `FAIL: ${r.reasons.join('; ')}`} |`;
    }),
  ];
  return lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n');
}

/** Markdown table of a sweep (`reports/weekly-sweep.md`): one row per week. */
export function renderSweepReport(results: readonly WeekResult[], botIds: readonly string[], command: string, timing: string): string {
  if (results.length > 0 && results.every((r) => r.sprint !== undefined)) return renderSprintSweep(results, botIds, command, timing);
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

// --- M39 G sprint-target calibration (`--sprint-targets`) ---------------------------------------------------------

/** First week index <= maxWeek whose challenge is `scenarioId` on Normal (null when none). */
export function normalWeekOf(scenarioId: string, maxWeek = 2000): number | null {
  for (let w = 0; w <= maxWeek; w++) {
    const c = weeklyChallenge(w);
    if (c.scenarioId === scenarioId && c.difficulty === 'normal') return w;
  }
  return null;
}

export interface SprintTargetJobs {
  scenarioId: string;
  week: number;
  jobs: RunJob[];
}

/** For each weekly pool scenario: strategy bots x runs on a Normal week of it, played without twists. */
export function sprintTargetJobs(args: Pick<BalanceArgs, 'runs' | 'seed' | 'maxTicks'>, bots: readonly BotDef[], pool: readonly string[]): SprintTargetJobs[] {
  const out: SprintTargetJobs[] = [];
  for (const scenarioId of pool) {
    const week = normalWeekOf(scenarioId);
    if (week === null) throw new Error(`--sprint-targets: no Normal week plays ${scenarioId}`);
    const jobs: RunJob[] = [];
    for (const b of bots) {
      for (let i = 0; i < args.runs; i++) {
        jobs.push({ botId: b.id, runIndex: i, baseSeed: args.seed, difficulty: 'normal', maxTicks: args.maxTicks, weekly: week, weeklyMutatorIds: [] });
      }
    }
    out.push({ scenarioId, week, jobs });
  }
  return out;
}

export interface SprintTargetRow {
  scenarioId: string;
  week: number;
  runs: number;
  /** Median over all finished runs of calm founder wealth / eraScale(start era): the suggested sprintTarget. */
  suggested: number | null;
  /** The same per bot. */
  perBot: Record<string, number | null>;
  current: number | null;
  /** Median score at the current target. */
  medianScore: number | null;
}

/** Rows of the calibration report; `scaleOf(era)` = eraScale(era). */
export function sprintTargetRows(
  sets: readonly SprintTargetJobs[],
  records: readonly RunRecord[],
  bots: readonly Pick<BotDef, 'id'>[],
  scaleOf: (era: number) => number,
  currentOf: (scenarioId: string) => number | null,
): SprintTargetRow[] {
  let at = 0;
  return sets.map((set) => {
    const mine = records.slice(at, at + set.jobs.length);
    at += set.jobs.length;
    const done = mine.filter((r) => r.sprint !== undefined);
    const real = (r: RunRecord): number => (r.sprint ? r.sprint.wealth / scaleOf(r.sprint.startEra) : 0);
    const perBot: Record<string, number | null> = {};
    for (const b of bots) perBot[b.id] = median(done.filter((r) => r.bot === b.id).map(real));
    return {
      scenarioId: set.scenarioId,
      week: set.week,
      runs: done.length,
      suggested: median(done.map(real)),
      perBot,
      current: currentOf(set.scenarioId),
      medianScore: median(done.map((r) => r.sprint?.score ?? 0)),
    };
  });
}

/** Markdown of the calibration (`reports/sprint-targets.md`). */
export function renderSprintTargets(rows: readonly SprintTargetRow[], botIds: readonly string[], command: string): string {
  const money = (x: number | null): string => (x === null ? '–' : `$${Math.round(x).toLocaleString('en-US')}`);
  return [
    '# Weekly sprint targets',
    '',
    `\`${command}\``,
    '',
    'Normal, no twists, strategy bots. Values are calm founder wealth at the deadline ÷ eraScale(start era) (1978 $):',
    "`sprintTarget` = the median over all the bots' runs (m39-living-market.md §G).",
    '',
    `| Scenario | Week | Runs | ${botIds.join(' | ')} | Suggested | Current | Median score now |`,
    `|---|---:|---:|${botIds.map(() => '---:').join('|')}|---:|---:|---:|`,
    ...rows.map((r) => `| ${r.scenarioId} | ${r.week} | ${r.runs} | ${botIds.map((id) => money(r.perBot[id] ?? null)).join(' | ')} | ${money(r.suggested)} | ${money(r.current)} | ${fmtScore(r.medianScore)} |`),
  ].join('\n');
}
