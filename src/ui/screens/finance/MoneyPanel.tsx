// "Where your money goes" (finance.md §7): weekly revenue vs spending by category, net, runway, hints.
// Display only: every figure comes from the `cashFlow` selector.
import { memo, useMemo } from 'react';
import { cashFlow, moneyView } from '../../../sim';
import type { CashCategoryId, CashFlow, GameState } from '../../../sim';
import { Meter } from '../../components/Meter';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct, fmtRunway } from '../../format';

const WHAT: Record<CashCategoryId, string> = {
  research: 'Salaries of researchers and of anyone assigned to research. Paid every week, long before a tech pays off.',
  buildStaff: 'Salaries of engineers, designers and managers building products (the rest of the salary bill).',
  gtmStaff: 'Salaries of sales, marketing, support and operations staff.',
  cogs: 'Cost of goods sold plus platform fees paid on products you sell.',
  contracts: 'Fulfilment contracts: the weekly retainer on contracted capacity plus the fee on the sales contractors carry.',
  marketing: 'The marketing budgets you set on live products.',
  office: 'Office rent plus overhead per head (equipment, benefits, admin).',
  compute: 'Rented compute plus upkeep of compute you own.',
  integrations: 'Acquired research teams you are still integrating (they also feed research).',
  interest: 'Interest on loans (principal x annual rate / 52).',
  principal: 'Loan repayments. Not an expense, but cash that leaves every week.',
  listing: 'Running a public company: audits, filings and investor relations.',
};

function roleRows(cf: CashFlow): [string, string][] {
  return Object.entries(cf.salaryByRole)
    .filter(([, v]) => v > 0)
    .map(([r, v]) => [`${r[0]!.toUpperCase()}${r.slice(1)} salaries`, fmtMoneyExact(v)]);
}

