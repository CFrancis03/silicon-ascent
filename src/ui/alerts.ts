// Dashboard alerts = the sim's own `alerts` selector plus UI-level early warnings built from selector values.
import { ALERTS, BALANCE } from '../data/balance';
import { alerts, capacityFixText, capacityUtilization, channelShortfalls, displayRunway, displayRunwayTone, officeInfo, researchAlerts, researchQueuedButUnstaffed, stalledBuildText, stalledBuilds, underpaidStaff } from '../sim';
import type { Alert, GameState } from '../sim';
import { fmtMoney, fmtPct, fmtRunway } from './format';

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
  // One runway for every screen (M24 F2): the sim's `runway` alert uses last week's pace without loan payments, so it
  // is replaced by the committed runway (the Finance money panel's pace, with today's salaries and budgets).
  const out = alerts(g).filter((a) => a.id !== 'runway');
  const ids = new Set(out.map((a) => a.id));
  const rw = displayRunway(g);
  if (!ids.has('bankrupt') && rw !== null) {
    if (rw < BALANCE.economy.alertRunwayWeeks) {
      out.push({ id: 'runway', level: 'warn', text: `Runway is under ${String(BALANCE.economy.alertRunwayWeeks)} weeks (${rw.toFixed(1)}).` });
    } else if (displayRunwayTone(g) !== 'ok') {
      out.push({
        id: 'runway-caution',
        level: 'warn',
        text: `Losing money: ${fmtRunway(rw)} of cash left (caution below ${String(BALANCE.economy.runwayCautionWeeks)} weeks). Cut costs or raise money.`,
      });
    }
  }
  const cu = capacityUtilization(g);
  const office = officeInfo(g);
  // M26 M13: a full office blocks every hire and poach; say so even when no channel is short.
  if (office.headcount >= office.cap && office.moveWeeksLeft === 0) {
    out.push({
      id: 'office-full',
      level: 'warn',
      text: `Office full (${String(office.headcount)}/${String(office.cap)}): hires and poaches will fail. ${
        office.up ? `Move to the ${office.up.name} (room for ${String(office.up.cap)}, ${fmtMoney(office.up.moveCost)} to move) on the People screen, or let someone go.` : 'This is the largest office: let someone go to make room.'
      }`,
    });
  }
  // Only the channel's own role adds capacity (M26 M13), and the $ turned away is shown (M2).
  for (const s of channelShortfalls(g, CAPACITY_ALERT_UTIL)) {
    const lost = s.lostDemand > 0 ? ` About ${fmtMoney(s.lostDemand)}/wk of demand goes unfilled.` : '';
    out.push({
      id: `capacity-${s.channel}`,
      level: s.utilization > CAPACITY_SEVERE_UTIL ? 'bad' : 'warn',
      text:
        s.utilization === Infinity
          ? `${cap(s.channel)} capacity is zero: all demand through it is turned away.${lost} ${capacityFixText(s)}`
          : `${cap(s.channel)} is at ${fmtPct(s.utilization)} of capacity: you are turning away demand.${lost} ${capacityFixText(s)}`,
    });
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
  out.push(...researchAlerts(g));
  const stalled = stalledBuilds(g);
  if (stalled.length > 0) out.push({ id: 'build-stalled', level: 'warn', text: stalledBuildText(stalled) });
  return out;
}
