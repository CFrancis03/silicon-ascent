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

/** "1 week", "2 weeks"; pass `many` for irregular plurals ("person" / "people"). */
export function pluralize(n: number, one: string, many = `${one}s`): string {
  return `${String(n)} ${n === 1 ? one : many}`;
}

/** The noun alone, for text that prints the number itself ("1 week" is `${n} ${noun(n, 'week')}`). */
export function noun(n: number, one: string, many = `${one}s`): string {
  return n === 1 ? one : many;
}

/** Sentence case for a heading that arrived in Title Case: "Points Above The Cap Are Lost" -> "Points above the cap are lost". */
export function sentenceCase(s: string): string {
  return s.length === 0 ? s : s.charAt(0) + s.slice(1).toLowerCase();
}

const MASS_ROLES = new Set(['sales', 'marketing', 'support', 'ops']);

/** "1 engineer", "3 engineers", "4 sales" (company-function roles are mass nouns). */
export function roleCount(n: number, role: string): string {
  return MASS_ROLES.has(role) ? `${String(n)} ${role}` : pluralize(n, role);
}
