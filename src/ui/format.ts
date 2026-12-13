// Number / money / date formatters. Pure; no game logic.
import { ALERTS } from '../data/balance';
export { formatDate, formatMonthYear } from '../sim';

export { fmtMoney, fmtNum, fmtPct } from '../sim/figures';

/** Exact money with thousands separators, for tooltips. */
const EXACT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export function fmtMoneyExact(n: number): string {
  return `${n < 0 ? '-' : ''}$${EXACT.format(Math.round(Math.abs(n)))}`;
}

/** Weeks as "N wk" or "Y.y yr" when long. */
export function fmtWeeks(weeks: number): string {
  if (!Number.isFinite(weeks)) return '-';
  if (weeks >= 104) return `${(weeks / 52).toFixed(1)} yr`;
  return `${Math.round(weeks)} wk`;
}

/** Runway text, capped so a tiny weekly loss doesn't read as centuries. Display only. */
export function fmtRunway(weeks: number): string {
  const cap = ALERTS.money.runwayCapWeeks;
  return weeks > cap ? `${String(Math.round(cap / 52))}+ yr` : fmtWeeks(weeks);
}

/** People one staff unit stands for, as a whole number (unitSize is fractional after a rescale). */
export function fmtUnitSize(unitSize: number): string {
  return String(Math.max(1, Math.round(unitSize)));
}
