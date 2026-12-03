// Shared harness types: what one game produces and what the report aggregates.
import type { Difficulty } from '../../src/sim';

export interface RunJob {
  botId: string;
  runIndex: number;
  baseSeed: number;
  difficulty: Difficulty;
  /** Debug cut-off: stop after this many ticks even if the game is still running. */
  maxTicks: number | null;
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
  actions: {
    dispatched: number;
    rejected: number;
    /** action type → rejected count (a bot returning invalid actions is a bot bug or API drift). */
    rejectedByType: Record<string, number>;
  };
  /** Wall-clock ms for the whole game (not deterministic; excluded from the results fingerprint). */
  wallMs: number;
}
