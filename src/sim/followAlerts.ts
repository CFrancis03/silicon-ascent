// M39 D fast follows on the Dashboard (m39-living-market.md §D2 UI): a warning while rivals eye an uncontested product
// (before the follower is picked) and while an announced follower is still to ship. Display only: no rule, no state.
import { ALERTS, BALANCE } from '../data/balance';
import type { Balance } from '../data/balance';
import { isLiveStage } from './products';
import { followThreats } from './rivalSelectors';
import type { Alert } from './selectors';
import type { DeepReadonly, GameState } from './types';

type FollowAlertKnobs = typeof ALERTS.follow;

const weeksText = (n: number): string => `${String(n)} week${n === 1 ? '' : 's'}`;

/**
 * `rival-follow`: the announced follower that ships soonest ("X ships a rival to your Y in N weeks"), locked or not.
 * `rival-eyeing`: the product closest to drawing a follower, from `eyeWeeks` before its uncontested run reaches
 * `rivals.follow.weeks` (an announced follower contests the category, which resets the run; none while follows are off).
 */
export function followAlerts(state: GameState, balance: DeepReadonly<Balance> = BALANCE, knobs: FollowAlertKnobs = ALERTS.follow): Alert[] {
  const F = balance.rivals.follow;
  if (F.weeks <= 0) return [];
  const out: Alert[] = [];
  const names = new Map(state.products.map((p) => [p.id, p.name]));
  let soon: { rival: string; product: string; weeks: number } | null = null;
  for (const [productId, threats] of followThreats(state)) {
    const product = names.get(productId);
    if (product === undefined) continue;
    for (const t of threats) {
      if (t.live) continue;
      const weeks = Math.max(1, t.weeksLeft);
      if (!soon || weeks < soon.weeks) soon = { rival: t.rivalName, product, weeks };
    }
  }
  if (soon) {
    out.push({
      id: 'rival-follow',
      level: 'warn',
      text: `${soon.rival} ships a rival to your ${soon.product} in ${weeksText(soon.weeks)}. Sharpen its price and quality.`,
    });
  }
  let eyed: { product: string; weeks: number } | null = null;
  for (const p of state.products) {
    if (!isLiveStage(p.stage) || p.uncontestedWeeks <= 0 || p.uncontestedWeeks >= F.weeks) continue;
    const weeks = F.weeks - p.uncontestedWeeks;
    if (weeks > knobs.eyeWeeks) continue;
    if (!eyed || weeks < eyed.weeks) eyed = { product: p.name, weeks };
  }
  if (eyed) {
    out.push({
      id: 'rival-eyeing',
      level: 'warn',
      text: `Rivals are eyeing your ${eyed.product}: no competitor yet. A fast follower may announce within ${weeksText(eyed.weeks)}.`,
    });
  }
  return out;
}
