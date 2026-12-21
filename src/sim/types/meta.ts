// Meta-progression types (docs/specs/progression.md): the founder tree, achievements, scenarios, the run's
// `GameState.meta` slice and the meta profile (which lives outside GameState, in localStorage).
import type { BusinessModel, EventCondition } from './content';
import type { RoundId } from './finance';
import type { ModifierKey, ModifierTable } from './modifiers';
import type {
  DefeatReason,
  Difficulty,
  Discipline,
  MacroPhase,
  Outcome,
  Reputation,
  RivalArchetype,
  Role,
  VictoryPath,
  VictoryStats,
} from './state';
import type { RunWeeklyState, WeeklyRecord } from './weekly';

// --- founder tree (§3) ---------------------------------------------------------------------------------

export const FOUNDER_NODE_KINDS = ['trait', 'passive', 'slot'] as const;
export type FounderNodeKind = (typeof FOUNDER_NODE_KINDS)[number];
export type ReputationTrack = keyof Reputation;

/**
 * One meta effect of a founder node. `mod` folds into the player's modifier table by the key's kind
 * (MODIFIER_KINDS: 'mul' multiplies, 'add' sums); `startCash` multiplies the starting cash; `startRep` adds
 * to one starting reputation track.
 */
export type MetaEffect =
  | { kind: 'mod'; key: ModifierKey; value: number }
  | { kind: 'startCash'; value: number }
  | { kind: 'startRep'; track: ReputationTrack; value: number };

export interface FounderNodeDef {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly kind: FounderNodeKind;
  /** LP price; 0 only for the free root ('generalist'). */
  readonly cost: number;
  /**
   * `all`: every id owned; `any`: at least one owned (empty = no OR-group); `minPassives`: owns at least this
   * many passive nodes (the second slot's "owns ≥ 2 passives"; 0 = no requirement).
   */
  readonly prereqs: { readonly all: readonly string[]; readonly any: readonly string[]; readonly minPassives: number };
  readonly effects: readonly MetaEffect[];
  /** Traits set the founder's role and engineer specialty (overriding the createGame option); null otherwise. */
  readonly founder: { readonly role: Role; readonly specialty: Discipline | null } | null;
}

/** A run's founder choices: one trait and up to `slots` passives (node ids). */
export interface Loadout {
  traitId: string;
  passiveIds: string[];
}

// --- achievements (§4) ---------------------------------------------------------------------------------

export type RunStatKey =
  | keyof VictoryStats
  | 'purchasedCount'
  | 'doctrines'
  | 'techDebt'
  | 'startYear'
  | 'year'
  | 'minCashTracked'
  | 'maxTechDebtTracked'
  | 'peakStaffTracked'
  | 'tick'
  /** tick − meta.startTick */
  | 'weeksPlayed';

export type ProfileStatKey = 'finished' | 'distinctPaths' | 'scenarioWins' | 'lifetimeLp';

export type AchCondition =
  | { kind: 'state'; cond: EventCondition }
  | { kind: 'runStat'; stat: RunStatKey; op: '>=' | '<='; value: number }
  | { kind: 'outcome'; victory: VictoryPath | 'any' | null; defeat: DefeatReason | null }
  | { kind: 'endStat'; stat: 'score' | 'founderWealth'; op: '>=' | '<='; value: number }
  | { kind: 'difficulty'; min: Difficulty }
  | { kind: 'scenario'; id: string }
  /** Profile stat ≥ value. */
  | { kind: 'profile'; stat: ProfileStatKey; value: number }
  | { kind: 'all'; of: AchCondition[] }
  | { kind: 'any'; of: AchCondition[] };

export interface AchievementDef {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly hidden: boolean;
  /** Can be earned on Story (§5). */
  readonly storyOk: boolean;
  /** One-time LP, 0–15. */
  readonly lpReward: number;
  readonly unlocksScenario: string | null;
  /**
   * Scenario ids the achievement can be earned from (§4.1); null = any start. Used where a scenario's start
   * state makes the condition impossible or trivial (rounds already raised, techs owned at the start).
   */
  readonly scenarios: readonly string[] | null;
  readonly condition: AchCondition;
}

/** When an achievement is evaluated (§4.1): during the run, at the run end, or against the profile. */
export type AchievementTiming = 'tick' | 'end' | 'profile';

// --- scenarios (§6) ------------------------------------------------------------------------------------

export interface ScenarioStaff {
  readonly role: Role;
  readonly skill: number;
  /** Engineers' specialty (null = the founder default); ignored for other roles. */
  readonly specialty: Discipline | null;
  readonly count: number;
}

