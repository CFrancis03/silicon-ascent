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
    ['Product costs', neg(L.cogs)],
    ['Marketing budgets', neg(L.marketing)],
    ['Salaries', neg(L.salaries)],
    ['Rent, compute, overhead', neg(L.rent + L.compute + L.other)],
  ];
  if (L.contracts > 0) rows.push(['Contract retainers', neg(L.contracts)]);
  const debt = L.interest + L.principal;
  if (debt > 0) rows.push(['Loan payments', neg(debt)]);
  if (L.integrations + L.listing > 0) rows.push(['Acquired teams, listing', neg(L.integrations + L.listing)]);
  return { rows, net: mv.committed.net, runway: mv.committed.runway, decisionDelta: mv.decisionDelta, booked: mv.booked.net };
}

/** Net per week as the Finance "Where your money goes" panel counts it, with today's salaries, rent and budgets. */
export function NetBreakdown({ g }: { g: GameState }) {
  const r = rowsOf(g);
  const rows = [...r.rows];
  if (Math.abs(r.decisionDelta) >= 1) rows.push(['Decisions since last week', `${r.decisionDelta < 0 ? '-' : '+'}${fmtMoneyExact(Math.abs(r.decisionDelta))}`]);
  return <Breakdown rows={rows} total={['Net per week', fmtMoneyExact(r.net)]} />;
}

/** The next era's cost step as tooltip rows ("Era 3 costs", "Runway after it"); empty when it changes nothing. */
function eraCostRows(g: GameState): [string, string][] {
  const o = eraCostOutlook(g);
  if (!o || !o.rises) return [];
  return [
    [`${o.nextName ?? 'Next era'} costs`, `x${o.ratio.toFixed(2)} (+${fmtMoneyExact(o.extraPerWeek)}/wk)`],
    ['Runway then', o.runwayAfter === null ? 'not losing money' : fmtRunway(o.runwayAfter)],
  ];
}

export function RunwayBreakdown({ g }: { g: GameState }) {
  const r = rowsOf(g);
  return (
    <Breakdown
      rows={[
        ['Cash', fmtMoneyExact(Math.max(0, g.company.cash))],
        ['Net per week', fmtMoneyExact(r.net)],
        ...(Math.abs(r.decisionDelta) >= 1 ? ([['Booked last week', fmtMoneyExact(r.booked)]] as [string, string][]) : []),
        ...eraCostRows(g),
      ]}
      total={['Runway', r.runway === null ? 'net is not negative' : `${fmtRunway(r.runway)} (${r.runway.toFixed(1)} weeks)`]}
    />
  );
}
