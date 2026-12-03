// Event effects that touch finance (events-eras.md §2 `EventEffect`, finance.md §6): one entry point so the
// finance rules stay in one place. Used by the rival-offer interpreter (rivalOffers.ts) and the events engine.
//
// Magnitudes are applied as given: the caller scales harmful ones by ctx.diff.eventSeverityMult first
// (events-eras.md §3); positive board pressure still goes through addPressure (× M('boardPressure') ×
// diff.boardPressureMult, and only once a board exists).
import * as financeModule from './finance';
import type { FinanceEventParams } from './finance';
import * as mathModule from './math';
import * as mnaModule from './mna';
import type { EventEffect, GameState, TickContext } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { NO_EVENT_PARAMS, addPressure, annualRevenueOf, relievePressure } = financeModule;
const { clamp } = mathModule;
const { acquireRivalDeal, acquireRivalBlocked, sellCompany, sellBlocked } = mnaModule;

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
      return { ...state, finance: { ...f, founderEquity: clamp(f.founderEquity + e.delta, 0, 1) } };
    case 'sentiment': {
      const pub = f.public;
      if (!pub) return state;
      const sentiment = clamp(pub.sentiment * e.mult, B.sentimentMin, B.sentimentMax);
      const k = sentiment / pub.sentiment;
      const marketCap = pub.marketCap * k;
      return { ...state, finance: { ...f, public: { ...pub, sentiment, marketCap }, valuation: marketCap } };
    }
    case 'guidance': {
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
