// Feature detection for systems that land after the bots (M5 finance, events, eras, victory). Bots read these
// through the helpers below, so they "light up" automatically when the sim exports the selectors / accepts the
// actions, and play safe defaults until then. Nothing here mutates state or draws randomness.
//
// Contracts are the signed-off specs: docs/specs/finance.md §2 (FinanceState fields), §4 (actions);
// events-eras.md §2 (EventsState.pending), §4 (`resolveEvent`); victory.md (`victoryProgress`).
import * as sim from '../../../src/sim';
import { ACTION_TYPES } from '../../../src/sim';
import type { Action, GameState, TickContext, VictoryPath } from '../../../src/sim';

const SIM = sim as unknown as Readonly<Record<string, unknown>>;
const ACTIONS: ReadonlySet<string> = new Set<string>(ACTION_TYPES);

/** True if the sim accepts this action type (ACTION_TYPES is the runtime list of the Action union). */
export function hasAction(type: string): boolean {
  return ACTIONS.has(type);
}

/** A function exported by src/sim/index.ts under `name`, or null while it doesn't exist. */
export function simFn<F>(name: string): F | null {
  const f = SIM[name];
  return typeof f === 'function' ? (f as F) : null;
}

/**
 * Builds an action whose type is not in the compiled `Action` union yet (finance/events actions before M5 merges).
 * Callers must check `hasAction(type)` first; `tryAction` then validates it against the sim like any other.
 */
export function looseAction(type: string, fields: Record<string, unknown> = {}): Action {
  return { type, ...fields } as unknown as Action;
}

// --- finance (finance.md §2) -------------------------------------------------------------------------------------

export interface TermSheetView {
  roundId: string;
  preMoney: number;
  minRaise: number;
  maxRaise: number;
  stepUp: number;
  targetWeeks: number;
  down: boolean;
  expiresTick: number;
}

export interface LoanView {
  id: string;
  principal: number;
  rateAnnual: number;
  termWeeks: number;
}

/** The finance slice as the bots read it. Every field is optional until M5 lands. */
export interface FinanceView {
  founderEquity: number;
  stage: string;
  boardPressure: number;
  lastRoundTick: number | null;
  termSheet: TermSheetView | null;
  termSheetCooldownUntil: number;
  rounds: number;
  loans: LoanView[];
  isPublic: boolean;
  valuation: number | null;
  revenueEma: number | null;
  buyoutOffer: boolean;
  startupDeals: { id: string; nodeIds: string[]; price: number }[];
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function rec(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export function financeOf(state: GameState): FinanceView {
  const f = rec(state.finance) ?? {};
  const ts = rec(f.termSheet);
  const loans = Array.isArray(f.loans) ? f.loans.map(rec).filter((x): x is Record<string, unknown> => x !== null) : [];
  const deals = Array.isArray(f.startupDeals) ? f.startupDeals.map(rec).filter((x): x is Record<string, unknown> => x !== null) : [];
  return {
    founderEquity: num(f.founderEquity, 1),
    stage: typeof f.stage === 'string' ? f.stage : 'bootstrap',
    boardPressure: num(f.boardPressure, 0),
    lastRoundTick: typeof f.lastRoundTick === 'number' ? f.lastRoundTick : null,
    termSheet: ts
      ? {
          roundId: String(ts.roundId),
          preMoney: num(ts.preMoney, 0),
          minRaise: num(ts.minRaise, 0),
          maxRaise: num(ts.maxRaise, 0),
          stepUp: num(ts.stepUp, 1),
          targetWeeks: num(ts.targetWeeks, 104),
          down: ts.down === true,
          expiresTick: num(ts.expiresTick, 0),
        }
      : null,
    termSheetCooldownUntil: num(f.termSheetCooldownUntil, 0),
    rounds: Array.isArray(f.rounds) ? f.rounds.length : 0,
    loans: loans.map((l) => ({
      id: String(l.id),
      principal: num(l.principal, 0),
      rateAnnual: num(l.rateAnnual, 0),
      termWeeks: num(l.termWeeks, 0),
    })),
    isPublic: rec(f.public) !== null,
    valuation: typeof f.valuation === 'number' ? f.valuation : null,
    revenueEma: typeof f.revenueEma === 'number' ? f.revenueEma : null,
    buyoutOffer: rec(f.buyoutOffer) !== null,
    startupDeals: deals.map((d) => ({
      id: String(d.id),
      nodeIds: Array.isArray(d.nodeIds) ? d.nodeIds.map(String) : [],
      price: num(d.price, Number.POSITIVE_INFINITY),
    })),
  };
}

/** Trailing-13-week revenue × 4 from history (fallback before finance's revenue EMA exists). */
function trailingAnnualRevenue(state: GameState): number {
  const h = state.history.revenue;
  const n = Math.min(13, h.length);
  if (n === 0) return state.company.revenueLastWeek * 52;
  let s = 0;
  for (let i = h.length - n; i < h.length; i++) s += h[i] ?? 0;
  return (s / n) * 52;
}

/** Annual revenue: finance's `annualRevenue(state)` selector, else revenueEma × 52, else trailing history. */
export function annualRevenueOf(state: GameState): number {
  const f = simFn<(s: GameState) => number>('annualRevenue');
  if (f) return f(state);
  const ema = financeOf(state).revenueEma;
  return ema !== null ? ema * 52 : trailingAnnualRevenue(state);
}

/** Company value (finance `valuation` / `companyValue`), or null before finance exists. */
export function valuationOf(state: GameState): number | null {
  const f = simFn<(s: GameState) => number>('companyValue') ?? simFn<(s: GameState) => number>('valuation');
  if (f) return f(state);
  return financeOf(state).valuation;
}

/** victory.md progress per path (0..1), or null before the victory system exports it. */
export function victoryProgressOf(state: GameState, ctx: TickContext): Record<VictoryPath, number> | null {
  const f = simFn<(s: GameState, c?: unknown) => unknown>('victoryProgress');
  if (!f) return null;
  const v = rec(f(state, ctx));
  if (!v) return null;
  return {
    marketCap: num(v.marketCap, 0),
    dominance: num(v.dominance, 0),
    moonshot: num(v.moonshot, 0),
    legacy: num(v.legacy, 0),
  };
}

/** Macro valuation level (world.macro.valuation from M5), 1 before it exists. */
export function macroValuation(state: GameState): number {
  return num(rec(state.world.macro)?.valuation, 1);
}

export function macroPhase(state: GameState): string {
  return state.world.macro.phase;
}

// --- events (events-eras.md §2) ----------------------------------------------------------------------------------

export interface PendingEventView {
  eventId: string;
  rivalId: string | null;
  employeeId: string | null;
  productId: string | null;
  amount: number | null;
}

/** The pending event (M5 shape: `{ eventId, params }`), or null. */
export function pendingEventOf(state: GameState): PendingEventView | null {
  const p = rec(state.events.pending);
  if (!p || typeof p.eventId !== 'string') return null;
  const params = rec(p.params) ?? {};
  const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
  return {
    eventId: p.eventId,
    rivalId: str(params.rivalId),
    employeeId: str(params.employeeId),
    productId: str(params.productId),
    amount: typeof params.amount === 'number' ? params.amount : null,
  };
}

/** Whether the run has finance actions at all (round requests, loans). */
export function financeAvailable(): boolean {
  return hasAction('requestTermSheet') || hasAction('takeLoan');
}
