// Display-only explanations for a product's lifecycle stage and for what moved its sales this week (M24 F7).
// Pure; `productMarkers` compares two consecutive states, so the UI store records them as the game advances.
import { BALANCE } from '../data/balance';
import type { Balance } from '../data/balance';
import { gameData } from '../data';
import { eventById } from './events';
import { fmtPct } from './figures';
import type { DeepReadonly, GameState, ProductState } from './types';

export interface StageExplain {
  stage: ProductState['stage'];
  /** One sentence naming what put the product in this stage. */
  why: string;
  /** What the player can do about it; null when nothing needs fixing. */
  fix: string | null;
}

/** Why the product is in its lifecycle stage and what fixes a bad one (mirrors `lifecycleStage` in products.ts). */
export function stageExplain(state: GameState, productId: string, balance: DeepReadonly<Balance> = BALANCE): StageExplain | null {
  const p = state.products.find((x) => x.id === productId);
  if (!p) return null;
  const P = balance.products;
  switch (p.stage) {
    case 'development':
      return { stage: p.stage, why: 'Still being built.', fix: null };
    case 'retired':
      return { stage: p.stage, why: 'Retired: no longer sold.', fix: null };
    case 'launch': {
      const left = p.launchedTick === null ? P.launchWeeks : Math.max(0, P.launchWeeks - (state.tick - p.launchedTick));
      return { stage: p.stage, why: `Launch window: the first ${String(P.launchWeeks)} weeks after release (${String(left)} left).`, fix: null };
    }
    case 'growth':
      return { stage: p.stage, why: `Growth: its target share is rising by more than ${fmtPct(P.growthRiseFrac, 1)} a week.`, fix: null };
    case 'maturity':
      return { stage: p.stage, why: 'Maturity: its share has stopped rising, but freshness and features are healthy.', fix: null };
    case 'decline': {
      if (p.freshness < P.declineFreshness) {
        return {
          stage: p.stage,
          why: `Decline because freshness is ${fmtPct(p.freshness)}, under the ${fmtPct(P.declineFreshness)} floor.`,
          fix: 'Release an update: it restores freshness.',
        };
      }
      return {
        stage: p.stage,
        why: `Decline because its features have fallen under ${fmtPct(P.declineRel)} of the best product in its market (freshness is ${fmtPct(p.freshness)}, which is fine).`,
        fix: 'An update will not fix this: build a new version with newer parts.',
      };
    }
  }
}

export type MarkerKind = 'rival-launch' | 'rival-price' | 'own-price' | 'own-update' | 'event';

export interface ProductMarker {
  tick: number;
  kind: MarkerKind;
  text: string;
}

/** Smallest rival price drop (fraction) reported as a price cut. Display knob. */
export const PRICE_CUT_MIN = 0.03;

/** What changed between two consecutive states that could move product `productId`'s sales. */
export function productMarkers(prev: GameState, next: GameState, productId: string): ProductMarker[] {
  const p0 = prev.products.find((x) => x.id === productId);
  const p1 = next.products.find((x) => x.id === productId);
  if (!p1) return [];
  const out: ProductMarker[] = [];
  const tick = next.tick;
  const liveBefore = new Map<string, number>();
  for (const r of prev.rivals) for (const rp of r.products) if (rp.status === 'live') liveBefore.set(rp.id, rp.price);
  for (const r of next.rivals) {
    for (const rp of r.products) {
      if (rp.status !== 'live' || rp.categoryId !== p1.categoryId) continue;
      const before = liveBefore.get(rp.id);
      if (before === undefined) out.push({ tick, kind: 'rival-launch', text: `${r.name} launched ${rp.name} in your category.` });
      else if (rp.price < before * (1 - PRICE_CUT_MIN)) {
        out.push({ tick, kind: 'rival-price', text: `${r.name} cut the price of ${rp.name} by ${fmtPct(1 - rp.price / before)}.` });
      }
    }
  }
  if (p1.lastPriceChangeTick !== null && p1.lastPriceChangeTick === prev.tick) out.push({ tick, kind: 'own-price', text: `You changed the price of ${p1.name}.` });
  if (p0 && p0.update !== null && p1.update === null && p1.freshness > p0.freshness) {
    out.push({ tick, kind: 'own-update', text: `${p1.name} update released (freshness restored).` });
  }
  const last = next.events.history[next.events.history.length - 1];
  if (last && last !== prev.events.history[prev.events.history.length - 1]) {
    out.push({ tick, kind: 'event', text: `Event: ${eventById(gameData, last.eventId)?.title ?? last.eventId}.` });
  }
  return out;
}

/** The marker(s) nearest in time to a revenue move of more than `minChange` this week, or null. */
export function biggestChange(
  revenue: readonly number[],
  markers: readonly ProductMarker[],
  lastTick: number,
  minChange = 0.15,
): { change: number; causes: ProductMarker[] } | null {
  if (revenue.length < 2) return null;
  const a = revenue[revenue.length - 2] as number;
  const b = revenue[revenue.length - 1] as number;
  if (a <= 0) return null;
  const change = b / a - 1;
  if (Math.abs(change) < minChange) return null;
  return { change, causes: markers.filter((m) => m.tick >= lastTick - 1) };
}
