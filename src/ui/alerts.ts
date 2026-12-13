// Dashboard alerts = the sim's own `alerts` selector plus UI-level early warnings built from selector values.
import { ALERTS, BALANCE } from '../data/balance';
import { alerts, capacityUtilization, researchQueuedButUnstaffed, runwayTone, runwayWeeks, underpaidStaff } from '../sim';
import type { Alert, GameState } from '../sim';
import { fmtPct } from './format';

/** Channel utilization (load / capacity) above this means demand is being turned away. Single UI constant. */
export const CAPACITY_ALERT_UTIL = 1;
/** Above this the alert is red rather than amber. */
export const CAPACITY_SEVERE_UTIL = 1.5;

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Wording shared by the Dashboard alert and the People screen note. */
export function underpaidText(n: number): string {
  return `${String(n)} people are paid under ${String(Math.round(ALERTS.people.underpaidRatio * 100))}% of the market rate, which pulls their morale down and raises quit risk. Use "Set salary to market" on the People screen.`;
}

export function dashboardAlerts(g: GameState): Alert[] {
  const out = alerts(g);
  const ids = new Set(out.map((a) => a.id));
  const rw = runwayWeeks(g);
  if (!ids.has('runway') && !ids.has('bankrupt') && rw !== null && runwayTone(g) !== 'ok') {
    out.push({
      id: 'runway-caution',
      level: 'warn',
      text: `Losing money: ${rw.toFixed(0)} weeks of cash left (caution below ${String(BALANCE.economy.runwayCautionWeeks)}). Cut costs or raise money.`,
    });
  }
  const cu = capacityUtilization(g);
  for (const ch of Object.values(cu.channels)) {
    if (ch.load <= 0) continue;
    const over = ch.cap <= 0 ? Infinity : ch.utilization;
    if (over > CAPACITY_ALERT_UTIL) {
      out.push({
        id: `capacity-${ch.channel}`,
        level: over > CAPACITY_SEVERE_UTIL ? 'bad' : 'warn',
        text:
          ch.cap <= 0
            ? `${cap(ch.channel)} capacity is zero: all demand through it is turned away. Hire for it.`
            : `${cap(ch.channel)} is at ${fmtPct(ch.utilization)} of capacity: you are turning away demand. Hire for it.`,
      });
    }
  }
  if (cu.stockoutEma > cu.stockoutTolerance) {
    out.push({ id: 'stockout', level: 'warn', text: `Unfilled demand (${fmtPct(cu.stockoutEma, 1)}) is draining your reputation.` });
  }
  const underpaid = underpaidStaff(g);
  if (underpaid.length >= ALERTS.people.underpaidCount) {
    out.push({ id: 'underpaid', level: 'warn', text: underpaidText(underpaid.length) });
  }
  if (researchQueuedButUnstaffed(g)) {
    out.push({
      id: 'research-unstaffed',
      level: 'warn',
      text: 'Research is queued but nobody is assigned to research, so it barely moves. Assign a researcher on the People screen.',
    });
  }
  return out;
}
