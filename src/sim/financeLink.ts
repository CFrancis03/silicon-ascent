// Finance hooks read or called by events (events-eras.md) and victory (victory.md). The finance system
// (docs/specs/finance.md) owns these rules; this file is the single seam between it and events/victory.
// STUBS until finance lands on this branch: each function documents the finance helper it stands for and
// behaves neutrally (a private, unlevered company valued by `playerValuation`).
import * as mathModule from './math';
import * as valuationModule from './valuation';
import type { Balance, DeepReadonly, EventEffect, EventParams, GameState, TickContext } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { playerValuation, playerValuationInput } = valuationModule;

/** Company value (finance `valuation`: private mark, or market cap when public). */
export function companyValue(state: GameState, balance: DeepReadonly<Balance>): number {
  return playerValuation(state, balance);
}

/** Annual revenue run-rate, $ (finance `revenueEma × 52`). */
export function annualRevenueOf(state: GameState, balance: DeepReadonly<Balance>): number {
  return playerValuationInput(state, balance).revenueEma * balance.time.weeksPerYear;
}

/** Whether the company is listed (finance `isPublic`). */
export function isPublicCompany(state: GameState): boolean {
  void state;
  return false;
}

/** Stock-market sentiment multiplier (1 while private). */
export function stockSentiment(state: GameState): number {
  void state;
  return 1;
}

/** Funding rounds taken. */
export function roundsTaken(state: GameState): number {
  void state;
  return 0;
}

/** Outstanding debt ÷ annual revenue (0 without debt). */
export function debtToRevenueOf(state: GameState, balance: DeepReadonly<Balance>): number {
  void state;
  void balance;
  return 0;
}

/**
 * The board fires the founder (victory.md §3 step 1): boardPressure ≥ finance.maxPressure while
 * founderEquity < finance.controlEquity. STUB: never, until the finance knobs exist.
 */
export function boardFiresFounder(state: GameState, balance: DeepReadonly<Balance>): boolean {
  void state;
  void balance;
  return false;
}

/** Event effect kinds that finance applies (finance.md §6: "Event effects ... call finance helpers"). */
export type FinanceEffect = Extract<
  EventEffect,
  { kind: 'boardPressure' | 'equity' | 'sentiment' | 'guidance' | 'investorTarget' | 'acquireRival' }
>;

export function isFinanceEffect(e: EventEffect): e is FinanceEffect {
  return (
    e.kind === 'boardPressure' ||
    e.kind === 'equity' ||
    e.kind === 'sentiment' ||
    e.kind === 'guidance' ||
    e.kind === 'investorTarget' ||
    e.kind === 'acquireRival'
  );
}

/** Whether a finance effect can be applied on this build (choices needing an unsupported one are unavailable). */
export function financeEffectSupported(e: FinanceEffect): boolean {
  return e.kind === 'boardPressure' || e.kind === 'equity' || e.kind === 'sentiment' || e.kind === 'guidance' || e.kind === 'investorTarget';
}

/**
 * Applies a finance event effect (finance `applyFinanceEffect`). Magnitudes arrive already scaled by the
 * event severity rules (events-eras.md §3). Stub: pressure and equity move directly (clamped); sentiment and
 * guidance are no-ops for a private company; investor targets and acquisitions need finance.
 */
export function applyFinanceEventEffect(state: GameState, e: FinanceEffect, params: EventParams, ctx: TickContext): GameState {
  void params;
  const E = ctx.balance.economy;
  switch (e.kind) {
    case 'boardPressure':
      return { ...state, finance: { ...state.finance, boardPressure: clamp(state.finance.boardPressure + e.delta, 0, E.scaleMax) } };
    case 'equity':
      return { ...state, finance: { ...state.finance, founderEquity: clamp(state.finance.founderEquity + e.delta, 0, 1) } };
    default:
      return state;
  }
}
