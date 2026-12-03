import * as rivalOffersModule from '../rivalOffers';
import type { System } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { sweepOffers } = rivalOffersModule;

/**
 * Pipeline step 8 — events. Until M5 only the rival offers (rivalActivity.pendingOffers): offers whose
 * subject vanished are dropped and ignored ones get their default choice at autoResolveTick.
 */
export const eventsSystem: System = (state, ctx) => sweepOffers(state, ctx);
