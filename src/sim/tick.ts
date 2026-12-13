// The fixed tick pipeline (docs/specs/architecture.md, "Tick pipeline"). 1 tick = 1 week.
//
// Note on imports in per-tick modules (systems and the helpers they call every tick): they import other
// modules as namespaces and bind the values they use to module-level consts once at load. Semantics are
// unchanged; the reason is speed under Vitest, whose module runner turns every use of an imported binding
// into a getter call on a dictionary-mode namespace object (~10× a direct call, and no inlining). With
// thousands of helper calls per tick that made the full-game perf test ≈ 1.4× slower than the shipped
// bundle. Production bundles are unaffected either way.
import { applyActionWithContext } from './actions';
import { achievementsSystem } from './systems/achievements';
import { createRng } from './rng';
import { runDifficulty } from './easeIn';
import { developmentSystem } from './systems/development';
import { eventsSystem } from './systems/events';
import { financeSystem } from './systems/finance';
import { historySystem } from './systems/history';
import { marketSystem } from './systems/market';
import { researchSystem } from './systems/research';
import { rivalsSystem } from './systems/rivals';
import { staffSystem } from './systems/staff';
import { victorySystem } from './systems/victory';
import { worldSystem } from './systems/world';
import type { Action, GameState, System, TickContext } from './types';

export interface PipelineStage {
  readonly name: string;
  readonly run: System;
}

/** Steps 2–11, in order (step 11 = history, then achievements). Step 1 (actions) is handled by `step`. */
export const PIPELINE: readonly PipelineStage[] = [
  { name: 'staff', run: staffSystem },
  { name: 'research', run: researchSystem },
  { name: 'development', run: developmentSystem },
  { name: 'market', run: marketSystem },
  { name: 'rivals', run: rivalsSystem },
  { name: 'finance', run: financeSystem },
  { name: 'events', run: eventsSystem },
  { name: 'world', run: worldSystem },
  { name: 'victory', run: victorySystem },
  { name: 'history', run: historySystem },
  { name: 'achievements', run: achievementsSystem },
];

/**
 * Applies `actions` in order (invalid ones are skipped), then runs one week of systems and advances
 * the clock. The RNG is always rebuilt from `state.rng` and written back, so `ctx` can be reused
 * across ticks (its own `rng` is ignored here). A finished game is returned unchanged.
 */
export function step(state: GameState, actions: readonly Action[], ctx: TickContext): GameState {
  if (state.status !== 'running') return state;
  const rng = createRng(state.rng);
  // economy.md §9: a difficulty's market-side multipliers may ease in from Normal over the first weeks.
  const tickCtx: TickContext = { ...ctx, rng, diff: runDifficulty(state, ctx.diff) };

  let s = state;
  for (const action of actions) s = applyActionWithContext(s, action, tickCtx).state;
  if (s.status !== 'running') return { ...s, rng: rng.getState() };

  for (const stage of PIPELINE) s = stage.run(s, tickCtx);
  return { ...s, tick: s.tick + 1, rng: rng.getState() };
}
