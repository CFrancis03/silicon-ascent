// All tunable numbers for the simulation, nested by system. Systems read these via ctx.balance /
// ctx.diff (never by importing this file), so tests and the balance harness can inject overrides.
// Values marked "placeholder" are M0 skeleton numbers to be set by their system's spec and tuned in M6.
import type { Difficulty, DifficultyMods } from '../sim/types';

export const BALANCE = {
  time: {
    /** Calendar date of tick 0 (a Monday). Fixed by docs/specs/architecture.md. */
    epoch: { year: 1978, month: 1, day: 2 },
    /** First tick of 2045-01-02 (67 years × 52.18 weeks). Reaching it without a victory is a loss. */
    endTick: 3496,
    weeksPerQuarter: 13,
  },
  company: {
    startingCash: 25_000,
    startingOfficeId: 'garage',
    startingMorale: 70, // placeholder, 0..100
    startingReputation: { consumer: 10, enterprise: 5, investor: 10 }, // placeholder, 0..100
    maxNameLength: 40,
  },
  finance: {
    startingFounderEquity: 1,
  },
  events: {
    /** Weeks a pending event may be ignored before its first choice is auto-applied. */
    autoResolveWeeks: 4, // placeholder
  },
  world: {
    startEra: 1,
    macroNoise: {
      /** Weekly AR(1) persistence of the macro noise term (0..1). */
      persistence: 0.95, // placeholder
      /** Std-dev of the weekly shock. */
      sd: 0.01, // placeholder
      /** Hard clamp on |noise|. */
      maxAbs: 0.15, // placeholder
    },
  },
  history: {
    /** Length of the weekly sparkline buffers (5 years). */
    maxWeeks: 260,
  },
  log: {
    maxEntries: 200,
  },
};

export type Balance = typeof BALANCE;

// Placeholder multipliers; only startingCashMult is used in M0. Tuned in M6.
export const DIFFICULTY: Record<Difficulty, DifficultyMods> = {
  story: { startingCashMult: 1.6, researchCostMult: 0.8, marketDemandMult: 1.2, rivalAggressionMult: 0.7, eventSeverityMult: 0.7 },
  normal: { startingCashMult: 1, researchCostMult: 1, marketDemandMult: 1, rivalAggressionMult: 1, eventSeverityMult: 1 },
  hard: { startingCashMult: 1, researchCostMult: 1.15, marketDemandMult: 0.9, rivalAggressionMult: 1.25, eventSeverityMult: 1.2 },
  brutal: { startingCashMult: 0.8, researchCostMult: 1.3, marketDemandMult: 0.8, rivalAggressionMult: 1.5, eventSeverityMult: 1.4 },
};
