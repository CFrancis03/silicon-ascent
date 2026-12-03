// Finance hooks read or called by events (events-eras.md) and victory (victory.md). The finance system
// (docs/specs/finance.md, src/sim/finance.ts, financeEffects.ts, mna.ts) owns these rules; this file is the
// single seam between it and events/victory, so neither re-implements a finance rule.
import * as financeModule from './finance';
import * as financeEffectsModule from './financeEffects';
import * as mnaModule from './mna';
import type { FinanceEffect } from './financeEffects';
import type { Balance, DeepReadonly, EventEffect, EventParams, GameState, TickContext } from './types';

export type { FinanceEffect };

type ReadCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

// Imported values bound once at load (see the note in src/sim/tick.ts). finance/mna/victory form a module cycle with
// this file; only hoisted function declarations are bound here, which are live before their modules evaluate.
const { annualRevenueOf: financeAnnualRevenue, isFired, isPublic } = financeModule;
const { applyFinanceEffect, financeEffectBlocked: financeBlocked, isFinanceEffect: isFinanceKind } = financeEffectsModule;
const { absorbRivalByStrongest } = mnaModule;

/** Company value: the finance step's mark (private valuation, or market cap when public). */
export function companyValue(state: GameState, balance: DeepReadonly<Balance>): number {
  void balance;
  return state.finance.valuation;
}

/** Annual revenue run-rate, $ (finance `revenueEma × 52`). */
export function annualRevenueOf(state: GameState, balance: DeepReadonly<Balance>): number {
  return financeAnnualRevenue(state.finance, balance);
}

/** Whether the company is listed. */
export function isPublicCompany(state: GameState): boolean {
  return isPublic(state);
}

/** Stock-market sentiment multiplier (1 while private). */
export function stockSentiment(state: GameState): number {
  return state.finance.public?.sentiment ?? 1;
}

/** Funding rounds taken. */
export function roundsTaken(state: GameState): number {
  return state.finance.rounds.length;
}

/** Outstanding loan principal ÷ annual revenue (0 without debt; principal ÷ $1 when there is no revenue). */
export function debtToRevenueOf(state: GameState, balance: DeepReadonly<Balance>): number {
  let debt = 0;
  for (const l of state.finance.loans) debt += l.principal;
  if (debt <= 0) return 0;
  return debt / Math.max(1, annualRevenueOf(state, balance));
}

/** The board fires the founder (finance `isFired`: pressure at the max while founder equity < controlEquity). */
export function boardFiresFounder(state: GameState, balance: DeepReadonly<Balance>): boolean {
  return isFired(state, balance);
}

export function isFinanceEffect(e: EventEffect): e is FinanceEffect {
  return isFinanceKind(e);
}

/** Why a finance effect can't apply now (null = it can): acquisitions and sales are re-checked by finance. */
export function financeEffectBlocked(state: GameState, e: FinanceEffect, params: Readonly<EventParams>, ctx: ReadCtx): string | null {
  return financeBlocked(state, e, ctx, params);
}

/**
 * A finance effect with its harmful magnitude × severity (events-eras.md §3): pressure up, equity down and
 * sentiment down are scaled; reliefs, guidance, targets and deals are applied as given.
 */
export function severityScaled(e: FinanceEffect, sev: number): FinanceEffect {
  switch (e.kind) {
    case 'boardPressure':
      return e.delta > 0 ? { ...e, delta: e.delta * sev } : e;
    case 'equity':
      return e.delta < 0 ? { ...e, delta: e.delta * sev } : e;
    case 'sentiment':
      return e.mult < 1 ? { ...e, mult: 1 - (1 - e.mult) * sev } : e;
    default:
      return e;
  }
}

/** Applies a finance event effect through finance `applyFinanceEffect`, severity applied here first. */
export function applyFinanceEventEffect(state: GameState, e: FinanceEffect, params: Readonly<EventParams>, ctx: TickContext): GameState {
  return applyFinanceEffect(state, severityScaled(e, ctx.diff.eventSeverityMult), ctx, { ...params });
}

/** `rivalAbsorbed`: the strongest other active rival that can afford it absorbs `rivalId` (finance M&A rules). */
export function absorbByStrongest(state: GameState, rivalId: string, ctx: TickContext): GameState {
  return absorbRivalByStrongest(state, rivalId, ctx);
}
