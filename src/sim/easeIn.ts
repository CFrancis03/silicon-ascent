// Difficulty ease-in (docs/specs/economy.md §9 "Difficulty curve"): a difficulty may phase in some of its knobs
// over the first `easeInWeeks` of a run, starting from the Normal row. The tick (`step`), actions (`applyAction`)
// and the selectors (`diffModsOf`, the selector context fallbacks, the tech tree) all read the eased row, so the UI
// shows the multipliers the sim uses that week.
import { DIFFICULTY } from '../data/balance';
import type { DifficultyMods, GameState } from './types';

/** Knobs eased in from the Normal row to the difficulty's value (rivalCount is rounded). */
export const EASED_DIFFICULTY_KEYS = [
  'marketDemandMult',
  'researchCostMult',
  'rivalCompetence',
  'rivalAggressionMult',
  'rivalCashMult',
  'rivalCount',
  'badEventChanceMult',
  'recessionChanceMult',
] as const;

/**
 * The difficulty mods in force `weeksIn` weeks after the run's start: each eased key stays at the `from` (Normal)
 * value n for the first half of easeInWeeks, then moves linearly to its value v by easeInWeeks: n + (v − n) × f with
 * f = clamp(2 × weeksIn / easeInWeeks − 1, 0, 1) (rivalCount rounded). Inside the window the result has easeInWeeks
 * 0, so easing it again returns it unchanged. easeInWeeks ≤ 0 or weeksIn ≥ easeInWeeks returns `diff` itself.
 */
export function easedDifficulty(
  diff: Readonly<DifficultyMods>,
  weeksIn: number,
  from: Readonly<DifficultyMods> = DIFFICULTY.normal,
): Readonly<DifficultyMods> {
  const w = diff.easeInWeeks;
  if (!(w > 0) || weeksIn >= w) return diff;
  const f = Math.min(1, Math.max(0, (2 * weeksIn) / w - 1));
  const out: DifficultyMods = { ...diff, easeInWeeks: 0 };
  for (const k of EASED_DIFFICULTY_KEYS) out[k] = from[k] + (diff[k] - from[k]) * f;
  out.rivalCount = Math.round(out.rivalCount);
  return out;
}

/** `diff` eased to the state's week of the run (tick − meta.startTick). */
export function runDifficulty(state: Pick<GameState, 'tick' | 'meta'>, diff: Readonly<DifficultyMods>): Readonly<DifficultyMods> {
  return easedDifficulty(diff, state.tick - state.meta.startTick);
}
