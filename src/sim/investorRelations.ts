// M30 L3 investor relations (docs/specs/design-m30-a.md §2): a weekly budget a public company spends to lift its
// valuation multiple, with diminishing returns, a cap (maxLift) and decay when it stops. Paid from cash outside net
// income (like loan principal and buybacks). The rule (irWeek, irAdjOf), the action and a read-only view. Pure.
import { BALANCE } from '../data/balance';
import { formatMoney } from './format';
import { appendLog } from './log';
import type { ActionOf, ActionResult, Balance, DeepReadonly, GameState, InvestorRelations, TickContext } from './types';

type IrKnobs = DeepReadonly<Balance['finance']['investorRelations']>;

/** Unit conversion for text, not a tuning knob. */
const PERCENT = 100;

/** A fresh programme (no budget, no lift). */
export const NO_IR: InvestorRelations = { weekly: 0, level: 0, spentLastWeek: 0 };

/** The level a weekly `spend` settles at: 1 − exp(−(spend / max(1, revenueEma)) / refFrac), 0..1. */
export function irTarget(spend: number, revenueEma: number, K: IrKnobs): number {
  if (!(spend > 0) || !(K.refFrac > 0)) return 0;
  return 1 - Math.exp(-spend / Math.max(1, revenueEma) / K.refFrac);
}

/** The valuation-multiple factor of a level: 1 + maxLift × clamp(level, 0, 1). */
export function irAdjOf(level: number, K: IrKnobs): number {
  return 1 + K.maxLift * Math.min(1, Math.max(0, level));
}

/**
 * One finance week of the programme: spend = public ? min(weekly, max(0, cash)) : 0, then the level moves toward the
 * spend's target at `rise` (up) or `decay` (down). Returns the new slice; the caller takes `spentLastWeek` from cash.
 */
export function irWeek(ir: InvestorRelations, cash: number, revenueEma: number, isPublic: boolean, K: IrKnobs): InvestorRelations {
  const spend = isPublic ? Math.min(Math.max(0, ir.weekly), Math.max(0, cash)) : 0;
  const target = irTarget(spend, revenueEma, K);
  const rate = target >= ir.level ? K.rise : K.decay;
  const level = Math.min(1, Math.max(0, ir.level + rate * (target - ir.level)));
  return { weekly: ir.weekly, level, spentLastWeek: spend };
}

/** The largest budget allowed now: maxRevenueFrac × weekly revenue (EMA). */
export function irMaxWeekly(state: Pick<GameState, 'finance'>, K: IrKnobs): number {
  return K.maxRevenueFrac * Math.max(0, state.finance.revenueEma);
}

/** Why `weekly` can't be set now (null = it can). */
export function irBlocked(state: GameState, weekly: number, K: IrKnobs): string | null {
  if (typeof weekly !== 'number' || !Number.isFinite(weekly) || weekly < 0) return 'Set a budget of zero or more.';
  if (weekly > 0 && state.finance.public === null) return 'Investor relations is for public companies: list the company first.';
  const max = irMaxWeekly(state, K);
  if (weekly > max * (1 + 1e-9)) return `The budget can be at most ${formatMoney(max)} a week (${String(Math.round(K.maxRevenueFrac * PERCENT))}% of weekly revenue).`;
  return null;
}

export function setInvestorRelations(state: GameState, action: ActionOf<'setInvestorRelations'>, ctx: TickContext): ActionResult {
  const K = ctx.balance.finance.investorRelations;
  const blocked = irBlocked(state, action.weekly, K);
  if (blocked !== null) return { state, error: blocked };
  const f = state.finance;
  const s: GameState = { ...state, finance: { ...f, ir: { ...f.ir, weekly: action.weekly } } };
  const text =
    action.weekly > 0 ? `Investor relations budget set to ${formatMoney(action.weekly)} a week.` : 'Investor relations budget stopped; its lift on the valuation fades over the coming months.';
  return { state: appendLog(s, 'info', text), error: null };
}

/** What the Finance screen shows for the programme. */
export interface InvestorRelationsView {
  available: boolean;
  /** Why it can't be used now (null = it can). */
  why: string | null;
  weekly: number;
  maxWeekly: number;
  /** 0..1 now, and the level today's budget settles at. */
  level: number;
  targetLevel: number;
  /** The multiple's lift now and at that level (fractions: 0.03 = +3%). */
  lift: number;
  targetLift: number;
  maxLift: number;
  spentLastWeek: number;
}

export function investorRelationsView(state: GameState, balance: DeepReadonly<Balance> = BALANCE): InvestorRelationsView {
  const K = balance.finance.investorRelations;
  const ir = state.finance.ir;
  const pub = state.finance.public !== null;
  const spend = pub ? ir.weekly : 0;
  const targetLevel = irTarget(spend, state.finance.revenueEma, K);
  return {
    available: pub,
    why: pub ? null : 'Investor relations is for public companies: list the company first.',
    weekly: ir.weekly,
    maxWeekly: irMaxWeekly(state, K),
    level: ir.level,
    targetLevel,
    lift: irAdjOf(ir.level, K) - 1,
    targetLift: irAdjOf(targetLevel, K) - 1,
    maxLift: K.maxLift,
    spentLastWeek: ir.spentLastWeek,
  };
}
