import { gameData } from '../../src/data';
import { DIFFICULTY_LEVELS, weeklyChallenge } from '../../src/sim';
import type { Difficulty } from '../../src/sim';

export const DIFFICULTIES = DIFFICULTY_LEVELS;
export type HarnessDifficulty = Difficulty;

export interface BalanceArgs {
  /** Runs per bot. */
  runs: number;
  difficulty: HarnessDifficulty;
  /** Base seed; every game/bot seed is derived from (seed, bot, run index). */
  seed: number;
  /** Bot ids to play, in report order; null = every registered bot. */
  bots: string[] | null;
  /** worker_threads to use; null = one per CPU. 1 = play in-process. */
  workers: number | null;
  /** Directory the report files are written to. */
  out: string;
  /** Stop a game after this many ticks even if still running (debugging); null = play to the end. */
  maxTicks: number | null;
  /**
   * M27 chunk 3 pass 0 (midlate-game.md §1.6 "Calibrating the targets"): play with victory.milestones.shadow on, so
   * milestones are tracked (metrics, holds, met) but never claimed and nothing is banked.
   */
  shadowMilestones: boolean;
  /** Scenario start (progression.md §8 scenario check; neutral bonuses); null = the default garage. */
  scenarioId: string | null;
  /** Weekly challenge week index (weekly-m36.md §11): the week's scenario, mutators and difficulty; null = off. */
  weekly: number | null;
  /** Weekly sweep: every week from..to (inclusive); null = off. */
  weeklySweep: { from: number; to: number } | null;
  /** M35 (m35-leftovers.md §5): strategy bots never call setContractResearch (labs vs no-labs A/B check). */
  noLabs: boolean;
  /**
   * M39 G (m39-living-market.md §G): calibrate each weekly pool scenario's sprintTarget: the strategy bots play a Normal
   * sprint without twists (`runs` each) and the report gives the median calm founder wealth / eraScale(start era).
   */
  sprintTargets: boolean;
}

export const DEFAULT_BALANCE_ARGS: BalanceArgs = {
  runs: 200,
  difficulty: 'hard',
  seed: 1,
  bots: null,
  workers: null,
  out: 'reports',
  maxTicks: null,
  shadowMilestones: false,
  scenarioId: null,
  weekly: null,
  weeklySweep: null,
  noLabs: false,
  sprintTargets: false,
};

export const USAGE =
  'npm run balance -- [--runs N] [--difficulty story|normal|hard|brutal] [--seed S] [--bots a,b,c] [--workers K] ' +
  '[--out DIR] [--max-ticks T] [--shadow-milestones] [--no-labs] [--scenario ID] [--weekly W | --weekly-sweep A..B | --sprint-targets]';

function isDifficulty(value: string): value is HarnessDifficulty {
  return (DIFFICULTIES as readonly string[]).includes(value);
}

function parseIntArg(flag: string, value: string | undefined, min: number): number {
  if (value === undefined) throw new Error(`${flag} needs a value`);
  const n = Number(value);
  if (!Number.isInteger(n) || n < min) throw new Error(`${flag} must be an integer >= ${min}, got "${value}"`);
  return n;
}

function parseList(flag: string, value: string | undefined): string[] {
  if (value === undefined) throw new Error(`${flag} needs a value`);
  const items = value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (items.length === 0) throw new Error(`${flag} needs at least one id`);
  const seen = new Set<string>();
  for (const id of items) {
    if (seen.has(id)) throw new Error(`${flag} lists "${id}" twice`);
    seen.add(id);
  }
  return items;
}

/**
 * Parses `--runs N --difficulty D --seed S --bots a,b --workers K --out DIR --max-ticks T --shadow-milestones --no-labs`
 * (also accepts `--flag=value`). Throws on bad input. Bot ids are checked against the registry by the caller.
 */
