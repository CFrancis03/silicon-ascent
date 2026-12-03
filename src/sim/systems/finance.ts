import { weeklyNet } from '../economy';
import type { System } from '../types';

/**
 * Pipeline step 7 — finance. M1 implements step 7a (cash flow, docs/specs/economy.md §3):
 * `cash += revenue − COGS − marketing − burn` (interest, loans, funding, stock and the board arrive
 * with the finance spec in M5), then the consecutive "cash <= 0 at end of week" counter that the
 * victory step turns into bankruptcy.
 */
export const financeSystem: System = (state) => {
  const co = state.company;
  const cash = co.cash + weeklyNet(co);
  const negativeCashWeeks = cash <= 0 ? co.negativeCashWeeks + 1 : 0;
  return { ...state, company: { ...co, cash, negativeCashWeeks } };
};
