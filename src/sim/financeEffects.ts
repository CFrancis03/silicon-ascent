// Event effects that touch finance (events-eras.md §2 `EventEffect`, finance.md §6): one entry point so the
// finance rules stay in one place. Used by the rival-offer interpreter (rivalOffers.ts) and the events engine.
//
// Magnitudes are applied as given: the caller scales harmful ones by ctx.diff.eventSeverityMult first
// (events-eras.md §3); positive board pressure still goes through addPressure (× M('boardPressure') ×
// diff.boardPressureMult, and only once a board exists).
import { withFounderEquity } from './equityLog';
import { NO_EVENT_PARAMS, addPressure, annualRevenueOf, relievePressure } from './finance';
import type { FinanceEventParams } from './finance';
import * as mathModule from './math';
import { acquireRivalDeal, acquireRivalBlocked, sellCompany, sellBlocked } from './mna';
import type { EventEffect, GameState, TickContext } from './types';
import { remarkPlayer } from './valuation';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;

export type FinanceEffectKind = 'boardPressure' | 'equity' | 'sentiment' | 'guidance' | 'investorTarget' | 'acquireRival' | 'sellCompany';
export type FinanceEffect = Extract<EventEffect, { kind: FinanceEffectKind }>;

const FINANCE_EFFECT_KINDS: ReadonlySet<string> = new Set<FinanceEffectKind>([
  'boardPressure',
  'equity',
  'sentiment',
  'guidance',
  'investorTarget',
  'acquireRival',
  'sellCompany',
]);

export function isFinanceEffect(e: EventEffect): e is FinanceEffect {
  return FINANCE_EFFECT_KINDS.has(e.kind);
}

/**
 * Why a finance effect can't be applied now (null = it can): `acquireRival` follows the acquireRival
 * rules at `params.amount × priceMult` (feature, active acquirable rival, antitrust, cash); `sellCompany`
 * needs the buying rival (if any) to still afford the price. Other kinds always apply.
 */
export function financeEffectBlocked(
  state: GameState,
  e: FinanceEffect,
  ctx: Pick<TickContext, 'data' | 'balance' | 'diff'>,
  params: FinanceEventParams = NO_EVENT_PARAMS,
): string | null {
  switch (e.kind) {
    case 'acquireRival':
      if (params.rivalId === null || params.amount === null) return 'No company to buy.';
      return acquireRivalBlocked(state, params.rivalId, { payment: 'cash', price: params.amount * e.priceMult }, ctx);
    case 'sellCompany':
      if (params.amount === null) return 'No price on the table.';
      return sellBlocked(state, params.amount * e.priceMult, params.rivalId);
    default:
      return null;
  }
}

/** Applies one finance effect (see the header for severity). A blocked acquireRival/sellCompany leaves the state unchanged. */
export function applyFinanceEffect(
  state: GameState,
  e: FinanceEffect,
  ctx: TickContext,
  params: FinanceEventParams = NO_EVENT_PARAMS,
): GameState {
  if (state.status !== 'running') return state;
  const B = ctx.balance.finance;
  const f = state.finance;
  switch (e.kind) {
    case 'boardPressure':
      return e.delta > 0 ? addPressure(state, e.delta, ctx) : relievePressure(state, -e.delta, ctx);
    case 'equity':
      return withFounderEquity(state, clamp(f.founderEquity + e.delta, 0, 1), 'event', currentEventId(state));
    case 'sentiment': {
      const pub = f.public;
      if (!pub) return state;
      const sentiment = clamp(pub.sentiment * e.mult, B.sentimentMin, B.sentimentMax);
      // M27 §2: sentiment prices the operating value only (cash, stakes and debt are not multiplied).
      const parts = remarkPlayer(state, 0, sentiment, true, ctx.balance);
      const marketCap = parts.value;
      return { ...state, finance: { ...f, public: { ...pub, sentiment, marketCap }, valuation: marketCap, valuationParts: parts } };
    }
    case 'guidance': {
      // Earnings-call choices set the bar on top of the trend the close computed (M27 §4): trend × revenueMult at
      // the trend margin + marginDelta. During the IPO honeymoon this replaces the default ipoGuide × trend bar.
      const pub = f.public;
      if (!pub) return state;
      const expectedRevenue = pub.trendRevenue * e.revenueMult;
      const expectedNetIncome = expectedRevenue * (pub.trendMargin + e.marginDelta);
      return { ...state, finance: { ...f, public: { ...pub, expectedRevenue, expectedNetIncome } } };
    }
    case 'investorTarget': {
      const target = { roundId: null, annualRevenue: annualRevenueOf(f, ctx.balance) * e.revenueMult, dueTick: state.tick + e.weeks };
      return { ...state, finance: { ...f, targets: [...f.targets, target] } };
    }
    case 'acquireRival':
      if (params.rivalId === null || params.amount === null) return state;
      return acquireRivalDeal(state, params.rivalId, { payment: 'cash', price: params.amount * e.priceMult }, ctx).state;
    case 'sellCompany':
      if (params.amount === null || sellBlocked(state, params.amount * e.priceMult, params.rivalId) !== null) return state;
      return sellCompany(state, params.amount * e.priceMult, params.rivalId, ctx);
  }
}

/**
 * The event being resolved now: resolveEventInstance records the history entry (this tick) before it applies the
 * choice's effects, so the newest entry of this tick names it. Null outside an event (e.g. a direct call).
 */
function currentEventId(state: GameState): string | null {
  const h = state.events.history.at(-1);
  return h !== undefined && h.tick === state.tick ? h.eventId : null;
}
