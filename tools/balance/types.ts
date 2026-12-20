// Shared harness types: what one game produces and what the report aggregates.
import type { Difficulty } from '../../src/sim';

export interface RunJob {
  botId: string;
  runIndex: number;
  baseSeed: number;
  difficulty: Difficulty;
  /** Debug cut-off: stop after this many ticks even if the game is still running. */
  maxTicks: number | null;
  /** M27 chunk 3 pass 0: play with victory.milestones.shadow (tracked, never claimed). Absent = false. */
  shadowMilestones?: boolean;
  /** Scenario start (createGame scenarioId); absent = the default garage. */
  scenarioId?: string;
  /** Weekly challenge week index (createGame weekly; the week's scenario and mutators). Absent = not weekly. */
  weekly?: number;
  /**
   * M39 G: play the week with these mutators instead of its own (createGame weeklyMutatorIds; [] = the sweep's no-twist
   * baseline and the sprint-target calibration). Absent = the week's mutators.
   */
  weeklyMutatorIds?: string[];
  /** Game seed override (the weekly week-seed check plays the week's own seed); absent = derived per run. */
  gameSeed?: number;
  /** M35 `--no-labs`: strategy bots never buy contract research. Absent = false. */
  noLabs?: boolean;
}

/**
 * Era milestones of one run (M27 §1.1; the chunk 3 pass-0 calibration reads these). Per path, keyed by era ("2".."4"):
 * the metric at the last week of the era (only eras the run finished), and the best value held holdWeeks weeks in a
 * row within the era; the statuses and the bank at the end of the run.
 */
export interface RunEraGoals {
  endOfEra: Record<string, Record<string, number>>;
  held: Record<string, Record<string, number>>;
  status: Record<string, string[]>;
  bank: Record<string, number>;
}

/** M35: Σ contract research spend and Σ revenue ($) over the weeks in era ≥ research.contract.minEra, and in eras 5–6. */
export interface RunLabs {
  spend4: number;
  revenue4: number;
  spend56: number;
  revenue56: number;
}

/** M35 pass 0 (m35-leftovers.md acceptance B): era-6 median of x = 5th-best share ÷ bar (null without era 6), longest weeks at x ≥ 1. */
export interface RunDominance {
  era6MedianX: number | null;
  longestAtBar: number;
}

/** won/lost: the game ended. unfinished: hit `maxTicks`. error: the sim or the bot threw. */
export type RunOutcome = 'won' | 'lost' | 'unfinished' | 'error';

export interface RunMilestones {
  /** First week with a non-founder employee. */
  firstHire: number | null;
  /** First week a product is out of development (launched). */
  firstProduct: number | null;
  /** First week cumulative revenue reached $1M. */
  firstMillionRevenue: number | null;
  /** First week the world was in each era ("1".."6"). */
  era: Record<string, number>;
}

