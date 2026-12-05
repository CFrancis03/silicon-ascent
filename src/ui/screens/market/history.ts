// Helpers over the decoded per-segment market history (the `marketHistory` selector).
import type { MarketHistorySeries } from '../../../sim';

/** The last `n` values of a series. */
export function tail<T>(values: readonly T[], n: number): T[] {
  return values.slice(Math.max(0, values.length - n));
}

/**
 * Owner's share `ticksAgo` weeks before the newest sample: the sample at that tick or the nearest older one.
 * Null when the history does not reach back that far (or there is none). A missing owner counts as 0.
 */
export function shareAt(hist: MarketHistorySeries | null | undefined, owner: string, ticksAgo: number): number | null {
  if (!hist || hist.ticks.length === 0) return null;
  const last = hist.ticks[hist.ticks.length - 1] as number;
  const target = last - ticksAgo;
  let lo = 0;
  let hi = hist.ticks.length - 1;
  let at = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((hist.ticks[mid] as number) <= target) {
      at = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (at < 0) return null;
  return hist.shares[owner]?.[at] ?? 0;
}

/** Newest sample of a series, or null. */
export function latest(values: readonly number[] | undefined): number | null {
  return values && values.length > 0 ? (values[values.length - 1] as number) : null;
}
