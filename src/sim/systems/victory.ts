import * as financeModule from '../finance';
import * as logModule from '../log';
import type { GameState, LogKind, Outcome, System, TickContext } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { isFired } = financeModule;
const { appendLog } = logModule;

/**
 * Score hook (victory.md §3 "Score"). STUB: returns null until the victory/score work lands.
 * MERGE NOTE (victory/score agent): replace with `scoreRun` from `src/sim/score.ts` and store the result in
 * `victory.score`. Inputs it needs are all here: the final state, the outcome, ctx (diff.scoreMult) and
 * `salePrice` (a sale's founder wealth = salePrice × finance.founderEquity).
 */
function scoreRun(_state: GameState, _outcome: Outcome, _ctx: TickContext, _salePrice: number | null): null {
  return null;
}

/**
 * Ends the run (victory.md `endRun`, the shared terminal transition): status, outcome, any pending
 * decisions cleared, a log line, the score hook. `salePrice` is the price of a sale ('sold'), else null.
 */
export function endRun(state: GameState, outcome: Outcome, ctx: TickContext, salePrice: number | null = null, text: string | null = null): GameState {
  if (state.status !== 'running') return state;
  const won = outcome.kind === 'victory';
  const kind: LogKind = won ? 'good' : 'bad';
  const s = text !== null ? appendLog(state, kind, text) : state;
  const score = scoreRun(s, outcome, ctx, salePrice); // MERGE NOTE: store in victory.score
  void score;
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
 * - Fired: board pressure at finance.maxPressure while founder equity < finance.controlEquity (finance.md 7g).
 * - Moonshot victory: a victory moonshot (AGI, Quantum Supremacy, Fusion) succeeded (research §4.5).
 * - Timeout: the clock reaching `balance.time.endTick` (2045-01-02) after this tick is a loss.
 * The other victory paths arrive with the M5 victory work.
 */
export const victorySystem: System = (state, ctx) => {
  if (state.status !== 'running') return state;
  if (state.company.negativeCashWeeks >= ctx.balance.economy.bankruptWeeks) {
    return endRun(state, { kind: 'defeat', reason: 'bankruptcy', tick: state.tick }, ctx, null, `${state.company.name} has run out of money and is bankrupt.`);
  }
  if (isFired(state, ctx.balance)) {
    return endRun(state, { kind: 'defeat', reason: 'fired', tick: state.tick }, ctx, null, `The board has removed you as CEO of ${state.company.name}.`);
  }
  if (state.research.victoryMoonshot !== null) {
    return endRun(state, { kind: 'victory', path: 'moonshot', tick: state.tick }, ctx, null, `${state.company.name} wins: the moonshot changed the world.`);
  }
  if (state.tick + 1 < ctx.balance.time.endTick) return state;
  return endRun(state, { kind: 'defeat', reason: 'timeout', tick: state.tick }, ctx);
};
