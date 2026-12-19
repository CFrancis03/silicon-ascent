// The run's meta slice (docs/specs/progression.md §2.2): neutral values for unbound runs and old saves.
import type { Balance, DeepReadonly, RunMetaState, StartBonuses } from '../types';

/** No meta bonus at all: empty modifier table, cash × 1, no reputation deltas, zero impact. */
export function neutralBonuses(): StartBonuses {
  return {
    mods: {},
    cashMult: 1,
    rep: { consumer: 0, enterprise: 0, investor: 0 },
    impact: { perStat: {}, total: 0, scale: 1 },
  };
}

/** The meta slice of an unbound run (no profile, default scenario and trait, neutral bonuses). */
export function neutralRunMeta(startTick: number, cash: number, balance: DeepReadonly<Balance>): RunMetaState {
  const M = balance.meta;
  return {
    runId: null,
    profileId: null,
    scenarioId: M.defaultScenarioId,
    startTick,
    traitId: M.defaultTraitId,
    passiveIds: [],
    bonuses: neutralBonuses(),
    lpMult: 1,
    ironman: false,
    ranked: false,
    ironmanBroken: false,
    earned: [],
    preSatisfied: [],
    track: { minCash: cash, maxTechDebt: 0, peakStaff: 1 },
    nextAchievementCheck: startTick,
    // M39 A: an unbound or migrated run measures exit growth from the garage floor (real $).
    startValueReal: balance.finance.floorBase,
    weekly: null,
  };
}
