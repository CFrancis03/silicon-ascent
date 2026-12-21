// Warning badges of the bottom tabs (docs/specs/market-ui.md §5.8). Pure.
import { BALANCE } from '../../../data/balance';
import { channelGatesDemand, computeThrottleText } from '../../../sim';
import type { CapacityInfo, ComputeThrottle, GameState, RevenueBreakdown } from '../../../sim';
import { CAPACITY_ALERT_UTIL } from '../../alerts';
import { fmtPct } from '../../format';
import { MUI } from './constants';

export interface TabStatus {
  level: 'bad' | 'warn' | null;
  /** One line per issue (same wording as the dashboard alerts). */
  issues: string[];
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** `compute` (M26 L16): only a shortfall that throttles something is an issue. */
export function capacityStatus(info: CapacityInfo, compute?: ComputeThrottle): TabStatus {
  const issues: string[] = [];
  let bad = false;
  let warn = false;
  for (const ch of Object.values(info.channels)) {
    // M39 C: support over capacity is outsourced, not turned away.
    if (ch.load <= 0 || !channelGatesDemand(ch.channel)) continue;
    if (ch.cap <= 0 || ch.utilization > CAPACITY_ALERT_UTIL) {
      bad = true;
      issues.push(
        ch.cap <= 0
          ? `${cap(ch.channel)} capacity is zero: all demand through it is turned away. Hire for it.`
          : `${cap(ch.channel)} is at ${fmtPct(ch.utilization)} of capacity: you are turning away demand. Hire for it.`,
      );
    } else if (ch.utilization > MUI.capacityWarnUtil) {
      warn = true;
      issues.push(`${cap(ch.channel)} is nearly full at ${fmtPct(ch.utilization)} of capacity.`);
    }
  }
  const computeText = compute ? computeThrottleText(compute) : null;
  if (computeText) {
    bad = true;
    issues.push(computeText);
  }
  if (info.stockoutEma > info.stockoutTolerance) {
    bad = true;
    issues.push(`Unfilled demand (${fmtPct(info.stockoutEma, 1)}) is draining your reputation.`);
  }
  return { level: bad ? 'bad' : warn ? 'warn' : null, issues };
}

export function revenueStatus(game: GameState, rev: RevenueBreakdown): TabStatus {
  const issues: string[] = [];
  let bad = false;
  let warn = false;
  if (rev.grossProfit < 0) {
    bad = true;
    issues.push('Gross profit is negative: product revenue does not cover COGS and marketing.');
  }
  for (const p of rev.products) {
    const prod = game.products.find((x) => x.id === p.productId);
    if (!prod || prod.stage === 'development' || prod.stage === 'retired' || prod.launchedTick === null) continue;
    if (game.tick - prod.launchedTick <= BALANCE.products.launchWeeks) continue;
    if (p.profit < 0) {
      warn = true;
      issues.push(`${p.name} lost money last week.`);
    }
  }
  return { level: bad ? 'bad' : warn ? 'warn' : null, issues };
}
