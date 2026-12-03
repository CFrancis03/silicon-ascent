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
  /** Scales term-sheet pre-money valuations (never the market cap). */
  fundingValuationMult: number;
  /** Scales board pressure increases (reliefs are unscaled). */
  boardPressureMult: number;
}

export interface TickContext {
  rng: Rng;
  data: GameData;
  balance: DeepReadonly<Balance>;
  diff: Readonly<DifficultyMods>;
}

/** Every system: pure, never mutates its input. */
export type System = (state: GameState, ctx: TickContext) => GameState;
