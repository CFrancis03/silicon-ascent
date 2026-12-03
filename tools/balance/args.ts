import { DIFFICULTY_LEVELS } from '../../src/sim';
import type { Difficulty } from '../../src/sim';

export const DIFFICULTIES = DIFFICULTY_LEVELS;
export type HarnessDifficulty = Difficulty;

export interface BalanceArgs {
  runs: number;
  difficulty: HarnessDifficulty;
  seed: number;
}

export const DEFAULT_BALANCE_ARGS: BalanceArgs = { runs: 200, difficulty: 'hard', seed: 1 };

function isDifficulty(value: string): value is HarnessDifficulty {
  return (DIFFICULTIES as readonly string[]).includes(value);
}

function parseIntArg(flag: string, value: string | undefined, min: number): number {
  if (value === undefined) throw new Error(`${flag} needs a value`);
  const n = Number(value);
  if (!Number.isInteger(n) || n < min) throw new Error(`${flag} must be an integer >= ${min}, got "${value}"`);
  return n;
}

/** Parses `--runs N --difficulty D --seed S` (also accepts `--flag=value`). Throws on bad input. */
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
      default:
        throw new Error(`Unknown argument "${raw}"`);
    }
  }
  return args;
}
