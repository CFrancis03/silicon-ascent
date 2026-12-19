// Text helpers for advice items: the hold chip and the tooltip rows that trace every figure.
import type { Advice } from '../../sim';
import { fmtNum } from '../format';

const HOLD: Record<string, string> = {
  hire: 'hiring',
  poachFromRival: 'poaching',
  moveOffice: 'office moves',
  setMarketing: 'marketing changes',
};

/** "Hold: hiring" text for an item, or null when it holds nothing. */
export function holdText(a: Advice): string | null {
  const names = [...new Set(a.hold.map((h) => HOLD[h] ?? h))];
  return names.length === 0 ? null : `Hold: ${names.join(', ')}`;
}

const label = (k: string): string => {
  const s = k.replace(/([A-Z])/g, ' $1').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Every figure the item's sentences use, so the number can be traced. */
export function adviceBreakdown(a: Advice): [string, string][] {
  const rows = Object.entries(a.numbers).map(([k, v]): [string, string] => [label(k), fmtNum(v, Math.abs(v) < 10 && !Number.isInteger(v) ? 2 : 0)]);
  if (a.runwayAfter !== null) rows.push(['Runway after the fix', `${fmtNum(a.runwayAfter, 1)} wk`]);
  return rows;
}

