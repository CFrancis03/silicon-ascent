// Pipeline step 11 (after history) — achievements (docs/specs/progression.md §4.2). Updates the O(1) run
// trackers every tick and evaluates the not-yet-earned tick achievements every
// BALANCE.meta.achievementCheckWeeks, skipping those the start already satisfied (meta.preSatisfied). Never reads the profile; gameplay never reads `meta.earned`.
import * as achievementsModule from '../meta/achievements';
import type { GameState, RunMetaState, System } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { achievementIndex, holdingAchievements, makeEnv } = achievementsModule;

export const achievementsSystem: System = (state, ctx) => {
  if (state.status !== 'running') return state;
  const m = state.meta;
  const co = state.company;
  // 1. Trackers.
  const minCash = co.cash < m.track.minCash ? co.cash : m.track.minCash;
  const maxTechDebt = co.techDebt > m.track.maxTechDebt ? co.techDebt : m.track.maxTechDebt;
  const peakStaff = co.staff.length > m.track.peakStaff ? co.staff.length : m.track.peakStaff;
  const tracked = minCash !== m.track.minCash || maxTechDebt !== m.track.maxTechDebt || peakStaff !== m.track.peakStaff;
  let meta: RunMetaState = tracked ? { ...m, track: { minCash, maxTechDebt, peakStaff } } : m;
  // 2. Only every achievementCheckWeeks.
  if (state.tick >= m.nextAchievementCheck) {
    meta = { ...meta, nextAchievementCheck: state.tick + ctx.balance.meta.achievementCheckWeeks };
    // 3. Not-yet-earned tick achievements, one shared stat memo.
    const list = achievementIndex(ctx.data).tick;
    if (list.length > 0) {
      const view: GameState = { ...state, meta };
      // Skip the earned ones and those the start handed the run (meta.preSatisfied, §4.2).
      const skip = new Set(meta.preSatisfied);
      for (const e of meta.earned) skip.add(e.id);
      const got = holdingAchievements(list, makeEnv(view, ctx), skip);
      if (got.length > 0) meta = { ...meta, earned: [...meta.earned, ...got.map((id) => ({ id, tick: state.tick }))] };
    }
  }
  return meta === m ? state : { ...state, meta };
};
