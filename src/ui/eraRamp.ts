// M30 E2 wording for an era change: pay climbs in over weeks, it does not land at once. Display only; the numbers come
// from the sim's `eraCostRamp` / `eraCostOutlook`.
import { eraCostRamp } from '../sim';
import type { EraCostRamp, GameState } from '../sim';

const pct = (x: number): string => `${String(Math.round((x - 1) * 100))}%`;

/** "pay rises 50% over the next 52 weeks, and ... (about +$12k/wk at your size)". */
export function eraRampPhrase(ramp: EraCostRamp, money: (n: number) => string): string {
  const amount = `(about +${money(ramp.extraPerWeek)}/wk at your size once it is all in)`;
  const seats = ramp.ratio - ramp.step > 0.05;
  const weeks = `${String(ramp.rampWeeks)} week${ramp.rampWeeks === 1 ? '' : 's'}`;
  const pay = ramp.step > 1.005 ? (ramp.rampWeeks > 0 ? `pay rises ${pct(ramp.step)} over the next ${weeks}` : `pay rises ${pct(ramp.step)}`) : 'pay stays level';
  if (seats) return `${pay}, and each staff seat grows to stand for more people over about a year, so pay, rent and overhead end ${pct(ramp.ratio)} higher ${amount}`;
  return `${pay}; rent and overhead follow ${amount}`;
}

/** The era-change note (null when the era did not change). */
export function eraChangeText(prev: GameState, next: GameState, money: (n: number) => string): string | null {
  if (next.world.era <= prev.world.era) return null;
  const ramp = eraCostRamp(next, next.world.era);
  return `Era ${String(next.world.era)} costs: ${eraRampPhrase(ramp, money)}. Revenue does not rise by itself: check the runway.`;
}
