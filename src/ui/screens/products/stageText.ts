import { pluralize } from '../../format';
// Display wording for a product's lifecycle stage (M26 M19, L20). The stage is a sim concept about freshness and
// features, not about revenue, so the badge says so and sits next to the revenue trend instead of contradicting it.

/** A "decline" product is only called Ageing when its money says otherwise. */
export const GROWING_TREND = 0.02;
/** Target-pool share from which an ageing product still counts as the leader. */
export const LEADER_SHARE = 0.3;
/** Weeks with no revenue before the screen suggests retiring a live product. */
export const DEAD_WEEKS = 8;

export interface StageView {
  /** What the badge says. */
  label: string;
  /** Revenue change of the last 4 weeks against the 4 weeks a quarter earlier, or null without history. */
  trend: number | null;
  /** Weeks in a row with $0 revenue (0 if it earns). */
  deadWeeks: number;
  /** Set when a live product earns nothing and could be retired. */
  retireHint: string | null;
  /** True when the sim's stage reads worse than the money does. */
  ageing: boolean;
}

const avg = (xs: readonly number[]): number => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

export function revenueTrend(revenue: readonly number[] | undefined): number | null {
  if (!revenue || revenue.length < 17) return null;
  const now = avg(revenue.slice(-4));
  const before = avg(revenue.slice(-17, -13));
  return before > 0 ? now / before - 1 : null;
}

export function stageView(stage: string, revenue: readonly number[] | undefined, targetShare: number | undefined, income: number): StageView {
  const trend = revenueTrend(revenue);
  let deadWeeks = 0;
  if (revenue) for (let i = revenue.length - 1; i >= 0 && (revenue[i] ?? 0) <= 0; i--) deadWeeks++;
  const live = stage !== 'development' && stage !== 'retired';
  const ageing = stage === 'decline' && ((trend !== null && trend > GROWING_TREND) || (targetShare ?? 0) >= LEADER_SHARE);
  const dead = live && income <= 0 && deadWeeks >= DEAD_WEEKS;
  return {
    label: ageing ? 'ageing' : stage,
    trend,
    deadWeeks,
    ageing,
    retireHint: dead ? `Earns $0 and has for ${pluralize(deadWeeks, 'week')}: retire it to free a product slot and its fulfillment load, or release a new version.` : null,
  };
}
