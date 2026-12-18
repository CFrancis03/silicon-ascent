// L19: which segments count toward Dominance, with your share against the requirement. Pure and display only;
// it applies the same rule as the sim's victoryMetrics (a segment counts when it is at least minSegmentFrac of world spend).
import { BALANCE } from '../data/balance';
import { gameData } from '../data';
import { PLAYER_ID } from '../sim';
import type { GameState } from '../sim';
import { effectiveBars } from './components/victoryRule';
import { fmtPct } from './format';

export interface DominanceSegment {
  id: string;
  name: string;
  /** Your share of the segment, 0..1. */
  share: number;
  /** The share the path requires. */
  need: number;
  /** This segment's part of the whole world market, 0..1. */
  worldFrac: number;
  /** Counts toward the path (big enough). */
  counts: boolean;
  /** You are at or above the requirement. */
  dominated: boolean;
}

export function dominanceSegments(g: GameState): DominanceSegment[] {
  const D = BALANCE.victory.dominance;
  const bar = effectiveBars(g).dominanceShare;
  let world = 0;
  for (const id in g.market.segments) world += g.market.segments[id]?.size ?? 0;
  const out: DominanceSegment[] = [];
  for (const id in g.market.segments) {
    const size = g.market.segments[id]?.size ?? 0;
    const share = g.market.segmentShares[id]?.[PLAYER_ID] ?? 0;
    const worldFrac = world > 0 ? size / world : 0;
    const counts = size >= D.minSegmentFrac * world;
    out.push({ id, name: gameData.segments.find((s) => s.id === id)?.name ?? id, share, need: bar, worldFrac, counts, dominated: counts && share >= bar });
  }
  // Counting segments first, closest to the requirement first.
  return out.sort((a, b) => Number(b.counts) - Number(a.counts) || b.share / b.need - a.share / a.need);
}

/** One line per segment for a tooltip: "Home Users 18% of 45% needed" or "... doesn't count (under 4% of the world market)". */
export function dominanceRows(g: GameState): [string, string][] {
  const D = BALANCE.victory.dominance;
  return dominanceSegments(g).map((s) => [
    s.name,
    s.counts
      ? `${fmtPct(s.share, 1)} of ${fmtPct(s.need, 0)} needed${s.dominated ? ' (done)' : ''}`
      : `${fmtPct(s.share, 1)}: doesn't count (under ${fmtPct(D.minSegmentFrac, 0)} of the world market, it is ${fmtPct(s.worldFrac, 1)})`,
  ]);
}