export interface ScenarioProduct {
  readonly name: string;
  readonly categoryId: string;
  readonly componentIds: readonly string[];
  readonly quality: number;
  /** × the category's era refPrice. */
  readonly priceMult: number;
  readonly businessModel: BusinessModel;
  readonly segmentId: string;
  /** 'development' = still being built (`devFrac` of the work done); the others start live. */
  readonly stage: 'development' | 'growth' | 'maturity' | 'decline';
  /** 0..1 fraction of the development work done (only read for stage 'development'). */
  readonly devFrac: number;
  readonly awareness: number;
  /** Installed base (units or users) in era-1 people; × BALANCE.economy.unitSizeByEra[era]. */
  readonly installedBaseScaled: number;
  /** Weekly marketing budget in 1978 $ (× eraScale). */
  readonly marketingScaled: number;
  /** Hosted categories: index of an earlier product of this scenario it runs on; null = not hosted. */
  readonly hostIndex: number | null;
}

export interface ScenarioRule {
  readonly key: ModifierKey;
  readonly op: 'add' | 'mul';
  readonly value: number;
  readonly weeks: number;
}

export interface ScenarioDef {
  readonly id: string;
  readonly name: string;
  readonly blurb: string;
  /** Absolute tick (weeks since 1978-01-02) the scenario starts at: (year − 1978) × 52. */
  readonly startTick: number;
  readonly era: number;
  /** × the score's legacy points (late starts earn less). */
  readonly lpMult: number;
  /** Starting cash in 1978 $ (× eraScale(era) × diff.startingCashMult); null = BALANCE.economy.startCash. */
  readonly cash: number | null;
  readonly officeTier: number;
  /** null = BALANCE.economy.startReputation. */
  readonly reputation: Reputation | null;
  readonly techDebt: number;
  readonly staff: readonly ScenarioStaff[];
  /** Non-doctrine, non-moonshot nodes owned at the start (starting nodes are always owned). */
  readonly ownedTechs: readonly string[];
  /** Chosen doctrine nodes. */
  readonly doctrines: readonly string[];
  readonly products: readonly ScenarioProduct[];
  readonly finance: {
    /** null = BALANCE.finance.startingFounderEquity. */
    readonly founderEquity: number | null;
    /** Rounds already raised, in order. */
    readonly rounds: readonly RoundId[];
    readonly public: boolean;
    readonly boardPressure: number;
    /** Outstanding loan principal in 1978 $ (× eraScale); 0 = none. */
    readonly loanScaled: number;
  };
  readonly rivals: { readonly required: readonly RivalArchetype[]; readonly cashMult: number };
  readonly macro: { readonly episodeId: string; readonly phase: MacroPhase; readonly weeksLeft: number } | null;
  /** Timed modifiers active from the start (events.activeMods, eventId `scenario:<id>`). */
  readonly rules: readonly ScenarioRule[];
  /** Either path unlocks it; the garage has both null and is always unlocked. */
  readonly unlock: { readonly achievementId: string | null; readonly lpCost: number | null };
  /**
   * M39 G: the weekly sprint target in real (1978) dollars of calm founder wealth (× eraScale(era) ×
   * DIFFICULTY.sprintTargetMult); required for every weekly pool scenario (the validator checks). Absent = none.
   */
  readonly sprintTarget?: number;
  /** M39 G: the company's name in a weekly sprint on this scenario (absent = the weekly default). */
  readonly companyName?: string;
  /**
   * M39 G: extra start for a weekly sprint on this scenario (normal runs and the M36 weekly ignore it): techs owned
   * on top of `ownedTechs` (where one strategy would otherwise spend the sprint catching up: web-1995 and crash-2001
   * hardware), and `rules`, timed modifiers added after the scenario's own `rules` (pocket-2007: young mobile ad rates).
   */
  readonly sprintStart?: { readonly ownedTechs: readonly string[]; readonly rules?: readonly ScenarioRule[] };
}

// --- run meta slice (GameState.meta, §2.2) ---------------------------------------------------------------

export interface StartBonuses {
  /** Folded meta modifier effects after the cap (only keys a node touches). */
  mods: Partial<ModifierTable>;
  cashMult: number;
  /** Additive start reputation deltas. */
  rep: Reputation;
  /** Beneficial impact per stat after the cap (keys: modifier key, 'startCash', 'startRep.<track>'), the total and the total-clamp scale. */
  impact: { perStat: Record<string, number>; total: number; scale: number };
}

