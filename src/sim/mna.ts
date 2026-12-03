// M&A and exits (docs/specs/finance.md §4): selling the company. Acquisitions, startups and integrations
// are added with the finance logic.
import * as formatModule from './format';
import * as victoryModule from './systems/victory';
import type { GameState, TickContext } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { formatMoney } = formatModule;
const { endRun } = victoryModule;

/**
 * Sells the company for `price` to `buyerId` (a rival id, or null for a private-equity buyer): the rival pays,
 * and the run ends as a scored exit (`endRun` defeat 'sold'; founder wealth = price × founderEquity).
 */
export function sellCompany(state: GameState, price: number, buyerId: string | null, ctx: TickContext): GameState {
  if (state.status !== 'running') return state;
  const buyer = buyerId === null ? null : (state.rivals.find((r) => r.id === buyerId) ?? null);
  const paid = buyer ? { ...state, rivals: state.rivals.map((r) => (r === buyer ? { ...r, cash: r.cash - price } : r)) } : state;
  return endRun(
    paid,
    { kind: 'defeat', reason: 'sold', tick: state.tick },
    ctx,
    price,
    `${state.company.name} is sold to ${buyer?.name ?? 'a private-equity fund'} for ${formatMoney(price)}.`,
  );
}

/** Why a sale to `buyerId` at `price` can't close now (null = it can): a rival buyer must be active and able to pay. */
export function sellBlocked(state: GameState, price: number, buyerId: string | null): string | null {
  if (buyerId === null) return null;
  const buyer = state.rivals.find((r) => r.id === buyerId);
  if (!buyer || buyer.status !== 'active') return 'The buyer is no longer in business.';
  if (buyer.cash < price) return `${buyer.name} can no longer pay ${formatMoney(price)}.`;
  return null;
}

/** Terms of an acquisition: payment, and a fixed price (events: params.amount × mult) or null = the rule price. */
export interface AcquireTerms {
  payment: 'cash' | 'stock';
  price: number | null;
}

/** Why the player can't buy `rivalId` on `terms` now (null = allowed). */
export function acquireRivalBlocked(_state: GameState, _rivalId: string, _terms: AcquireTerms, _ctx: Pick<TickContext, 'data' | 'balance' | 'diff'>): string | null {
  return 'Acquisitions are not available yet.';
}

/** acquireRival (finance.md §4). */
export function acquireRivalDeal(state: GameState, rivalId: string, terms: AcquireTerms, ctx: TickContext): { state: GameState; error: string | null } {
  const blocked = acquireRivalBlocked(state, rivalId, terms, ctx);
  return { state, error: blocked };
}