export function parseBalanceArgs(argv: readonly string[]): BalanceArgs {
  const args: BalanceArgs = { ...DEFAULT_BALANCE_ARGS };
  let difficultyGiven = false;
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i];
    if (raw === undefined) continue;
    const eq = raw.indexOf('=');
    const flag = eq >= 0 ? raw.slice(0, eq) : raw;
    const inlineValue = eq >= 0 ? raw.slice(eq + 1) : undefined;
    const takeValue = (): string | undefined => {
      if (inlineValue !== undefined) return inlineValue;
      i += 1;
      return argv[i];
    };
    switch (flag) {
      case '--runs':
        args.runs = parseIntArg('--runs', takeValue(), 1);
        break;
      case '--seed':
        args.seed = parseIntArg('--seed', takeValue(), 0);
        break;
      case '--difficulty': {
        const value = takeValue();
        if (value === undefined || !isDifficulty(value)) {
          throw new Error(`--difficulty must be one of ${DIFFICULTIES.join(', ')}, got "${value ?? ''}"`);
        }
        args.difficulty = value;
        difficultyGiven = true;
        break;
      }
      case '--scenario': {
        const value = takeValue();
        if (value === undefined || !gameData.scenarios.some((sc) => sc.id === value)) {
          throw new Error(`--scenario must be one of ${gameData.scenarios.map((sc) => sc.id).join(', ')}, got "${value ?? ''}"`);
        }
        args.scenarioId = value;
        break;
      }
      case '--weekly':
        args.weekly = parseIntArg('--weekly', takeValue(), 0);
        break;
      case '--weekly-sweep': {
        const value = takeValue();
        const m = /^(\d+)\.\.(\d+)$/.exec(value ?? '');
        if (!m) throw new Error(`--weekly-sweep needs a week range A..B, got "${value ?? ''}"`);
        const from = Number(m[1]);
        const to = Number(m[2]);
        if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to < from) throw new Error(`--weekly-sweep range ${value ?? ''} is empty`);
        args.weeklySweep = { from, to };
        break;
      }
      case '--bots':
        args.bots = parseList('--bots', takeValue());
        break;
      case '--workers':
        args.workers = parseIntArg('--workers', takeValue(), 1);
        break;
      case '--out': {
        const value = takeValue();
        if (value === undefined || value.trim() === '') throw new Error('--out needs a directory');
        args.out = value;
        break;
      }
      case '--max-ticks':
        args.maxTicks = parseIntArg('--max-ticks', takeValue(), 1);
        break;
      case '--shadow-milestones':
        if (inlineValue !== undefined) throw new Error('--shadow-milestones takes no value');
        args.shadowMilestones = true;
        break;
      case '--no-labs':
        if (inlineValue !== undefined) throw new Error('--no-labs takes no value');
        args.noLabs = true;
        break;
      case '--sprint-targets':
        if (inlineValue !== undefined) throw new Error('--sprint-targets takes no value');
        args.sprintTargets = true;
        break;
      default:
        throw new Error(`Unknown argument "${raw}"\nUsage: ${USAGE}`);
    }
  }
  const weeklyMode = args.weekly !== null || args.weeklySweep !== null;
  if (args.sprintTargets) {
    if (weeklyMode || difficultyGiven || args.scenarioId !== null || args.shadowMilestones) {
      throw new Error('--sprint-targets plays Normal sprints on every weekly pool scenario: drop --weekly, --difficulty, --scenario and --shadow-milestones');
    }
    args.difficulty = 'normal';
    args.bots ??= ['strategy'];
  }
  if (weeklyMode) {
    const flag = args.weekly !== null ? '--weekly' : '--weekly-sweep';
    if (args.weekly !== null && args.weeklySweep !== null) throw new Error('--weekly and --weekly-sweep are exclusive');
    if (difficultyGiven) throw new Error(`${flag} sets the difficulty from the challenge: drop --difficulty`);
    if (args.scenarioId !== null) throw new Error(`${flag} sets the scenario from the challenge: drop --scenario`);
    if (args.shadowMilestones) throw new Error(`${flag} can't be combined with --shadow-milestones`);
    // The weekly gate is about the strategy bots (weekly-m36.md §11).
    args.bots ??= ['strategy'];
  }
  if (args.weekly !== null) {
    const c = weeklyChallenge(args.weekly);
    args.difficulty = c.difficulty;
    args.scenarioId = c.scenarioId;
  }
  return args;
}
