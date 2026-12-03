import { clamp } from '../math';
import type { System } from '../types';

/**
 * Pipeline step 9 — world/era. M0: only the macro noise term, an AR(1) random walk
 * `noise' = clamp(noise × persistence + N(0, sd), ±maxAbs)`. Era transitions arrive in M5.
 */
export const worldSystem: System = (state, ctx) => {
  const { persistence, sd, maxAbs } = ctx.balance.world.macroNoise;
  const macro = state.world.macro;
  const noise = clamp(macro.noise * persistence + ctx.rng.normal(0, sd), -maxAbs, maxAbs);
  return { ...state, world: { ...state.world, macro: { ...macro, noise } } };
};