function MoneyPanelView({ cf, committedNet, committedRunway }: { cf: CashFlow; committedNet: number; committedRunway: number | null }) {
  const changed = Math.abs(committedNet - cf.net) >= 1;
  const scale = Math.max(cf.revenue, cf.outflow, 1);
  const losing = cf.net < 0;
  const rows = cf.outflows.filter((c) => c.perWeek > 0).sort((a, b) => b.perWeek - a.perWeek);
  const runway = cf.runwayWeeks === null ? 'Profitable' : `${fmtRunway(cf.runwayWeeks)} of cash`;
  return (
    <section className="panel money-panel" aria-label="Where your money goes" data-tour="money">
      <h3 className="panel-title">Where your money goes</h3>
      <p className="money-lead">Every week, revenue comes in and these costs go out. Salaries are paid weekly; products only pay back after they ship.</p>
      {changed && (
        <p className="hint" data-testid="money-committed">
          With today's staff, rent and marketing budgets (decisions since the last week): net {fmtMoney(committedNet)}/wk, runway{' '}
          {committedRunway === null ? 'Profitable' : fmtRunway(committedRunway)}. The header shows this figure.
        </p>
      )}
      <div className="money-kpis">
        <div className="kpi">
          <span className="kpi-label">Net per week</span>
          <Tooltip
            content={
              <Breakdown
                rows={[['Revenue', fmtMoneyExact(cf.revenue)], ['All spending', `-${fmtMoneyExact(cf.outflow)}`]]}
                total={['Net cash change per week', fmtMoneyExact(cf.net)]}
              />
            }
          >
            <span className={`kpi-value num ${losing ? 'is-bad' : 'is-good'}`}>{`${cf.net > 0 ? '+' : ''}${fmtMoney(cf.net)}`}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">At this pace</span>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Cash now', fmtMoneyExact(cf.cash)],
                  ['Net per week (last week)', fmtMoneyExact(cf.net)],
                  ...(cf.smoothedNet === null
                    ? []
                    : ([[`Net with revenue averaged over ${String(cf.smoothedWeeks)} wk`, fmtMoneyExact(cf.smoothedNet)]] as [string, string][])),
                  ...(cf.smoothedRunwayWeeks === null
                    ? []
                    : ([['Runway at that smoothed pace', fmtRunway(cf.smoothedRunwayWeeks)]] as [string, string][])),
                ]}
                total={['Runway = cash / weekly loss', cf.runwayWeeks === null ? 'not losing money' : fmtRunway(cf.runwayWeeks)]}
              />
            }
          >
            <span className={`kpi-value num ${cf.runwayWeeks === null ? 'is-good' : cf.hints.some((h) => h.kind === 'runway') ? 'is-bad' : ''}`}>{runway}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Spent on research</span>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Research staff salaries', fmtMoneyExact(cf.outflows.find((c) => c.id === 'research')?.perWeek ?? 0)],
                  ['Acquired research teams', fmtMoneyExact(cf.outflows.find((c) => c.id === 'integrations')?.perWeek ?? 0)],
                  ['Share of all spending', fmtPct(cf.researchShare, 1)],
                  ['Times revenue', cf.researchVsRevenue === null ? 'no revenue yet' : `${cf.researchVsRevenue.toFixed(2)}x`],
                ]}
                total={['Research per week', fmtMoneyExact(cf.researchSpend)]}
              />
            }
          >
            <span className="kpi-value num">{fmtPct(cf.researchShare, 0)}</span>
          </Tooltip>
        </div>
      </div>

      <div className="money-bars" role="table" aria-label="Weekly cash flow by category">
        <div className="money-row money-head" role="row">
          <span role="columnheader">Category</span>
          <span role="columnheader" aria-hidden="true" />
          <span role="columnheader">$ / week</span>
          <span role="columnheader">% of spending</span>
        </div>
        <div className="money-row money-income" role="row">
          <span role="cell">Revenue</span>
          <Meter frac={cf.revenue / scale} tone="me" label="Revenue" />
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ...cf.revenueDetail.products.filter((p) => p.revenue + p.feeRevenue > 0).map((p) => [p.name, fmtMoneyExact(p.revenue + p.feeRevenue)] as [string, string]),
                  ['Platform fees included', fmtMoneyExact(cf.revenueDetail.feeRevenue)],
                ]}
                total={['Revenue last week', fmtMoneyExact(cf.revenue)]}
              />
            }
          >
            <span className="num" role="cell">{fmtMoney(cf.revenue)}</span>
          </Tooltip>
          <span className="money-pct" role="cell">income</span>
        </div>
        {rows.map((c) => (
          <div className="money-row" role="row" key={c.id} data-cat={c.id}>
            <span role="cell">{c.label}</span>
            <Meter frac={c.perWeek / scale} tone={c.id === 'research' ? 'warn' : 'rival'} label={c.label} />
            <Tooltip
              content={
                <>
                  <span className="money-tt">{WHAT[c.id]}</span>
                  <Breakdown
                    rows={c.id === 'research' ? roleRows(cf).filter(([l]) => l.startsWith('Researcher')) : [['Per week', fmtMoneyExact(c.perWeek)]]}
                    total={['Share of all spending', fmtPct(c.share, 1)]}
                  />
                </>
              }
            >
              <span className="num" role="cell">{fmtMoney(c.perWeek)}</span>
            </Tooltip>
            <Tooltip content={<Breakdown rows={[[c.label, fmtMoneyExact(c.perWeek)], ['All spending', fmtMoneyExact(cf.outflow)]]} total={['Share of spending', fmtPct(c.share, 1)]} />}>
              <span className="num money-pct" role="cell">{fmtPct(c.share, 0)}</span>
            </Tooltip>
          </div>
        ))}
        <div className="money-row money-total" role="row">
          <span role="cell">All spending</span>
          <Meter frac={cf.outflow / scale} tone={losing ? 'bad' : 'rival'} label="All spending" />
          <Tooltip content={<Breakdown rows={rows.map((c) => [c.label, fmtMoneyExact(c.perWeek)] as [string, string])} total={['Total', fmtMoneyExact(cf.outflow)]} />}>
            <span className="num" role="cell">{fmtMoney(cf.outflow)}</span>
          </Tooltip>
          <Tooltip content="Every category above adds up to this: 100% of what leaves your account each week.">
            <span className="num money-pct" role="cell">100%</span>
          </Tooltip>
        </div>
      </div>

      {cf.hints.length > 0 && (
        <ul className="money-hints" aria-label="Money hints">
          {cf.hints.map((h) => (
            <li key={h.kind} className={`alert alert-${h.level}`}>{h.text}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

const Memo = memo(MoneyPanelView);

export function MoneyPanel({ g }: { g: GameState }) {
  const cf = useMemo(() => cashFlow(g), [g]);
  const committed = useMemo(() => moneyView(g).committed, [g]);
  return <Memo cf={cf} committedNet={committed.net} committedRunway={committed.runway} />;
}
