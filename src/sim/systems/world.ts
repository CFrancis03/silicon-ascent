import * as mathModule from '../math';
import type { System } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;

/**
 * Pipeline step 9 — world/era. So far only the macro noise term, an AR(1) random walk
 * `noise' = clamp(noise × persistence + N(0, sd), ±maxAbs)`, and the market contract
 * `macroDemand = macro level (1 until the M5 macro cycle) × (1 + noise) × difficulty marketDemandMult`
 * (events-eras.md §3). Era transitions and eraProgress arrive in M5.
 */
export const worldSystem: System = (state, ctx) => {
  const { persistence, sd, maxAbs } = ctx.balance.world.macroNoise;
  const macro = state.world.macro;
  const noise = clamp(macro.noise * persistence + ctx.rng.normal(0, sd), -maxAbs, maxAbs);
  const macroDemand = (1 + noise) * ctx.diff.marketDemandMult;
  return { ...state, world: { ...state.world, macroDemand, macro: { ...macro, noise } } };
};
