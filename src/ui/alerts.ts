// Dashboard alerts = the sim's own `alerts` selector plus UI-level early warnings built from selector values.
import { ALERTS, BALANCE } from '../data/balance';
import { alerts, capacityImbalance, computeThrottleAdvice, eraCostOutlook, capacityUtilization, channelShortfalls, displayRunway, displayRunwayTone, officeInfo, researchAlerts, researchQueuedButUnstaffed, serviceAlertText, serviceInfo, stalledBuildText, stalledBuilds, underpaidStaff, unfilledSummary, unfilledText } from '../sim';
import type { Alert, GameState, StaffRow } from '../sim';
import { fmtMoney, fmtPct, fmtRunway, pluralize } from './format';
import { categoryEndAlert, declineAlert, holdAlerts } from './portfolioAlerts';

/** Channel utilization (load / capacity) above this means demand is being turned away. Single UI constant. */
export const CAPACITY_ALERT_UTIL = 1;
/** Above this the alert is red rather than amber. */
export const CAPACITY_SEVERE_UTIL = 1.5;

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Staff under the underpay line who can be raised now. People whose pay changed within the salary cooldown are left out:
 * the player has already addressed them (the sim would refuse another change), so the alert stops nagging until the
 * cooldown is over and market pay has really moved on again.
 */
export function underpaidActionable(g: GameState, rows?: readonly StaffRow[]): number {
  const cooldown = BALANCE.economy.salaryChangeCooldown;
  const recent = new Set(g.company.staff.filter((e) => e.lastSalaryChangeTick !== null && g.tick - e.lastSalaryChangeTick < cooldown).map((e) => e.id));
  const low = rows ? rows.filter((r) => r.payRatio !== null && r.payRatio < ALERTS.people.underpaidRatio) : underpaidStaff(g);
  return low.filter((r) => !recent.has(r.id)).length;
}

/** Wording shared by the Dashboard alert and the People screen note. It also says why the alert comes back. */
export function underpaidText(n: number): string {
  return `${pluralize(n, 'person', 'people')} paid under ${String(Math.round(ALERTS.people.underpaidRatio * 100))}% of market. Raise to market on People.`;
}

/** `hidden`: alert ids an advice item covers while it shows (M31), so nothing appears twice. */
export function dashboardAlerts(g: GameState, hidden?: ReadonlySet<string>): Alert[] {
  const all = allAlerts(g);
  return hidden && hidden.size > 0 ? all.filter((a) => !hidden.has(a.id)) : all;
}

function allAlerts(g: GameState): Alert[] {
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
        text: `Losing money: ${fmtRunway(rw)} of cash left. Cut costs or raise money (Finance).`,
      });
    }
  }
  // E2: the runway above is today's pace. A next-era cost step that would cut it short is flagged ahead of time.
  const era = eraCostOutlook(g);
  if (era?.alert && !ids.has('bankrupt')) {
    const when = era.weeksToEarliest > 0 ? `in ${pluralize(era.weeksToEarliest, 'week')} at the earliest` : 'any week now';
    out.push({
      id: 'era-costs',
      level: 'warn',
      text: `${era.nextName} can arrive ${when}: costs rise, cash then lasts ${era.runwayAfter === null ? 'a long time' : fmtRunway(era.runwayAfter)}. Build cash or trim costs.`,
    });
  }
  const cu = capacityUtilization(g);
  const office = officeInfo(g);
  // M26 M13: a full office blocks every hire and poach; say so even when no channel is short.
  if (office.headcount >= office.cap && office.moveWeeksLeft === 0) {
    out.push({
      id: 'office-full',
      level: 'warn',
      text: `Office full (${String(office.headcount)}/${String(office.cap)}): hires fail. ${office.up ? `Move to the ${office.up.name} (${fmtMoney(office.up.moveCost)}) on People.` : 'Let someone go.'}`,
    });
  }
  // Only the channel's own role adds in-house capacity (M26 M13), the $ turned away is shown (M2), and a fulfilment
  // contract with its cost is offered (M27, midlate-game.md §3); at a full office, the office move or a layoff.
  for (const s of channelShortfalls(g, CAPACITY_ALERT_UTIL)) {
    // M39 C: what is turned away, in sales a week or users (a user stock's dollar demand read like lost revenue).
    const away = s.lostDemand > 0 ? unfilledText(unfilledSummary(g, s.channel), fmtMoney) : '';
    const lost = away !== '' ? ` Turning away ${away}.` : '';
    const q = s.contract;
    const contractable = q.open && q.unmetLoad > 0 && q.current < q.limit && !(q.current >= q.settles && q.contracted < q.settles);
    const structural = s.utilization > ALERTS.capacity.structuralX;
    const base = s.officeFull
      ? 'Office full: move up or let someone go (People).'
      : `Hire ${s.role} staff (People)${contractable ? ` or contract ${fmtMoney(q.settles)}/wk (Finance).` : '.'}`;
    const fix = structural ? 'Beyond hiring: raise price (Products) or move office (People).' : base;
    out.push({
      id: `capacity-${s.channel}`,
      level: s.utilization > CAPACITY_SEVERE_UTIL ? 'bad' : 'warn',
      text:
        s.utilization === Infinity
          ? `${cap(s.channel)} capacity is zero.${lost} ${fix}`
          : s.utilization > ALERTS.capacity.displayCapX
            ? `${cap(s.channel)} is over ${String(ALERTS.capacity.displayCapX)}x capacity.${lost} ${fix}`
            : `${cap(s.channel)} is at ${fmtPct(s.utilization)} of capacity.${lost} ${fix}`,
    });
  }
  // M39 C: support is a cost row (what the team covers, what outsourcing costs, what hires save), not a shortfall.
  const svc = serviceInfo(g);
  const svcText = svc ? serviceAlertText(svc, fmtMoney) : null;
  if (svcText !== null) out.push({ id: 'capacity-support', level: 'warn', text: svcText });
  // L8: idle desks in one role while another channel turns demand away.
  const imbalance = capacityImbalance(g);
  if (imbalance) out.push({ id: 'capacity-imbalance', level: 'warn', text: imbalance.text });
  // D2: a compute throttle is a loss of sales that the Market tab alone used to name.
  const computeAdvice = computeThrottleAdvice(g, undefined, undefined, fmtMoney);
  if (computeAdvice) out.push({ id: 'compute-throttle', level: computeAdvice.lostSales > 0 ? 'bad' : 'warn', text: computeAdvice.text });
  if (cu.stockoutEma > cu.stockoutTolerance) {
    out.push({ id: 'stockout', level: 'warn', text: `Unfilled demand (${fmtPct(cu.stockoutEma, 1)}) is draining your reputation.` });
  }
  const underpaid = underpaidActionable(g);
  if (underpaid >= ALERTS.people.underpaidCount) {
    out.push({ id: 'underpaid', level: 'warn', text: underpaidText(underpaid) });
  }
  if (researchQueuedButUnstaffed(g)) {
    out.push({
      id: 'research-unstaffed',
      level: 'warn',
      text: 'Research is queued but nobody is researching. Assign researchers on People.',
    });
  }
  out.push(...researchAlerts(g));
  // L9, L10, E7: the product line ageing, a category ending with the coming era, and a victory hold under way.
  for (const a of [declineAlert(g), categoryEndAlert(g)]) if (a) out.push(a);
  out.push(...holdAlerts(g));
  const stalled = stalledBuilds(g);
  if (stalled.length > 0) out.push({ id: 'build-stalled', level: 'warn', text: stalledBuildText(stalled) });
  return out;
}
