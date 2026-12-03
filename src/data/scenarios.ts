// Scenario starts (docs/specs/progression.md §6). Money is in 1978 $ (× eraScale(era) × difficulty
// startingCashMult); `null` cash/reputation/founderEquity mean "the BALANCE default" (the garage start).
// createGame and the validator check every scenario for consistency (prerequisite closure, era window,
// legal products, rounds in order).
import type { ScenarioDef } from '../sim/types';

/** The classic start: a garage in 1978 with the BALANCE defaults. Always unlocked. */
export const garage1978: ScenarioDef = {
  id: 'garage-1978',
  name: 'Garage, 1978',
  blurb: 'Two desks, one soldering iron and a dream. The classic start.',
  startTick: 0,
  era: 1,
  lpMult: 1,
  cash: null,
  officeTier: 0,
  reputation: null,
  techDebt: 0,
  staff: [],
  ownedTechs: [],
  doctrines: [],
  products: [],
  finance: { founderEquity: null, rounds: [], public: false, boardPressure: 0, loanScaled: 0 },
  rivals: { required: [], cashMult: 1 },
  macro: null,
  rules: [],
  unlock: { achievementId: null, lpCost: null },
};

export const scenarios: readonly ScenarioDef[] = [garage1978];
