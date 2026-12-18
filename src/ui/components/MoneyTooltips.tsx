// Tooltip bodies for the one net-per-week / runway figure (M24 F2): header, Dashboard and alerts all read `moneyView`.
import { eraCostOutlook, moneyView } from '../../sim';
import type { GameState } from '../../sim';
import { fmtMoneyExact, fmtRunway } from '../format';
import { Breakdown } from './Tooltip';

const neg = (n: number): string => `-${fmtMoneyExact(n)}`;

function rowsOf(g: GameState): { rows: [string, string][]; net: number; runway: number | null; decisionDelta: number; booked: number } {
  const mv = moneyView(g);
  const L = mv.committed.lines;
  const rows: [string, string][] = [
    ['Revenue (last week)', fmtMoneyExact(mv.committed.revenue)],
    ['Product costs (COGS, fees and contract fees)', neg(L.cogs)],
    ['Marketing budgets', neg(L.marketing)],
    ['Salaries', neg(L.salaries)],
    ['Rent, compute and other overhead', neg(L.rent + L.compute + L.other)],
  ];
  if (L.contracts > 0) rows.push(['Fulfilment contract retainers', neg(L.contracts)]);
  const debt = L.interest + L.principal;
  if (debt > 0) rows.push(['Loan interest and repayments', neg(debt)]);
  if (L.integrations + L.listing > 0) rows.push(['Acquired teams and public-company costs', neg(L.integrations + L.listing)]);
  return { rows, net: mv.committed.net, runway: mv.committed.runway, decisionDelta: mv.decisionDelta, booked: mv.booked.net };
}

/** Net per week as the Finance "Where your money goes" panel counts it, with today's salaries, rent and budgets. */
export function NetBreakdown({ g }: { g: GameState }) {
  const r = rowsOf(g);
  const rows = [...r.rows];
  if (Math.abs(r.decisionDelta) >= 1) rows.push(['Of which decisions since last week', `${r.decisionDelta < 0 ? '-' : '+'}${fmtMoneyExact(Math.abs(r.decisionDelta))}`]);
  return <Breakdown rows={rows} total={['Net per week', fmtMoneyExact(r.net)]} />;
}

/** The next era's cost step as tooltip rows ("Era 3 costs", "Runway after it"); empty when it changes nothing. */
export function eraCostRows(g: GameState): [string, string][] {
  const o = eraCostOutlook(g);
  if (!o || !o.rises) return [];
  const when = o.weeksToEarliest > 0 ? `from Jan ${String(o.windowYears?.[0])} at the earliest (${String(o.weeksToEarliest)} wk)` : 'can start any week';
  return [
    [`${o.nextName ?? 'Next era'} pay, rent and overhead, ${when}`, `x${o.ratio.toFixed(2)} (+${fmtMoneyExact(o.extraPerWeek)}/wk)`],
    ['Runway once those costs are in', o.runwayAfter === null ? 'still not losing money' : `${fmtRunway(o.runwayAfter)} (${o.runwayAfter.toFixed(1)} weeks)`],
  ];
}

export function RunwayBreakdown({ g }: { g: GameState }) {
  const r = rowsOf(g);
  return (
    <Breakdown
      rows={[
        ['Cash', fmtMoneyExact(Math.max(0, g.company.cash))],
        ['Net per week (all spending, loans included)', fmtMoneyExact(r.net)],
        ...(Math.abs(r.decisionDelta) >= 1 ? ([['Booked last week, before today\'s decisions', fmtMoneyExact(r.booked)]] as [string, string][]) : []),
        ...eraCostRows(g),
      ]}
      total={['Runway', r.runway === null ? 'net is not negative' : `${fmtRunway(r.runway)} (${r.runway.toFixed(1)} weeks)`]}
    />
  );
}
