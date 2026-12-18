// What buying a rival would really do (M26 M20 / L12): scale next to your valuation and cash, what comes with it
// (cash, revenue, products), equity afterwards and the combined segment shares. Display-only; the deal itself
// is `acquireRivalDeal`. Pure.
import { acquisitionQuote, proFormaValue } from './mna';
import type { AcquireTerms, AcquisitionQuote } from './mna';
import { creditLimit } from './finance';
import { activeProductCount } from './products';
import { debtOf } from './valuation';
import type { GameData, GameState, TickContext } from './types';

type ReadCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

/**
 * Why a deal can't happen, ordered by how final it is: a rule that no money fixes comes first
 * ('gone', 'neverSells'), then a missing capability, then things you can change (cash, stock room, antitrust).
 */
export type AcquireBlockKind = 'gone' | 'neverSells' | 'capability' | 'stockPublicOnly' | 'stockTooBig' | 'cash' | 'antitrust' | 'other';

export interface AcquirePreview {
  quote: AcquisitionQuote;
  rivalName: string;
  archetype: string;
  blockKind: AcquireBlockKind | null;
  /** The rule in plain words (the sim's reason), shown first. */
  blockText: string | null;
  /** Rival's live product revenue + fees, $/wk (all of it, before the product cap). */
  rivalRevenue: number;
  /** The part of it that moves over: the products that fit under the product cap (the sim keeps the best sellers). */
  movingRevenue: number;
  /** Revenue of the products that would be shut down at the cap. */
  droppedRevenue: number;
  /** Techs they own that you lack (what the deal adds). */
  techsYouLack: number;
  /**
   * A deal was made this week: company value is re-marked at the next tick, so "now" and "after" would be stale
   * (they would not count the deal already done).
   */
  valuesStale: boolean;
  rivalCash: number;
  rivalValuation: number;
  /** Price relative to your valuation and your cash (0 when either is zero). */
  priceVsValuation: number;
  priceVsCash: number;
  /** Cash deal: price minus the rival's cash you take over (never below 0). Stock deals pay no cash. */
  netCashOut: number;
  /**
   * M30 D6, the held stake shown before you buy: the fraction you already own, the price before it, and what it takes
   * off ($; 0 without a stake). quote.price = fullPrice − stakeDiscount.
   */
  stakeHeld: number;
  fullPrice: number;
  stakeDiscount: number;
  /** M30 D6: the cash a cash deal needs (the price net of the target's cash; the affordability test). 0 for stock. */
  cashNeeded: number;
  /** M30 D6: loans still available now (credit limit − debt). */
  creditRoom: number;
  /**
   * M30 D6: borrowing that would make a cash deal affordable: 0 when cash covers it, cashNeeded − cash when the credit
   * room covers that, null when even the credit room does not (or for a stock deal: 0).
   */
  loanNeeded: number | null;
  /** Live products that move over, and those dropped because you are at the product cap. */
  productsMoving: number;
  productsDropped: number;
  equityBefore: number;
  equityAfter: number;
  /**
   * Company value now and right after the deal, pro forma (M27 §2: the quote's marketCapOf with the target's revenue
   * booked at your multiple, its cash in and a cash price out). The market cap when public, the private mark otherwise.
   */
  valueNow: number;
  valueAfter: number;
  /** The same as valueNow / valueAfter for a public company; null if private. */
  marketCapNow: number | null;
  marketCapAfter: number | null;
  /** Segments where the two of you together hold 15%+, with the antitrust limit. */
  overlap: { segmentId: string; segmentName: string; yours: number; theirs: number; combined: number }[];
  antitrustLimit: number;
}

function kindOf(q: AcquisitionQuote, archAcquirable: boolean, rivalActive: boolean, hasCap: boolean): AcquireBlockKind | null {
  // archAcquirable: the player may buy the archetype (M30 D6 playerAcquirable).
  if (q.blocked === null) return null;
  if (!rivalActive) return 'gone';
  if (!archAcquirable) return 'neverSells';
  if (!hasCap) return 'capability';
  if (q.blocked.startsWith('Only a public')) return 'stockPublicOnly';
  if (q.blocked.startsWith('The deal is too large')) return 'stockTooBig';
  if (q.blocked.startsWith('Not enough cash')) return 'cash';
  if (q.blocked.startsWith('Antitrust')) return 'antitrust';
  return 'other';
}

