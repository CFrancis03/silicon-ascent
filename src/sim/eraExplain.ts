// Display-only: when the next era can arrive (M24 F12). The "era progress" meter is max(tech, time) and reads 100%
// long before the transition test (tech target met AND the era window open) can pass. Mirrors `eraProgressOf`.
import { BALANCE } from '../data/balance';
import type { Balance } from '../data/balance';
import { gameData } from '../data';
import { tickOfYear } from './calendar';
import { eraProgressOf, eraTechTargetOf } from './systems/world';
import type { DeepReadonly, GameData, GameState } from './types';

export interface EraOutlook {
  era: number;
  /** null in the last era. */
  nextName: string | null;
  /** Window of start years of the next era, or null (no next era). */
  windowYears: [number, number] | null;
  techFrac: number;
  meter: number;
  /** Earliest the next era can start (tech target met and this tick reached), "Jan 1983". */
  earliest: string | null;
  /** The era starts regardless by then ("Jan 1988"). */
  latest: string | null;
  /** Weeks until the earliest date (0 once reached). */
  weeksToEarliest: number;
  text: string;
}

export function eraOutlook(
  state: GameState,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): EraOutlook {
  const W = balance.world;
  const era = state.world.era;
  const parts = eraProgressOf(state.world, state.tick, data, balance);
  const win = W.eraWindow[era - 1] as readonly [number, number] | undefined;
  if (era >= W.eraCount || !win) {
    return {
      era, nextName: null, windowYears: null, techFrac: parts.techFrac, meter: parts.eraProgress, earliest: null, latest: null, weeksToEarliest: 0,
      text: 'This is the last era: no later era arrives. The meter shows time toward the end of the run.',
    };
  }
  const nextName = data.eras[era]?.name ?? `Era ${String(era + 1)}`;
  const tMin = tickOfYear(win[0], balance.time.epoch);
  const earliest = `Jan ${String(win[0])}`;
  const latest = `Jan ${String(win[1])}`;
  const weeksToEarliest = Math.max(0, tMin - state.tick);
  const techPct = `${String(Math.floor(Math.min(1, parts.techFrac) * 100))}%`;
  const techPart =
    parts.techFrac >= 1
      ? 'This era\'s tech target is met.'
      : `Needs ${String(Math.round(eraTechTargetOf(W, era) * 100))}% of this era's technologies discovered (you and rivals; now ${techPct} of the way).`;
  const timePart =
    weeksToEarliest > 0
      ? `Not before ${earliest} (${(weeksToEarliest / 52).toFixed(1)} years away), however much is researched.`
      : `The window is open since ${earliest}.`;
  return {
    era, nextName, windowYears: [win[0], win[1]], techFrac: parts.techFrac, meter: parts.eraProgress, earliest, latest, weeksToEarliest,
    text: `${nextName} arrives between ${String(win[0])} and ${String(win[1])}. ${techPart} ${timePart} It starts by ${latest} at the latest.`,
  };
}
