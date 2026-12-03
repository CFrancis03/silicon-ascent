import { appendLog } from '../log';
import type { System } from '../types';

/**
 * Pipeline step 10 — victory/defeat. The tick being processed is `state.tick`.
 * - Bankruptcy: cash <= 0 at the end of `economy.bankruptWeeks` consecutive weeks (lead decision).
 * - Moonshot victory: a victory moonshot (AGI, Quantum Supremacy, Fusion) succeeded (research §4.5).
 * - Timeout: the clock reaching `balance.time.endTick` (2045-01-02) after this tick is a loss.
 * The other victory paths and board firing arrive in M5.
 */
export const victorySystem: System = (state, ctx) => {
  if (state.status !== 'running') return state;
  if (state.company.negativeCashWeeks >= ctx.balance.economy.bankruptWeeks) {
    const over = appendLog(state, 'bad', `${state.company.name} has run out of money and is bankrupt.`);
    return { ...over, status: 'lost', outcome: { kind: 'defeat', reason: 'bankruptcy', tick: state.tick } };
  }
  if (state.research.victoryMoonshot !== null) {
    const won = appendLog(state, 'good', `${state.company.name} wins: the moonshot changed the world.`);
    return { ...won, status: 'won', outcome: { kind: 'victory', path: 'moonshot', tick: state.tick } };
  }
  if (state.tick + 1 < ctx.balance.time.endTick) return state;
  return { ...state, status: 'lost', outcome: { kind: 'defeat', reason: 'timeout', tick: state.tick } };
};
