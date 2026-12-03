import type { System } from '../types';

function pushBounded(series: readonly number[], value: number, max: number): number[] {
  const start = series.length + 1 > max ? series.length + 1 - max : 0;
  const out = series.slice(start);
  out.push(value);
  return out;
}

/** Pipeline step 11 — record weekly sparkline samples and trim the log. */
export const historySystem: System = (state, ctx) => {
  const { maxWeeks } = ctx.balance.history;
  const { maxEntries } = ctx.balance.log;
  const log = state.log.length > maxEntries ? state.log.slice(state.log.length - maxEntries) : state.log;
  return {
    ...state,
    history: {
      ...state.history,
      cash: pushBounded(state.history.cash, state.company.cash, maxWeeks),
      revenue: pushBounded(state.history.revenue, state.company.revenueLastWeek, maxWeeks),
    },
    log,
  };
};
