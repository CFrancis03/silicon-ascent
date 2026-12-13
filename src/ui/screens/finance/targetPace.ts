import { fmtMoney, fmtWeeks } from '../../format';

/** "Needs revenue x2.5 in 78 weeks (about +1.2% a week)" for an investor target. */
export function targetPace(t: { target: number; current: number; weeksLeft: number; ratio: number }): string {
  if (t.ratio >= 1) return 'Revenue is at or above the promise; keep it there until the due date.';
  if (t.current <= 0) return `Needs ${fmtMoney(t.target)}/yr of revenue from nothing in ${fmtWeeks(t.weeksLeft)}.`;
  const x = t.target / t.current;
  const pace = t.weeksLeft > 0 ? ` (about +${((x ** (1 / t.weeksLeft) - 1) * 100).toFixed(1)}% a week)` : '';
  return `Needs revenue x${x.toFixed(1)} in ${fmtWeeks(t.weeksLeft)}${pace}.`;
}


/** Quarter-to-date scaled to a full quarter; null in the first weeks, when a pace says little. */
export function quarterPace(soFar: number, weeks: number, weeksPerQuarter: number): number | null {
  return weeks >= 2 ? (soFar / weeks) * weeksPerQuarter : null;
}