export interface RunRecord {
  bot: string;
  run: number;
  /** Game seed (createGame). */
  seed: number;
  /** The bot's private RNG seed. */
  botSeed: number;
  difficulty: Difficulty;
  outcome: RunOutcome;
  /** Victory path when won, defeat reason when lost, 'maxTicks' when unfinished, the message on error. */
  reason: string;
  /** Tick the run ended on (outcome.tick, or the last tick reached). */
  endTick: number;
  /** Doctrine node ids chosen by the end of the run, sorted. */
  doctrines: string[];
  /** Bot-provided labels (e.g. archetype variant). */
  tags: Record<string, string>;
  /** Highest company valuation seen; null until the finance system exposes one. */
  peakValuation: number | null;
  /** Highest annualized revenue (trailing 13 weeks × 4). */
  peakAnnualRevenue: number;
  cumulativeRevenue: number;
  peakCash: number;
  finalCash: number;
  peakStaff: number;
  milestones: RunMilestones;
  /** Techs bought with RP / nodes gained through M&A (startups, rivals). */
  purchasedCount: number;
  acquiredNodes: number;
  /** Most Ops + Sales + Support + Marketing staff at once. */
  peakFulfillmentStaff: number;
  productsLaunched: number;
  maxLiveProducts: number;
  /** Median weeks from launch to retirement (or the end of the run) over launched products; null if none. */
  medianProductLifeWeeks: number | null;
  /** Cash raised from rounds, loans and the IPO. */
  financingInflow: number;
  /** Σ weekly (revenue − COGS − marketing − burn). */
  operatingProfitCum: number;
  loansTaken: number;
  termSheetRequests: number;
  /** Most accepted `setPrice` changes on one product within one game year. */
  priceChangesMaxPerYear: number;
  hires: number;
  fires: number;
  /** Valuation / annual revenue at the winning tick (null unless won with revenue). */
  valuationToRevenueAtWin: number | null;
  /**
   * M27 §2 pass 0: the highest company value held for victory.marketCap.holdWeeks consecutive public weeks in era ≥
   * victory.marketCap.minEra (max over such windows of the window's lowest value), to the end of the run; null if never.
   */
  marketCapHeld13: number | null;
  /**
   * M28 chunk D (held-fixes.md item 16): a live hosted product (user-stock model in a category with compute per user)
   * was served below 0.5 fill in the run's last 26 weeks.
   */
  lowHostedFillLate: boolean;
  /** Era milestones (M27 §1.1): end-of-era metrics, held values, statuses and the bank; null when the run never started. */
  eraGoals: RunEraGoals | null;
  /** M35: contract research spend against revenue (eras 4+ and 5–6); absent/null in older records. */
  labs?: RunLabs | null;
  /** M35 pass 0: the Dominance margin in era 6 and the longest run of weeks at or over the bar; absent/null in older records. */
  dominance?: RunDominance | null;
  /** End-of-run victory trackers (victory.md §2 stats) and the IPO tick; null when the sim has no victory slice. */
  victory: {
    peakValuation: number;
    peakDominated: number;
    peakLegacyShare: number;
    moonshotsCompleted: number;
    ipoTick: number | null;
    founderEquity: number;
    /** Highest `victory.progress` seen per path. */
    peakProgress: Record<string, number>;
    peakThirdParty: number;
    peakHostedFrac: number;
    /** Highest Legacy ecosystem size, $ per year. */
    peakEcosystem: number;
    legacyWeeks: { share: number; thirdParty: number; hosted: number; ecosystem: number; device: number; all: number };
    /**
     * Third-party (rival) live products hosted on the player's live platforms at a Legacy win (null otherwise):
     * all of them, those with ≥ MATERIAL_SHARE of the third-party revenue, the biggest one's revenue share, and
     * how many rival companies own them.
     */
    thirdPartyAtWin: { products: number; material: number; topShare: number; owners: number } | null;
  } | null;
  /** Events that became pending during the run (random, anchored, reactive and scheduled): total and per event id. */
  events: { total: number; byId: Record<string, number> };
  actions: {
    dispatched: number;
    rejected: number;
    /** action type → rejected count (a bot returning invalid actions is a bot bug or API drift). */
    rejectedByType: Record<string, number>;
  };
  /**
   * M31: the top cause of a bankruptcy (`bankruptcyCauses(...).causes[0].cause`, 'unknown' when none), else null or
   * absent. Display only: excluded from the results fingerprint, so adding it does not move earlier fingerprints.
   */
  bankruptcyCause?: string | null;
  /**
   * M39 G: a finished weekly sprint's score (victory.score.total), calm founder wealth at the end and the target
   * (both nominal $), and the start era. Absent for every other run, so earlier fingerprints don't move.
   */
  sprint?: { score: number; wealth: number; target: number; startEra: number };
  /** Wall-clock ms for the whole game (not deterministic; excluded from the results fingerprint). */
  wallMs: number;
}

/** A hosted rival product counts as material at ≥ this share of the third-party revenue on the player's platforms. */
export const MATERIAL_SHARE = 0.1;
