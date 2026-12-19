import { DIFFICULTY_LEVELS } from '../../src/sim';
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
  /** M35 (m35-leftovers.md §5): strategy bots never call setContractResearch (labs vs no-labs A/B check). */
  noLabs: boolean;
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
  noLabs: false,
};

export const USAGE =
  'npm run balance -- [--runs N] [--difficulty story|normal|hard|brutal] [--seed S] [--bots a,b,c] [--workers K] ' +
  '[--out DIR] [--max-ticks T] [--shadow-milestones] [--no-labs]';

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
      default:
        throw new Error(`Unknown argument "${raw}"\nUsage: ${USAGE}`);
    }
  }
  return args;
}