export interface RunMetaState {
  /** null = unbound (harness, tests): never credited. */
  runId: number | null;
  profileId: string | null;
  scenarioId: string;
  startTick: number;
  traitId: string;
  passiveIds: string[];
  /** Resolved and capped once by createGame; never recomputed from data. */
  bonuses: StartBonuses;
  lpMult: number;
  /** Brutal or ranked runs (progression.md §5, leaderboard.md §2.2). */
  ironman: boolean;
  /** Ranked run (leaderboard.md §2): set once by createGame, never changes. */
  ranked: boolean;
  ironmanBroken: boolean;
  /** Tick achievements earned during this run, oldest first. */
  earned: { id: string; tick: number }[];
  /**
   * Tick achievements the start hands the run (§4.2), in content order: set once by createGame and never
   * earned in this run (no LP, no toast); the tick step and the run-end credit skip them.
   */
  preSatisfied: string[];
  /** O(1) per tick trackers read by achievements. */
  track: { minCash: number; maxTechDebt: number; peakStaff: number };
  nextAchievementCheck: number;
  /** Weekly challenge run (weekly-m36.md §4): set once by createGame; null for every other run. */
  weekly: RunWeeklyState | null;
  /**
   * M39 A (m39-living-market.md §A): the company's value at the start in real (1978) dollars, companyValue ÷
   * eraScale(start era); set once by createGame. Exit outcome points scale with the growth from it. Saves from
   * before (v5) get finance.floorBase, the garage floor.
   */
  startValueReal: number;
}

// --- meta profile (outside GameState, §2.1) ---------------------------------------------------------------

export interface RunSummary {
  runId: number;
  scenarioId: string;
  difficulty: Difficulty;
  traitId: string;
  outcome: Outcome;
  score: number;
  lpFromScore: number;
  lpFromAchievements: number;
  newAchievements: string[];
  /** The weekly challenge the run played (null = not a weekly run). */
  weekIndex: number | null;
  /** The one-time weekly bonus this run paid (0 = none). */
  lpFromWeekly: number;
  /**
   * M37 (hooks-m37.md §4.1): the run's bucket records before this run was credited, so the end screen can compare
   * after the credit (even after a reload). Null = the run was not eligible for bests (weekly, broken ironman).
   */
  bestBefore: BestBefore | null;
}

/** A bucket's records just before a run was credited (null fields = no record yet). */
export interface BestBefore {
  score: number | null;
  winWeeks: number | null;
  peakValue: number | null;
}

/** M37 personal bests of one `${difficulty}:${scenarioId}` bucket (hooks-m37.md §4.1). */
export interface PersonalBest {
  /** Highest victory.score.total. */
  score: { value: number; runId: number } | null;
  /** Fewest weeks to a victory: outcome.tick − meta.startTick. */
  fastestWin: { weeks: number; runId: number; path: VictoryPath } | null;
  /** Highest victory.stats.peakValuation. */
  peakValue: { value: number; runId: number } | null;
}

export interface ProfileAchievement {
  runId: number;
  tick: number;
  difficulty: Difficulty;
}

export interface MetaProfile {
  kind: 'silicon-ascent-profile';
  /** PROFILE_VERSION (src/sim/meta/profileSave.ts). */
  version: number;
  id: string;
  /** Integers ≥ 0. */
  lp: number;
  lifetimeLp: number;
  /** Founder-tree node ids (includes the free root). */
  owned: string[];
  /** nodeId | `scenario:<id>` → LP paid (refunded once if the content is removed). */
  spent: Record<string, number>;
  /** Last used; the UI preselects it. */
  loadout: Loadout;
  /** Unlocked scenario ids (the default scenario always). */
  scenarios: string[];
  achievements: Record<string, ProfileAchievement>;
  /** Run counter, starts at 1. */
  nextRunId: number;
  /** Started, not yet credited (≤ BALANCE.meta.openRunsMax; oldest dropped). */
  openRuns: number[];
  /** Brutal runId → highest tick autosaved. */
  ironman: Record<string, number>;
  totals: {
    finished: number;
    wins: number;
    byPath: Record<VictoryPath, number>;
    scenarioWins: string[];
    bestScore: number;
  };
  /** Newest last, ≤ BALANCE.meta.historySize. */
  history: RunSummary[];
  /** Weekly challenge records by weekIndex (as a string); the newest BALANCE.weekly.recordsMax are kept. */
  weekly: Record<string, WeeklyRecord>;
  /** M37 (v4): personal bests by `${difficulty}:${scenarioId}`; weekly and broken-ironman runs never count. */
  bests: Record<string, PersonalBest>;
}
