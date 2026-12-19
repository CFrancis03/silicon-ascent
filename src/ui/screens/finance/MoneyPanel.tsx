// "Where your money goes" (finance.md §7): weekly revenue vs spending by category, net, runway, hints.
// Display only: every figure comes from the `cashFlow` selector.
import { memo, useMemo } from 'react';
import { cashFlow, eraCostOutlook, eraCostRamp, eraValue, moneyView } from '../../../sim';
import { BALANCE } from '../../../data/balance';
import type { CashCategoryId, CashFlow, GameState } from '../../../sim';
import { Meter } from '../../components/Meter';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct, fmtRunway, fmtUnitSize } from '../../format';
import { useReplaced } from '../../advisor/useAdvice';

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
  contractResearch: 'Contract research: the weekly budget you pay outside labs for extra RP (Finance > Contract research).',
  interest: 'Interest on loans (principal x annual rate / 52).',
  principal: 'Loan repayments. Not an expense, but cash that leaves every week.',
  listing: 'Running a public company: audits and filings.',
  investorRelations: 'Your investor-relations budget: it lifts the valuation multiple. Paid from cash, outside net income.',
};

function roleRows(cf: CashFlow): [string, string][] {
  return Object.entries(cf.salaryByRole)
    .filter(([, v]) => v > 0)
    .map(([r, v]) => [`${r[0]!.toUpperCase()}${r.slice(1)} salaries`, fmtMoneyExact(v)]);
}

/** E2: how pay, rent and overhead follow the era, with the step the next era adds (all from `eraCostRamp`/`eraCostOutlook`). */
function EraPayNote({ rows, line }: { rows: [string, string][]; line: string }) {
  return (
    <p className="hint" data-testid="era-pay-note">
      <Tooltip content={<Breakdown rows={rows} total={['Pay, rent and overhead scale', rows[2]?.[1] ?? '']} />}>
        <span>{line}</span>
      </Tooltip>
    </p>
  );
}

function MoneyPanelView({ cf, committedNet, committedRunway, eraNote, replaced }: { cf: CashFlow; committedNet: number; committedRunway: number | null; eraNote: { rows: [string, string][]; line: string }; replaced: ReadonlySet<string> }) {
  // M31: a hint the advisor panel already says (runway, research, debt) is not repeated here.
  const hints = cf.hints.filter((h) => !replaced.has(`hint:${h.kind}`));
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
      <EraPayNote rows={eraNote.rows} line={eraNote.line} />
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

      {hints.length > 0 && (
        <ul className="money-hints" aria-label="Money hints">
          {hints.map((h) => (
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
  const eraNote = useMemo(() => eraPayNote(g), [g]);
  const replaced = useReplaced();
  return <Memo cf={cf} committedNet={committed.net} committedRunway={committed.runway} eraNote={eraNote} replaced={replaced} />;
}

/** The era pay index line and its tooltip rows. */
function eraPayNote(g: GameState): { rows: [string, string][]; line: string } {
  const B = BALANCE.economy;
  const era = g.world.era;
  // M30 E2: the company's pay level ramps toward the era's wage index over economy.wageRampWeeks.
  const wage = g.company.wageIndex;
  const wageTarget = eraValue(B.wageIndex, era);
  const unit = g.company.unitSize;
  const ramp = eraCostRamp(g);
  const next = eraCostOutlook(g);
  const rows: [string, string][] = [
    [`Wage index, era ${String(era)}`, wage < wageTarget ? `x${wage.toFixed(2)} (heading to x${wageTarget.toFixed(1)})` : `x${wage.toFixed(1)}`],
    ['People each staff seat stands for', `${fmtUnitSize(unit)} (now ${unit.toFixed(2)}, heading to ${String(eraValue(B.unitSizeByEra, era))})`],
    ['Pay, rent and overhead scale (wage index x seat size)', `x${(wage * unit).toFixed(2)}`],
  ];
  if (ramp.ratio - 1 > 0.02) rows.push(['Still to come this era (pay level and seat size catching up)', `x${ramp.ratio.toFixed(2)} (+${fmtMoneyExact(ramp.extraPerWeek)}/wk)`]);
  if (next?.rises) rows.push([`${next.nextName ?? 'Next era'}, from Jan ${String(next.windowYears?.[0])} at the earliest`, `x${next.ratio.toFixed(2)} in all (+${fmtMoneyExact(next.extraPerWeek)}/wk)`]);
  const tail = next?.rises ? ` ${next.nextName ?? 'The next era'} raises them to x${next.ratio.toFixed(1)} (+${fmtMoney(next.extraPerWeek)}/wk).` : '';
  const now = ramp.ratio - 1 > 0.02 ? ` Still rising this era to x${ramp.ratio.toFixed(1)} of today.` : '';
  return { rows, line: `Salaries, rent and overhead follow the era: wage index x${wage.toFixed(1)}, one staff seat stands for ${fmtUnitSize(unit)} ${fmtUnitSize(unit) === '1' ? 'person' : 'people'}.${now}${tail}`, };
}