export function acquirePreview(state: GameState, rivalId: string, terms: AcquireTerms, ctx: ReadCtx): AcquirePreview | null {
  const r = state.rivals.find((x) => x.id === rivalId);
  const quote = acquisitionQuote(state, rivalId, terms, ctx);
  if (!r || !quote) return null;
  const data: GameData = ctx.data;
  const arch = ctx.balance.rivals.arch[r.archetype];
  const hasCap = state.research.unlocked.features.includes('acquisitions');
  const live = r.products.filter((p) => p.status === 'live').map((p, i) => ({ i, rev: p.last.revenue + p.last.feeRevenue }));
  const rivalRevenue = live.reduce((a, x) => a + x.rev, 0);
  const pub = state.finance.public;
  const equityBefore = state.finance.founderEquity;
  const room = Math.max(0, ctx.balance.products.maxProducts - activeProductCount(state.products));
  // The same pick as acquireRivalDeal: best sellers first, the rest drop at the cap.
  const keep = new Set(live.slice().sort((a, b) => b.rev - a.rev || a.i - b.i).slice(0, room).map((x) => x.i));
  const movingRevenue = live.filter((x) => keep.has(x.i)).reduce((a, x) => a + x.rev, 0);
  const valuesStale = state.rivals.some((x) => x.status === 'acquired' && x.acquiredBy === 'player' && x.endedTick === state.tick);
  // Company value after the deal re-marks on real revenue next week, and the shut-down products bring none.
  const dropsSome = live.length > keep.size;
  const movingFrac = dropsSome && rivalRevenue > 0 ? movingRevenue / rivalRevenue : dropsSome ? 0 : 1;
  const held = quote.stake;
  const creditRoom = Math.max(0, creditLimit(state, ctx.balance) - debtOf(state.finance));
  const gap = quote.cashNeeded - Math.max(0, state.company.cash);
  const valueAfter = proFormaValue(state, { revenueEma: r.revenueEma * movingFrac, cash: r.cash }, terms.payment === 'cash' ? quote.price : 0, ctx.balance, -held * r.valuation);
  const shares = state.market.segmentShares;
  const overlap = Object.keys(shares).flatMap((segmentId) => {
    const row = shares[segmentId];
    if (!row) return [];
    const yours = row['player'] ?? 0;
    const theirs = row[r.id] ?? 0;
    if (yours + theirs < 0.15 || theirs <= 0) return [];
    return [{ segmentId, segmentName: data.segments.find((s) => s.id === segmentId)?.name ?? segmentId, yours, theirs, combined: yours + theirs }];
  });
  overlap.sort((a, b) => b.combined - a.combined);
  return {
    quote,
    rivalName: r.name,
    archetype: r.archetype,
    blockKind: kindOf(quote, arch.playerAcquirable, r.status === 'active', hasCap),
    blockText: quote.blocked,
    rivalRevenue,
    movingRevenue,
    droppedRevenue: rivalRevenue - movingRevenue,
    techsYouLack: quote.nodes,
    valuesStale,
    rivalCash: Math.max(0, r.cash),
    rivalValuation: r.valuation,
    priceVsValuation: state.finance.valuation > 0 ? quote.price / state.finance.valuation : 0,
    priceVsCash: state.company.cash > 0 ? quote.price / state.company.cash : 0,
    netCashOut: terms.payment === 'cash' ? Math.max(0, quote.price - Math.max(0, r.cash)) : 0,
    stakeHeld: held,
    fullPrice: quote.fullPrice,
    stakeDiscount: quote.stakeDiscount,
    cashNeeded: quote.cashNeeded,
    creditRoom,
    loanNeeded: terms.payment !== 'cash' ? 0 : gap <= 0 ? 0 : gap <= creditRoom ? gap : null,
    productsMoving: Math.min(quote.products, room),
    productsDropped: Math.max(0, quote.products - room),
    equityBefore,
    equityAfter: equityBefore * (1 - quote.dilution),
    valueNow: quote.valueNow,
    valueAfter,
    marketCapNow: pub ? quote.valueNow : null,
    marketCapAfter: pub ? valueAfter : null,
    overlap,
    antitrustLimit: ctx.balance.finance.mna.antitrustBlockShare,
  };
}

/** Preview for every quote of `acquisitionOptions` (same order). */
export function acquirePreviews(state: GameState, quotes: readonly AcquisitionQuote[], ctx: ReadCtx): AcquirePreview[] {
  return quotes.flatMap((q) => {
    const p = acquirePreview(state, q.rivalId, { payment: q.payment, price: null }, ctx);
    return p ? [p] : [];
  });
}
