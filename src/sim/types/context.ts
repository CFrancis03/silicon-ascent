import type { Balance } from '../../data/balance';
import type { Rng } from '../rng';
import type { GameData } from './data';
import type { GameState } from './state';
import type { DeepReadonly } from './util';

export type { Balance };

/** Per-difficulty multipliers (src/data/balance.ts → DIFFICULTY). 1 = Normal. */
export interface DifficultyMods {
  startingCashMult: number;
  researchCostMult: number;
  marketDemandMult: number;
  rivalAggressionMult: number;
  eventSeverityMult: number;
  /** Scales market salaries (candidate asks and the morale pay benchmark). */
  salaryMult: number;
  /** Scales the weekly quit roll. */
  quitChanceMult: number;
  /** Rival companies alive at the start (rivals.md §5). */
  rivalCount: number;
  /** Scales rival RP, DP, launch quality and copy speed. */
  rivalCompetence: number;
  /** Scales rival starting cash. */
  rivalCashMult: number;
  /** Scales the weekly chance of events with tone 'bad' (events-eras.md §3). */
  badEventChanceMult: number;
  /** Scales the weekly chance of a random recession (events-eras.md §3). */
  recessionChanceMult: number;
  /** Multiplies the end-of-run score (victory.md §3). */
  scoreMult: number;
  /** Scales term-sheet pre-money valuations (never the market cap). */
  fundingValuationMult: number;
  /** Scales board pressure increases (reliefs are unscaled). */
  boardPressureMult: number;
  /**
   * Scales the Market Cap victory bar (victory.marketCap.threshold) before banked milestones (M28 chunk D round 2).
   * 1 = the BALANCE bar (Hard). Not eased in.
   */
  marketCapBarMult: number;
  /**
   * Scales the Legacy victory hold (victory.legacy.holdWeeks) before banked milestones (M28 chunk D round 3): every
   * Legacy variant (open, Integrated, Closed) must hold its bars this many times as long. 1 = the BALANCE hold (Hard).
   * Absent → 1 (save compat). Not eased in.
   */
  legacyBarMult: number;
  /**
   * Scales the Legacy third-party bars (victory.legacy.minThirdParty and integrated.minThirdParty) (M28 chunk D round
   * 4). 1 = the BALANCE bars (Hard). Absent → 1 (save compat). Not eased in.
   */
  legacyThirdPartyMult: number;
  /**
   * Scales the Legacy ecosystem floors (victory.legacy.minEcosystem and closed.minEcosystem), which are in dollars a
   * year, for a difficulty whose market is a different size (M39 chunk 3). 1 = the BALANCE floors (Normal, Hard).
   * Absent → 1 (save compat). Not eased in.
   */
  legacyEcosystemMult: number;
  /**
   * Scales the Dominance share bar (victory.dominance.share, capped at 1) (M30 L12, design-m30-b.md §3). 1 = the
   * BALANCE bar (Hard). Absent → 1 (save compat). Not eased in.
   */
  dominanceBarMult: number;
  /** M39 G: × the weekly sprint target (m39-living-market.md §G). 1 = Normal. */
  sprintTargetMult: number;
  /**
   * Weeks over which the market-side multipliers (src/sim/easeIn.ts EASED_DIFFICULTY_KEYS) ramp from Normal (1) to
   * their value at the start of a run; 0 = in full from week 1 (economy.md §9).
   */
  easeInWeeks: number;
}

export interface TickContext {
  rng: Rng;
  data: GameData;
  balance: DeepReadonly<Balance>;
  diff: Readonly<DifficultyMods>;
}

/** Every system: pure, never mutates its input. */
export type System = (state: GameState, ctx: TickContext) => GameState;
