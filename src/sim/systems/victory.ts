import * as logModule from '../log';
import type { GameState, LogKind, Outcome, System, TickContext } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { appendLog } = logModule;

/**
 * Ends the run (victory.md `endRun`, the shared terminal transition): status, outcome, any pending
 * decisions cleared, a log line. `salePrice` is the price of a sale ('sold'); the score arrives in M5.
 */
export function endRun(state: GameState, outcome: Outcome, _ctx: TickContext, salePrice: number | null = null, text: string | null = null): GameState {
  if (state.status !== 'running') return state;
  const won = outcome.kind === 'victory';
  const kind: LogKind = won ? 'good' : 'bad';
  const s = text !== null ? appendLog(state, kind, text) : state;
  void salePrice;
  return {
    ...s,
    status: won ? 'won' : 'lost',
    outcome,
    events: { ...s.events, pending: null },
    rivalActivity: { ...s.rivalActivity, pendingOffers: [] },
  };
}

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
    return endRun(state, { kind: 'defeat', reason: 'bankruptcy', tick: state.tick }, ctx, null, `${state.company.name} has run out of money and is bankrupt.`);
  }
  if (state.research.victoryMoonshot !== null) {
    return endRun(state, { kind: 'victory', path: 'moonshot', tick: state.tick }, ctx, null, `${state.company.name} wins: the moonshot changed the world.`);
  }
  if (state.tick + 1 < ctx.balance.time.endTick) return state;
  return endRun(state, { kind: 'defeat', reason: 'timeout', tick: state.tick }, ctx);
};
