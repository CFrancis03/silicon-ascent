// TEMPORARY shim: small derivations the economy spec assigns to sim selectors (runway, alerts).
// Replace with imports from src/sim/selectors.ts once sim-engineer lands them.
import { BALANCE } from '../data/balance';
import type { GameState } from '../sim';

/** Net weekly cash change (negative = burning). */
export function netWeekly(g: GameState): number {
  const c = g.company;
  return c.revenueLastWeek - c.cogsLastWeek - c.marketingLastWeek - c.burn.total;
}

/** Weeks of runway, or null when profitable. */
export function runwayWeeks(g: GameState): number | null {
  const net = netWeekly(g);
  if (net >= 0) return null;
  return Math.max(0, g.company.cash) / Math.max(1, -net);
}

export interface Alert {
  id: string;
  level: 'warn' | 'bad';
  text: string;
}

export const RUNWAY_WARN_WEEKS = 12;

export function alerts(g: GameState): Alert[] {
  const out: Alert[] = [];
  if (g.company.negativeCashWeeks > 0) {
    const left = Math.max(0, BALANCE.economy.bankruptWeeks - g.company.negativeCashWeeks);
    out.push({ id: 'bankrupt', level: 'bad', text: `Out of cash: bankruptcy in ${String(left)} week(s) unless cash turns positive.` });
  } else {
    const rw = runwayWeeks(g);
    if (rw !== null && rw < RUNWAY_WARN_WEEKS) {
      out.push({ id: 'runway', level: 'warn', text: `Runway is under ${String(RUNWAY_WARN_WEEKS)} weeks (${rw.toFixed(1)}).` });
    }
  }
  if (g.company.morale.avg < 40) out.push({ id: 'morale', level: 'warn', text: 'Average morale is low; expect quits.' });
  if (g.events.pending) out.push({ id: 'event', level: 'warn', text: 'An event needs your decision.' });
  return out;
}
