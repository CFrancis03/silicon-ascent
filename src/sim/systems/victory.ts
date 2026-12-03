import type { System } from '../types';

/**
 * Pipeline step 10 — victory/defeat. M0: only the clock. The tick being processed is `state.tick`;
 * if the clock reaches `balance.time.endTick` (2045-01-02) after it, the run ends as a loss.
 * Victory paths, bankruptcy and board firing arrive in M1/M5.
 */
export const victorySystem: System = (state, ctx) => {
  if (state.status !== 'running') return state;
  if (state.tick + 1 < ctx.balance.time.endTick) return state;
  return { ...state, status: 'lost', outcome: { kind: 'defeat', reason: 'timeout', tick: state.tick } };
};
