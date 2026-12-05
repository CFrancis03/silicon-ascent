// Number / money / date formatters. Pure; no game logic.
export { formatDate, formatMonthYear } from '../sim';

const SUFFIXES = [
  { v: 1e12, s: 'T' },
  { v: 1e9, s: 'B' },
  { v: 1e6, s: 'M' },
  { v: 1e3, s: 'k' },
] as const;

/** Compact number: 1.2k, 3.4M. */
export function fmtNum(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '-';
  const abs = Math.abs(n);
  for (const { v, s } of SUFFIXES) {
    if (abs >= v) return `${(n / v).toFixed(digits).replace(/\.0+$/, '')}${s}`;
  }
  return abs >= 100 ? n.toFixed(0) : n.toFixed(digits).replace(/\.0+$/, '');
}

/** Compact money: $12.3k, -$4.5M. */
export function fmtMoney(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '-';
  return `${n < 0 ? '-' : ''}$${fmtNum(Math.abs(n), digits)}`;
}

/** Exact money with thousands separators, for tooltips. */
const EXACT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export function fmtMoneyExact(n: number): string {
  return `${n < 0 ? '-' : ''}$${EXACT.format(Math.round(Math.abs(n)))}`;
}

export function fmtPct(frac: number, digits = 0): string {
  return `${(frac * 100).toFixed(digits)}%`;
}

/** Weeks as "N wk" or "Y.y yr" when long. */
export function fmtWeeks(weeks: number): string {
  if (!Number.isFinite(weeks)) return '-';
  if (weeks >= 104) return `${(weeks / 52).toFixed(1)} yr`;
  return `${Math.round(weeks)} wk`;
}
