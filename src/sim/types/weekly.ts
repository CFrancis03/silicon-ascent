// Weekly challenge types (docs/specs/weekly-m36.md): the mutator content shape, the drawn challenge, the run's
// `meta.weekly` slice and the profile's per-week record.
import type { ModifierKey } from './modifiers';
import type { Difficulty, Outcome, Reputation } from './state';

/** A weekly challenge's difficulty (never Story or Brutal). */
export type WeeklyDifficulty = 'normal' | 'hard';

/** One timed modifier of a mutator; `'run'` lasts from the start to the end of the game (endTick − startTick). */
export interface WeeklyMutatorRule {
  readonly key: ModifierKey;
  readonly op: 'add' | 'mul';
  readonly value: number;
  readonly weeks: number | 'run';
}

/** Start tweaks a mutator applies to the scenario (applyMutators, §5.1). Absent = no change. */
export interface WeeklyMutatorStart {
  readonly cashMult?: number;
  readonly staffMult?: number;
  /** New loan principal as a fraction of the scenario's resolved start cash (1978 $). */
  readonly loanFrac?: number;
  readonly techDebtAdd?: number;
  readonly rep?: Readonly<Partial<Reputation>>;
  readonly equityAdd?: number;
  readonly rivalCashMult?: number;
}

/** Player-action bans (§5.2). `ipoEraOffset`: no listing before scenario era + offset. */
export interface WeeklyMutatorBans {
  readonly loans?: boolean;
  readonly rounds?: boolean;
  readonly ipoEraOffset?: number;
}

export interface WeeklyMutatorDef {
  readonly id: string;
  /** ≤ 24 characters. */
  readonly name: string;
  /** ≤ 80 characters. */
  readonly description: string;
  readonly severity: 1 | 2 | 3;
  readonly rules: readonly WeeklyMutatorRule[];
  readonly start: WeeklyMutatorStart;
  readonly bans: WeeklyMutatorBans;
  /** Scenarios where the mutator is inert or contradictory (never drawn there). */
  readonly excludeScenarios: readonly string[];
}

/** One week's challenge (weeklyChallenge(w)). */
export interface WeeklyChallenge {
  weekIndex: number;
  scenarioId: string;
  /** In content order. */
  mutatorIds: string[];
  seed: number;
  difficulty: WeeklyDifficulty;
}

/** Resolved bans of a weekly run; `ipoBeforeEra` is an absolute era (0 = no ban). */
export interface WeeklyBans {
  loans: boolean;
  rounds: boolean;
  ipoBeforeEra: number;
}

/** `GameState.meta.weekly`: set once by createGame for a weekly run, null otherwise. */
export interface RunWeeklyState {
  weekIndex: number;
  mutatorIds: string[];
  bans: WeeklyBans;
}

/** Profile record of one week (a copy of the challenge, so past weeks display after content changes). */
export interface WeeklyRecord {
  scenarioId: string;
  mutatorIds: string[];
  difficulty: Difficulty;
  attempts: number;
  finished: number;
  best: { score: number; outcome: Outcome; runId: number } | null;
  bonusPaid: boolean;
}
