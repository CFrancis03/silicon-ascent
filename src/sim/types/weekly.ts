// Weekly challenge types (docs/specs/weekly-m36.md): the mutator content shape, the drawn challenge, the run's
// `meta.weekly` slice and the profile's per-week record.
import type { ModifierKey } from './modifiers';
import type { Channel, Difficulty, Outcome, Reputation } from './state';

/** A weekly challenge's difficulty (never Story or Brutal). */
export type WeeklyDifficulty = 'normal' | 'hard';

/** One timed modifier of a mutator; `'run'` lasts from the start to the end of the game (endTick − startTick). */
export interface WeeklyMutatorRule {
  readonly key: ModifierKey;
  readonly op: 'add' | 'mul';
  readonly value: number;
  readonly weeks: number | 'run';
  /** M39 G: applies only when the run's start era is within [lo, hi] (omitted = every era). */
  readonly eras?: readonly [number, number];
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
  /**
   * M39 G (crowded aisle): rival copies per start product category, placed at the start (0 or 1; the copy's terms
   * are BALANCE.weekly.sprint.follower).
   */
  readonly followers?: number;
}

/** Player-action bans (§5.2). `ipoEraOffset`: no listing before scenario era + offset. */
export interface WeeklyMutatorBans {
  readonly loans?: boolean;
  readonly rounds?: boolean;
  readonly ipoEraOffset?: number;
  /** M39 G (dear outsourcing): fulfilment contract channels the player can't buy (setContract target > 0). */
  readonly contracts?: readonly Channel[];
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
  /** M39 G: drawn only while weekly sprints are on (BALANCE.weekly.sprint.weeks > 0), so "off" keeps the M36 rotation. */
  readonly sprintOnly?: boolean;
  /**
   * M39 G: scenarios this twist is not drawn on in a sprint (on top of excludeScenarios), because nothing it touches
   * happens in that scenario's 10 years (e.g. breaches before the web). The M36 weekly ignores it.
   */
  readonly excludeSprintScenarios?: readonly string[];
  /** M39 G: scenarios this twist is not drawn on in a Hard sprint (Normal sprints and the M36 weekly ignore it). */
  readonly excludeSprintHard?: readonly string[];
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
  /** M39 G: no sale (solicitBuyout, buyout and offer accepts); every sprint. Saves from before: false. */
  sale: boolean;
  /** M39 G: fulfilment contract channels banned. Saves from before: []. */
  contracts: Channel[];
}

/** M39 G: a weekly sprint (m39-living-market.md §G): the run ends at `endTick` and is scored against `target`. */
export interface WeeklySprint {
  /** Absolute tick the run ends at (startTick + weekly.sprint.weeks). */
  endTick: number;
  /** Calm founder wealth that scores score.sprint.pts, $ (nominal, the start era's scale). */
  target: number;
}

/** `GameState.meta.weekly`: set once by createGame for a weekly run, null otherwise. */
export interface RunWeeklyState {
  weekIndex: number;
  mutatorIds: string[];
  bans: WeeklyBans;
  /** M39 G: the sprint; null = an M36 weekly (to 2045). Saves from before: null. */
  sprint: WeeklySprint | null;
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
  /**
   * M39 G: the week's sprint (a copy, like the rest); null = an M36 weekly record (profile v6 migration), whose best
   * is on the old score scale.
   */
  sprint: WeeklySprint | null;
}
