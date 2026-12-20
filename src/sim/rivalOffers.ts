// Rival offers: decisions rivals force on the player (rivals.md §3.3, §3.7–3.8) — a star poached, a patent suit,
// an offer to buy the company, a distressed rival up for sale. Rivals push the reactive content event of the
// same id onto `events.queue` with its params (events-eras.md §3); the events system makes it pending, drops it
// if its subject vanishes and applies choice 0 when it is ignored. `respondToOffer` answers one by instance id.
import * as eventsModule from './events';
import type { EventInstance, EventParams, EventsState, GameState, RivalOfferKind, TickContext } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { NO_PARAMS, choiceStatus, eventById, queueEvent, resolveEventInstance, waitingEvents } = eventsModule;

export type { ReadCtx } from './events';

/** Content event id → offer kind. */
export const OFFER_EVENTS: Readonly<Record<string, RivalOfferKind>> = {
  rival_acquisition_offer: 'buyout',
  star_poached: 'poach',
  patent_suit: 'patentSuit',
  distressed_rival_sale: 'distressSale',
  // M39 D2 (m39-living-market.md §D2): a fast follower's announcement.
  rival_follow_announce: 'follow',
};

export function offerKindOf(eventId: string): RivalOfferKind | null {
  return OFFER_EVENTS[eventId] ?? null;
}

/** Rival offers waiting for the player (the pending event first, then the queue). */
export function waitingOffers(events: EventsState): EventInstance[] {
  return waitingEvents(events).filter((x) => offerKindOf(x.eventId) !== null && x.params.rivalId !== null);
}

export interface OfferInput {
  kind: RivalOfferKind;
  eventId: string;
  rivalId: string;
  employeeId: string | null;
  productId: string | null;
  amount: number;
}

/**
 * Queues an offer if its content event exists and its default choice can be applied; at most
 * BALANCE.rivals.maxPendingOffers rival offers wait at once (extra ones are dropped).
 */
export function queueOffer(state: GameState, input: OfferInput, ctx: TickContext): GameState {
  const def = eventById(ctx.data, input.eventId);
  const first = def?.choices[0];
  if (!def || !first) return state;
  const params: EventParams = { ...NO_PARAMS, rivalId: input.rivalId, employeeId: input.employeeId, productId: input.productId, amount: input.amount };
  if (!choiceStatus(state, first, params, ctx).available) return state;
  if (waitingOffers(state.events).length >= ctx.balance.rivals.maxPendingOffers) return state;
  return queueEvent(state, input.eventId, params, ctx);
}

/** Answers waiting offer `offerId` (an event instance id) with choice `choiceIndex`. */
export function resolveOffer(state: GameState, offerId: string, choiceIndex: number, ctx: TickContext): { state: GameState; error: string | null } {
  if (!waitingOffers(state.events).some((x) => x.id === offerId)) return { state, error: 'That offer is no longer on the table.' };
  return resolveEventInstance(state, offerId, choiceIndex, ctx, 'action');
}
