// M39 D fast follows (m39-living-market.md §D, UI) on the product card and in the designer's RIVALS column. Display only:
// the same data as the Dashboard alerts (src/sim/followAlerts.ts): `followThreats`, `uncontestedWeeks`, ALERTS.follow.
import { ALERTS, BALANCE } from '../data/balance';
import { followThreats, isLiveStage } from '../sim';
import type { GameState } from '../sim';

/** One product's countdown: an announced follower still to ship, or rivals about to pick one. */
export type FollowNotice =
  | { kind: 'incoming'; rival: string; entry: string; weeks: number; locked: boolean }
  | { kind: 'eyeing'; weeks: number; uncontested: number; trigger: number };

/** An announced, unshipped follower entering a category. */
export interface FollowEntrant {
  rival: string;
  entry: string;
  weeks: number;
}

export const weeksLabel = (n: number): string => `${String(n)} week${n === 1 ? '' : 's'}`;

/** Announced, unshipped follows with their rival entry; weeks match the Dashboard alert (never under 1). */
function pending(state: GameState): (FollowEntrant & { productId: string; categoryId: string; locked: boolean })[] {
  const entries = new Map(state.rivals.flatMap((r) => r.products.map((p) => [p.id, p] as const)));
  const out: (FollowEntrant & { productId: string; categoryId: string; locked: boolean })[] = [];
  for (const [productId, threats] of followThreats(state)) {
    for (const t of threats) {
      const p = entries.get(t.entryId);
      if (t.live || !p) continue;
      out.push({ productId, categoryId: p.categoryId, rival: t.rivalName, entry: p.name, weeks: Math.max(1, t.weeksLeft), locked: t.locked });
    }
  }
  return out;
}

/** Countdowns by player product id (none while follows are off). */
export function followNotices(state: GameState): Map<string, FollowNotice> {
  const out = new Map<string, FollowNotice>();
  const trigger = BALANCE.rivals.follow.weeks;
  if (trigger <= 0) return out;
  for (const p of state.products) {
    const weeks = trigger - p.uncontestedWeeks;
    if (!isLiveStage(p.stage) || p.uncontestedWeeks <= 0 || weeks <= 0 || weeks > ALERTS.follow.eyeWeeks) continue;
    out.set(p.id, { kind: 'eyeing', weeks, uncontested: p.uncontestedWeeks, trigger });
  }
  for (const f of pending(state)) {
    const cur = out.get(f.productId);
    if (cur?.kind === 'incoming' && cur.weeks <= f.weeks) continue;
    out.set(f.productId, { kind: 'incoming', rival: f.rival, entry: f.entry, weeks: f.weeks, locked: f.locked });
  }
  return out;
}

/** Announced followers about to enter `categoryId`, soonest first. */
export function followEntrants(state: GameState, categoryId: string): FollowEntrant[] {
  if (BALANCE.rivals.follow.weeks <= 0) return [];
  return pending(state)
    .filter((f) => f.categoryId === categoryId)
    .sort((a, b) => a.weeks - b.weeks)
    .map(({ rival, entry, weeks }) => ({ rival, entry, weeks }));
}
