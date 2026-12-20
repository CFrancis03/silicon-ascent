// Finance screen: equity, valuation, board, funding, loans, IPO/stock, M&A. Reads selectors; dispatches actions only.
import { useMemo, useState } from 'react';
import { Collapsible } from '../components/Collapsible';
import { TrendChart } from '../components/TrendChart';
import { More } from '../view';
import { useView, useViewUi } from '../viewState';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { weeklyBanReason } from '../weekly';
import { boardWarning, eraScale, saleView, latestYearEnd, financeSummary, fundingOptions, ipoEligibility, ipoExpectationText, loanQuote, applyAction, makeContext, moneyView, raiseQuote, startupPriceTerm, streetExpectationText } from '../../sim';
import type { FinanceSummary, GameState } from '../../sim';
import { ConfirmButton } from '../components/Confirm';
import { MoodChipFor } from '../components/MoodChip';
import { Meter } from '../components/Meter';
import { equityTimeline } from '../equityTimeline';
import { ValuationTip } from '../components/ValuationTip';
import { Breakdown, Hint, Tooltip } from '../components/Tooltip';
import { NetBreakdown, RunwayBreakdown } from '../components/MoneyTooltips';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct, fmtRunway, fmtWeeks, formatDate, formatMonthYear } from '../format';
import { useGameStore } from '../store';
import { useAdvisorStage } from '../advisor/stage';
import { useFeelUi } from '../feel/feelStore';
import { cap } from './products/labels';
import { quarterPace, targetPace } from './finance/targetPace';
import { MoneyPanel } from './finance/MoneyPanel';
import { RivalDeals } from './finance/RivalDeals';
import { StandingAnswer } from './finance/StandingAnswer';
import { ComputePanel, ContractResearchPanel, ContractsPanel, DebtPanel } from './finance/OperationsPanels';
import { InvestorRelationsControl } from './finance/InvestorRelationsControl';
import { minYearsText } from '../hooks/hooksText';

const ROUND_LABEL: Record<string, string> = {
  angel: 'Angel', seed: 'Seed', seriesA: 'Series A', seriesB: 'Series B', seriesC: 'Series C', seriesD: 'Series D',
};
const rl = (id: string | null): string => (id ? (ROUND_LABEL[id] ?? id) : 'Promise');

function useFinanceCtx(g: GameState) {
  return useMemo(() => ({ data: makeContext(g).data, balance: BALANCE, diff: DIFFICULTY[g.difficulty] }), [g.difficulty]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Kpi({ label, value, tip, tone, cls }: { label: string; value: string; tip: React.ReactNode; tone?: string; cls?: string }) {
  return (
    <div className={`kpi ${cls ?? ''}`}>
      <span className="kpi-label">{label}</span>
      <Tooltip content={tip}>
        <span className={`kpi-value num ${tone ?? ''}`}>{value}</span>
      </Tooltip>
    </div>
  );
}

/** Board warning (finance.md §3 7g′) next to the cap table; the same text is a Dashboard alert. */
function BoardWarningNote({ g }: { g: GameState }) {
  const w = boardWarning(g);
  if (!w) return null;
  return (
    <p className={`alert alert-${w.alert.level}`} role={w.alert.level === 'bad' ? 'alert' : 'note'} aria-label="Board warning">
      {w.alert.text}
    </p>
  );
}

function EquityTable({ g }: { g: GameState }) {
  const start = BALANCE.finance.startingFounderEquity;
  const rows = equityTimeline(g).filter((r) => r.kind !== 'start');
  if (rows.length === 0) {
    return <p className="muted">{`Bootstrapped: you own ${fmtPct(start, 0)} and no investors hold a stake.`}</p>;
  }
  return (
    <table className="fin-table" aria-label="Equity history">
      <thead>
        <tr><th>Event</th><th>Week</th><th>Your stake lost or gained</th><th>Your equity (before to after)</th></tr>
      </thead>
      <tbody>
        <tr>
          <td>Founding stake</td>
          <td className="num" data-plain="">-</td>
          <td className="num" data-plain="">-</td>
          <td className="num" data-plain="">{fmtPct(start, 1)}</td>
        </tr>
        {rows.map((r) => (
          <tr key={r.key} data-kind={r.kind}>
            <td>{r.label}{r.note && <span className="hint"> {r.note}</span>}</td>
            <td className="num" data-plain="">{r.tick ?? '-'}</td>
            <td className="num">
              <Tooltip content={<Breakdown rows={[['Before', fmtPct(r.before, 2)], ['After', fmtPct(r.after, 2)]]} total={['Change in points', `${r.after - r.before >= 0 ? '+' : ''}${fmtPct(r.after - r.before, 2)}`]} />}>
                <span>{r.after - r.before >= 0 ? '+' : ''}{fmtPct(r.after - r.before, 1)}</span>
              </Tooltip>
            </td>
            <td className="num">
              <Tooltip content={<Breakdown rows={[['Before', fmtPct(r.before, 2)], ['After', fmtPct(r.after, 2)]]} total={['Ratio', `x${(r.before > 0 ? r.after / r.before : 1).toFixed(3)}`]} />}>
                <span>{fmtPct(r.before, 1)} to {fmtPct(r.after, 1)}</span>
              </Tooltip>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Your equity as a step series (one point per equity event) against the control line. */
export function EquityChart({ g }: { g: GameState }) {
  const rows = equityTimeline(g);
  if (rows.length < 2) return null;
  const control = BALANCE.finance.controlEquity;
  const step = rows.map((r) => r.after);
  return (
    <TrendChart
      label="Your equity over time"
      height={64}
      format={(v) => fmtPct(v, 1)}
      xLabel={(i) => (rows[i]?.tick === null || rows[i]?.tick === undefined ? (rows[i]?.label ?? '') : `${rows[i]?.label ?? ''}, ${formatDate(rows[i]?.tick ?? 0)}`)}
      series={[
        { id: 'equity', label: 'Your equity', values: step, color: 'var(--accent)', width: 3 },
        { id: 'control', label: 'Control line', values: step.map(() => control), color: 'var(--series-4)', width: 1.5 },
      ]}
    />
  );
}

/** Cash and revenue over time, with era starts marked. */
function MoneyTrend({ g }: { g: GameState }) {
  const cash = g.history.cash;
  const revenue = g.history.revenue;
  const n = Math.max(cash.length, revenue.length);
  const markers = g.world.eraHistory.map((e) => n - 1 - (g.tick - e.tick)).filter((i) => i > 0 && i < n);
  if (n < 2) return null;
  return (
    <section className="panel" aria-label="Money over time">
      <h3 className="panel-title">Money over time</h3>
      <TrendChart
        label="Cash and weekly revenue"
        height={64}
        format={fmtMoney}
        markers={markers}
        series={[
          { id: 'cash', label: 'Cash', values: cash, color: 'var(--accent)', width: 3 },
          { id: 'revenue', label: 'Revenue / wk', values: revenue, color: 'var(--series-4)' },
        ]}
      />
    </section>
  );
}

/** Simple view: one line for debt with the way to the loan panel. */
function DebtLine({ g }: { g: GameState }) {
  const debt = g.finance.loans.reduce((a, l) => a + l.principal, 0);
  const setOpen = useViewUi((st) => st.setOpen);
  return (
    <section className="panel" aria-label="Debt">
      <p className="fin-debt">
        Debt <strong className="num">{fmtMoney(debt)}</strong>{' '}
        <button type="button" onClick={() => setOpen('finance', true)}>Take loan</button>
      </p>
    </section>
  );
}

function EquityPanel({ g, s }: { g: GameState; s: FinanceSummary }) {
  const start = BALANCE.finance.startingFounderEquity;
  const rows = equityTimeline(g).filter((r) => r.kind !== 'start');
  return (
    <section className="panel" aria-label="Equity and valuation">
      <h3 className="panel-title">Equity and valuation</h3>
      <div className="detail-grid">
        <Kpi
          label="Your equity"
          value={fmtPct(s.founderEquity, 1)}
          tone={s.board.firingPossible ? 'is-warn' : ''}
          tip={<Breakdown rows={[['Starting stake', fmtPct(start, 1)], ...rows.map((x) => [`After ${x.label}`, fmtPct(x.after, 1)] as [string, string])]} total={['Now', fmtPct(s.founderEquity, 4)]} />}
        />
        <Kpi
          label={s.stock ? 'Market cap' : 'Valuation'}
          value={fmtMoney(s.valuation)}
          tip={
            <ValuationTip f={g.finance} />
          }
        />
        <Kpi
          cls="detail-only"
          label="Your stake's value"
          value={fmtMoney(s.valuation * s.founderEquity)}
          tip={<Breakdown rows={[['Valuation', fmtMoneyExact(s.valuation)], ['Your equity', fmtPct(s.founderEquity, 2)]]} total={['Stake value', fmtMoneyExact(s.valuation * s.founderEquity)]} />}
        />
        <Kpi
          cls="detail-only"
          label="Annual revenue"
          value={fmtMoney(s.annualRevenue)}
          tip={<Breakdown rows={[['Weekly revenue EMA', fmtMoneyExact(g.finance.revenueEma)], ['Weeks per year', String(BALANCE.time.weeksPerYear)]]} total={['Annual', fmtMoneyExact(s.annualRevenue)]} />}
        />
      </div>
      <div className="detail-only"><MoodChipFor g={g} full /></div>
      <BoardWarningNote g={g} />
      <h4 className="panel-sub">Your equity over time (last round raised: {s.stage})</h4>
      <EquityChart g={g} />
      <Collapsible title="Show table" defaultOpen={false} headingLevel={4}>
        <EquityTable g={g} />
      </Collapsible>
    </section>
  );
}

const DRIVER_UNIT = { week: 'per wk', once: 'once', quarter: 'per qtr' } as const;

function BoardPanel({ s }: { s: FinanceSummary }) {
  const simple = useView() === 'simple';
  const b = s.board;
  const frac = b.pressure / b.max;
  const tone = b.fired ? 'bad' : frac >= b.ultimatumAt / b.max ? 'bad' : frac > 0.5 ? 'warn' : undefined;
  return (
    <section className="panel" aria-label="Board and investors" data-tour="board">
      <h3 className="panel-title">Board pressure</h3>
      {!b.hasBoard ? (
        <p className="muted">No board yet: you answer to nobody until the first outside money arrives.</p>
      ) : (
        <>
          <div className="meter-row">
            <span>Pressure</span>
            <Meter frac={frac} tone={tone} label="Board pressure" />
            <Tooltip content={<Breakdown rows={[['Pressure', b.pressure.toFixed(1)], ['Maximum', String(b.max)], ['Ultimatum at', String(b.ultimatumAt)], ['Increase multiplier (techs x difficulty)', `x${b.mult.toFixed(2)}`]]} />}>
              <span className="num">{b.pressure.toFixed(0)} / {b.max}</span>
            </Tooltip>
          </div>
          <ul className="fin-list detail-only" aria-label="Pressure drivers">
            {b.drivers.map((d) => (
              <li key={d.label}>
                <span>{d.label}</span>
                <Tooltip content={<Breakdown rows={[['Base points x multiplier', `${d.points >= 0 ? '+' : ''}${d.points.toFixed(2)}`]]} />}>
                  <span className={`num ${d.points > 0 ? 'is-bad-text' : ''}`}>{d.points > 0 ? '+' : ''}{d.points.toFixed(1)}{' '}<span className="muted">{DRIVER_UNIT[d.unit]}</span></span>
                </Tooltip>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className={`hint detail-only ${b.fired ? 'is-bad' : b.firingPossible ? 'is-warn' : ''}`}>
        Firing rule: if pressure reaches {b.max} while your equity is below {fmtPct(b.controlEquity)}, the board fires you and the run ends.
        {' '}Your equity is {fmtPct(s.founderEquity, 1)}: {b.fired ? 'you are being fired this week.' : b.firingPossible ? 'you are exposed.' : 'you keep control, so the board can only pressure you.'}
      </p>
      <h4 className="panel-sub detail-only">Investor targets</h4>
      {s.targets.length === 0 ? (
        <p className="muted">No revenue promises outstanding.</p>
      ) : (
        <ul className="fin-list" aria-label="Investor targets">
          {(simple ? s.targets.slice(0, 1) : s.targets).map((t) => (
            <li key={`${String(t.roundId)}-${String(t.dueTick)}`}>
              <span>
                {rl(t.roundId)}: {fmtMoney(t.target)}/yr in {fmtWeeks(t.weeksLeft)}{' '}
                <span className={`tag ${t.ratio >= 1 ? '' : 'is-bad'}`}>{t.ratio >= 1 ? 'on track' : 'behind'}</span>
                <span className="hint" data-testid="target-pace"> {targetPace(t)}</span>
              </span>
              <Tooltip content={<Breakdown rows={[['Annual revenue now', fmtMoneyExact(t.current)], ['Target', fmtMoneyExact(t.target)], ['Due', `${formatDate(t.dueTick)} (week ${String(t.dueTick)})`], ['Pressure if missed now', `+${t.pressureIfMissed.toFixed(1)}`]]} total={['Progress', fmtPct(t.ratio, 0)]} />}>
                <span className="num">{fmtPct(t.ratio, 0)}</span>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FundingPanel({ g }: { g: GameState }) {
  const ctx = useFinanceCtx(g);
  const dispatch = useGameStore((st) => st.dispatch);
  const opts = fundingOptions(g, ctx);
  const sheet = opts.termSheet;
  const shown = opts.rounds.slice(0, 3);
  // M31: Go from an advisor item prefills the raise (slider or round) without applying it.
  const staged = useAdvisorStage((st) => st.staged);
  const stagedRound = staged?.fix.find((f) => f.type === 'requestTermSheet')?.roundId ?? null;
  const stagedAmount = staged?.fix.find((f) => f.type === 'acceptTermSheet')?.amount ?? null;
  const stagedSeq = useAdvisorStage((st) => st.seq);
  const fracFor = (): number => {
    if (stagedAmount === null || !sheet) return 1;
    const lo = Math.ceil(sheet.sheet.minRaise);
    const hi = Math.max(lo, Math.floor(sheet.sheet.maxRaise));
    return hi <= lo ? 1 : Math.min(1, Math.max(0, (stagedAmount - lo) / (hi - lo)));
  };
  const [frac, setFrac] = useState(fracFor);
  const [seenSeq, setSeenSeq] = useState(stagedSeq);
  if (seenSeq !== stagedSeq) {
    setSeenSeq(stagedSeq);
    setFrac(fracFor());
  }
  return (
    <section className="panel" aria-label="Funding" data-tour="funding">
      <h3 className="panel-title">Funding</h3>
      {sheet && (
        <TermSheetView g={g} sheet={sheet} frac={frac} setFrac={setFrac} />
      )}
      {!sheet && opts.rounds.length === 0 && <p className="muted">No further private rounds: you are public.</p>}
      {!sheet &&
        shown.map((o) => (
          <div className={`fin-option${stagedRound === o.roundId ? ' is-staged' : ''}`} data-staged={stagedRound === o.roundId || undefined} key={o.roundId}>
            <div className="kv">
              <strong>{rl(o.roundId)}</strong>
              <Tooltip content={<Breakdown rows={[['Smallest raise a sheet can offer', fmtMoneyExact(o.offerMinRaise)], ['Largest raise a sheet can offer', fmtMoneyExact(o.offerMaxRaise)], ['At the expected pre-money', `${fmtMoneyExact(o.minRaise)} to ${fmtMoneyExact(o.maxRaise)}`], ['Expected pre-money', fmtMoneyExact(o.preMoney)]]} total={['Pitch cost (paid up front)', fmtMoneyExact(o.pitchCost)]} />}><span className="num">{fmtMoney(o.offerMinRaise)} to {fmtMoney(o.offerMaxRaise)}</span></Tooltip>
            </div>
            <p className="hint">
              <Tooltip content={<Breakdown rows={[['Expected pre-money', fmtMoneyExact(o.preMoney)], ['Raising the max', fmtMoneyExact(o.maxRaise)]]} total={['Dilution at max', fmtPct(o.dilutionAtMax, 1)]} />}>
                <span>dilution up to {fmtPct(o.dilutionAtMax, 1)} (equity to {fmtPct(o.equityAfterMax, 1)})</span>
              </Tooltip>
              {', '}
              <Tooltip content={<Breakdown rows={[['Revenue target at max raise', fmtMoneyExact(o.targetAtMax)], ['Deadline', fmtWeeks(o.targetWeeks)]]} />}>
                <span>target up to {fmtMoney(o.targetAtMax)}/yr within {fmtWeeks(o.targetWeeks)}</span>
              </Tooltip>
              {o.down && <span className="tag is-bad"> down round</span>}
            </p>
            {o.reason && <p className="hint is-warn">Unavailable: {o.reason}</p>}
            <Hint reason={weeklyBanReason(g, 'rounds') ?? o.reason} disabled={!o.available}>
              <button
                type="button"
                disabled={!o.available}
                title={`Pitching costs ${fmtMoneyExact(o.pitchCost)} up front, whether or not you accept. You then review the terms before anything is signed.`}
                onClick={() => dispatch({ type: 'requestTermSheet', roundId: o.roundId })}
              >
                Request {rl(o.roundId)} term sheet
              </button>
            </Hint>
            <p className="hint">Pitch fee {fmtMoney(o.pitchCost)}, paid up front whether or not you accept.</p>
          </div>
        ))}
    </section>
  );
}

function TermSheetView({ g, sheet, frac, setFrac }: { g: GameState; sheet: NonNullable<ReturnType<typeof fundingOptions>['termSheet']>; frac: number; setFrac: (n: number) => void }) {
  const ctx = useFinanceCtx(g);
  const dispatch = useGameStore((st) => st.dispatch);
  const t = sheet.sheet;
  const lo = Math.ceil(t.minRaise);
  const hi = Math.max(lo, Math.floor(t.maxRaise));
  const amount = frac >= 1 ? hi : Math.min(hi, Math.max(lo, Math.floor(t.minRaise + (t.maxRaise - t.minRaise) * frac)));
  const live = raiseQuote(g, amount, ctx) ?? sheet.atMin;
  const pitchFee = BALANCE.finance.pitchCost * eraScale(g.world.era, BALANCE);
  return (
    <div className="confirm-box" aria-label="Term sheet">
      <strong>{rl(t.roundId)} term sheet {t.down && <span className="tag is-bad">down round</span>}</strong>
      <div className="hint">Offer open until {formatDate(t.expiresTick)} ({Math.max(0, t.expiresTick - g.tick)} wk left). Pre-money {fmtMoney(t.preMoney)}.</div>
      <p className="hint" data-testid="term-premoney">
        Pre-money is what investors say your company is worth before their cash, not your {fmtMoney(g.finance.valuation)} valuation: they priced you at{' '}
        {fmtPct(t.preMoney / Math.max(1, g.finance.valuation), 0)} of it (market mood, a little negotiation noise, your funding bonuses and the difficulty). The {fmtMoney(pitchFee)} pitch fee was paid when you asked.
      </p>
      <label>
        Amount to raise: <Tooltip content={<Breakdown rows={[['Smallest raise', fmtMoneyExact(t.minRaise)], ['Largest raise', fmtMoneyExact(t.maxRaise)], ['Slider position', fmtPct(frac, 0)]]} total={['Amount', fmtMoneyExact(amount)]} />}><strong className="num">{fmtMoneyExact(amount)}</strong></Tooltip>
        <input type="range" min={0} max={1} step={0.01} value={frac} onChange={(e) => setFrac(Number(e.target.value))} aria-label="Raise amount" />
      </label>
      <ul className="fin-list" aria-label="Term sheet consequences">
        <li><span>Investors take</span><Tooltip content={<Breakdown rows={[['Amount', fmtMoneyExact(amount)], ['Pre-money', fmtMoneyExact(t.preMoney)]]} total={['Amount / (pre + amount)', fmtPct(live.dilution, 2)]} />}><span className="num">{fmtPct(live.dilution, 1)}</span></Tooltip></li>
        <li><span>Your equity after</span><Tooltip content={<Breakdown rows={[['Equity now', fmtPct(g.finance.founderEquity, 2)], ['Your stake lost', fmtPct(live.founderDilution, 2)]]} total={['After', fmtPct(live.equityAfter, 2)]} />}><span className="num">{fmtPct(live.equityAfter, 1)}</span></Tooltip></li>
        <li><span>Cash in</span><Tooltip content={<Breakdown rows={[['Amount raised', fmtMoneyExact(amount)], [`Placement fee (${fmtPct(amount > 0 ? 1 - live.cashIn / amount : 0, 1)})`, `-${fmtMoneyExact(amount - live.cashIn)}`]]} total={['Cash received', fmtMoneyExact(live.cashIn)]} />}><span className="num">{fmtMoney(live.cashIn)} <span className="muted">after a {fmtMoney(amount - live.cashIn)} placement fee</span></span></Tooltip></li>
        <li><span>Promised revenue target</span><Tooltip content={<Breakdown rows={[['Annual revenue now', fmtMoneyExact(g.finance.revenueEma * BALANCE.time.weeksPerYear)], ['Target', fmtMoneyExact(live.targetAnnualRevenue)], ['Due', `${formatDate(live.targetDueTick)} (week ${String(live.targetDueTick)})`]]} />}><span className="num">{fmtMoney(live.targetAnnualRevenue)}/yr by {formatMonthYear(live.targetDueTick)}</span></Tooltip></li>
      </ul>
      <p className="hint is-warn">
        Missing the target adds board pressure. {live.equityAfter < BALANCE.finance.controlEquity ? `Warning: this takes you below ${fmtPct(BALANCE.finance.controlEquity)} equity, so a furious board could fire you.` : 'You keep control.'}
      </p>
      {live.error && <p className="hint is-bad">{live.error}</p>}
      <div className="action-row">
        <ConfirmButton label="Accept" disabled={live.error !== null} cost={<>Raise {fmtMoneyExact(amount)}, give up {fmtPct(live.dilution, 1)} of the company, leaving you {fmtPct(live.equityAfter, 1)}, and promise {fmtMoney(live.targetAnnualRevenue)}/yr by {formatMonthYear(live.targetDueTick)}.</>} onConfirm={() => dispatch({ type: 'acceptTermSheet', amount })} />
        <button type="button" onClick={() => dispatch({ type: 'declineTermSheet' })}>Decline (pitch fee is lost)</button>
      </div>
    </div>
  );
}


function LoansPanel({ g, s }: { g: GameState; s: FinanceSummary }) {
  const ctx = useFinanceCtx(g);
  const dispatch = useGameStore((st) => st.dispatch);
  const terms = BALANCE.finance.loans.terms;
  // M31: a staged loan or repayment from the advisor prefills the form / marks the loan (never applied).
  const staged = useAdvisorStage((st) => st.staged);
  const stagedSeq = useAdvisorStage((st) => st.seq);
  const stagedLoan = staged?.fix.find((f) => f.type === 'takeLoan') ?? null;
  const stagedRepay = staged?.fix.find((f) => f.type === 'repayLoan')?.loanId ?? null;
  const [term, setTerm] = useState<number>(stagedLoan?.termWeeks ?? terms[0] ?? 52);
  const fracFor = (): number => {
    if (!stagedLoan) return 0.5;
    const avail = loanQuote(g, 1, stagedLoan.termWeeks, ctx).available;
    return avail > 0 ? Math.min(1, stagedLoan.amount / avail) : 0;
  };
  const [frac, setFrac] = useState(fracFor);
  const [seenSeq, setSeenSeq] = useState(stagedSeq);
  if (seenSeq !== stagedSeq) {
    setSeenSeq(stagedSeq);
    if (stagedLoan) {
      setTerm(stagedLoan.termWeeks);
      setFrac(fracFor());
    }
  }
  const probe = loanQuote(g, 1, term, ctx);
  const amount = Math.round(probe.available * frac);
  const q = loanQuote(g, amount, term, ctx);
  const L = BALANCE.finance.loans;
  return (
    <section className="panel" aria-label="Loans">
      <h3 className="panel-title">Loans</h3>
      <div className="detail-grid">
        <Kpi label="Debt" value={fmtMoney(s.debt)} tip={<Breakdown rows={s.loans.map((l) => [l.id, fmtMoneyExact(l.principal)] as [string, string])} total={['Total debt', fmtMoneyExact(s.debt)]} />} />
        <Kpi label="Credit limit" value={fmtMoney(s.creditLimit)} tip={<Breakdown rows={[['Limit', fmtMoneyExact(s.creditLimit)], ['Debt', fmtMoneyExact(s.debt)]]} total={['Available', fmtMoneyExact(probe.available)]} />} />
        <Kpi label="Interest last week" value={fmtMoney(s.interestLastWeek)} tip={<Breakdown rows={[['Interest paid', fmtMoneyExact(s.interestLastWeek)]]} />} />
      </div>
      <p className="hint">
        Covenants (public companies): keep cash of at least {L.covenantCashWeeks} weeks of burn and debt under {L.covenantDebtToRevenue}x annual revenue, or the quarter close adds board pressure
        {s.covenantBreaches > 0 ? ` (${String(s.covenantBreaches)} breach${s.covenantBreaches > 1 ? 'es' : ''} so far)` : ''}.
      </p>
      <div className="seg-btns" role="group" aria-label="Loan term">
        {terms.map((t) => (
          <button key={t} type="button" aria-pressed={term === t} onClick={() => setTerm(t)}>{fmtWeeks(t)}</button>
        ))}
      </div>
      <label>
        Borrow <Tooltip content={<Breakdown rows={[['Available credit', fmtMoneyExact(probe.available)], ['Slider position', fmtPct(frac, 0)]]} total={['Amount', fmtMoneyExact(amount)]} />}><strong className="num">{fmtMoneyExact(amount)}</strong></Tooltip> of {fmtMoney(probe.available)} available
        <input type="range" min={0} max={1} step={0.05} value={frac} onChange={(e) => setFrac(Number(e.target.value))} aria-label="Loan amount" />
      </label>
      <ul className="fin-list" aria-label="Loan quote">
        <li><span>Rate</span><Tooltip content={<Breakdown rows={[['Base rate', fmtPct(L.baseRate, 1)], ['Risk spread (runway, debt load)', 'added'], ['Public discount', fmtPct(L.publicDiscount, 1)], ['Floor', fmtPct(L.minRate, 1)]]} total={['Your rate', fmtPct(q.rateAnnual, 2)]} />}><span className="num">{fmtPct(q.rateAnnual, 1)}/yr</span></Tooltip></li>
        <li><span>Weekly payment</span><Tooltip content={<Breakdown rows={[['Principal / week', fmtMoneyExact(q.weeklyPrincipal)], ['Interest / week (first)', fmtMoneyExact(q.weeklyInterest)]]} total={['Total interest over term', fmtMoneyExact(q.totalInterest)]} />}><span className="num">{fmtMoney(q.weeklyPrincipal + q.weeklyInterest)}</span></Tooltip></li>
        <li><span>Total interest if held</span><Tooltip content={<Breakdown rows={[['Interest, first week', fmtMoneyExact(q.weeklyInterest)], ['Principal / week', fmtMoneyExact(q.weeklyPrincipal)]]} total={['Interest over the full term', fmtMoneyExact(q.totalInterest)]} />}><span className="num">{fmtMoney(q.totalInterest)}</span></Tooltip></li>
      </ul>
      {weeklyBanReason(g, 'loans') !== null && <p className="hint is-warn">Unavailable: {weeklyBanReason(g, 'loans')}.</p>}
      {q.error && amount > 0 && <p className="hint is-bad">{q.error}</p>}
      <ConfirmButton label="Take loan" disabled={amount <= 0 || q.error !== null} reason={weeklyBanReason(g, 'loans') ?? q.error} cost={<>Borrow {fmtMoneyExact(amount)} at {fmtPct(q.rateAnnual, 1)}/yr over {fmtWeeks(term)}. Total interest {fmtMoneyExact(q.totalInterest)}. Debt counts against your valuation and covenants.</>} onConfirm={() => dispatch({ type: 'takeLoan', amount, termWeeks: term })} />
      {s.loans.length > 0 && (
        <ul className="fin-list" aria-label="Open loans">
          {s.loans.map((l) => {
            const penalty = l.principal * L.prepayPenalty;
            return (
              <li key={l.id} className={stagedRepay === l.id ? 'is-staged' : undefined} data-staged={stagedRepay === l.id || undefined}>
                <span>
                  {l.id}: {fmtMoney(l.principal)} of {fmtMoney(l.original)} at {fmtPct(l.rateAnnual, 1)}, {fmtWeeks(Math.max(0, l.takenTick + l.termWeeks - g.tick))} left
                  {l.calledDueTick !== null && <span className="tag is-bad"> called, due week {l.calledDueTick}</span>}
                </span>
                <ConfirmButton label="Repay all" disabled={g.company.cash < l.principal + penalty} cost={<>Pay {fmtMoneyExact(l.principal)} plus a {fmtPct(L.prepayPenalty, 1)} prepayment penalty ({fmtMoneyExact(penalty)}).</>} onConfirm={() => dispatch({ type: 'repayLoan', loanId: l.id, amount: l.principal })} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function IpoPanel({ g, s }: { g: GameState; s: FinanceSummary }) {
  const ctx = useFinanceCtx(g);
  const dispatch = useGameStore((st) => st.dispatch);
  const e = ipoEligibility(g, ctx);
  const [float, setFloat] = useState(e.floatMin);
  const [bb, setBb] = useState(0.5);
  if (s.stock) {
    const st = s.stock;
    const buy = Math.round(st.buybackRoom * bb);
    return (
      <section className="panel" aria-label="Stock">
        <h3 className="panel-title">Public stock</h3>
        <div className="detail-grid">
          <Kpi
            label="Share price"
            value={`$${st.sharePrice.toFixed(2)}`}
            tip={
              <Breakdown
                rows={[
                  ['Market cap', fmtMoneyExact(st.marketCap)],
                  ['Shares', fmtNum(st.shares, 2)],
                  ['Stock splits', st.splits > 0 ? `${String(st.splits)} (${String(st.splitRatio)}-for-1 each; price and shares are split-adjusted)` : `none yet (${String(st.splitRatio)}-for-1 at $${fmtNum(BALANCE.finance.ipo.split.at, 0)} a share)`],
                ]}
                total={['Price', `$${st.sharePrice.toFixed(4)}`]}
              />
            }
          />
          <Kpi label="Market cap" value={fmtMoney(st.marketCap)} tip={<ValuationTip f={g.finance} />} />
        </div>
        {st.lastQuarter && (
          <>
            <h4 className="panel-sub">Last quarter</h4>
            <ul className="fin-list" aria-label="Last quarter">
              <li>
                <span>Closed {formatMonthYear(st.lastQuarter.endTick)}</span>
                <Tooltip
                  content={
                    <Breakdown
                      rows={[
                        ['Revenue', fmtMoneyExact(st.lastQuarter.revenue)],
                        ['Net income', fmtMoneyExact(st.lastQuarter.netIncome)],
                        ['Surprise (revenue and net income vs what was expected)', st.lastQuarter.surprise === null ? 'not public yet' : `${st.lastQuarter.surprise >= 0 ? '+' : ''}${(st.lastQuarter.surprise * 100).toFixed(1)}%`],
                      ]}
                    />
                  }
                >
                  <span className="num">
                    {fmtMoney(st.lastQuarter.revenue)} revenue, {fmtMoney(st.lastQuarter.netIncome)} net
                    {st.lastQuarter.surprise !== null && (
                      <span className={st.lastQuarter.surprise < 0 ? 'is-bad-text' : ''}> ({st.lastQuarter.surprise >= 0 ? 'beat' : 'missed'} by {Math.abs(st.lastQuarter.surprise * 100).toFixed(1)}%)</span>
                    )}
                  </span>
                </Tooltip>
              </li>
            </ul>
          </>
        )}
        <h4 className="panel-sub">This quarter vs expectations</h4>
        <ul className="fin-list" aria-label="Earnings vs expectations">
          {(
            [
              ['Revenue', st.quarterRevenue, st.expectedRevenue],
              ['Net income', st.quarterNetIncome, st.expectedNetIncome],
            ] as const
          ).map(([label, soFar, expected]) => {
            const pace = quarterPace(soFar, st.quarterWeeks, st.weeksPerQuarter);
            return (
              <li key={label}>
                <span>{label}</span>
                <Tooltip
                  content={
                    <Breakdown
                      rows={[
                        ['So far', fmtMoneyExact(soFar)],
                        ['Weeks booked', `${String(st.quarterWeeks)} of ${String(st.weeksPerQuarter)}`],
                        ['On pace for the full quarter', pace === null ? 'too early' : fmtMoneyExact(pace)],
                        ['Expected for the quarter', fmtMoneyExact(expected)],
                      ]}
                      total={['Pace vs expected', pace === null || expected <= 0 ? '-' : fmtPct(pace / expected, 0)]}
                    />
                  }
                >
                  <span className="num">
                    {fmtMoney(soFar)} so far, {pace === null ? 'pace not clear yet' : `on pace for ${fmtMoney(pace)}`} of {fmtMoney(expected)} expected
                  </span>
                </Tooltip>
              </li>
            );
          })}
        </ul>
        <p className="hint">{streetExpectationText(g)}</p>
        <p className="hint">Beating expectations lifts sentiment; missing them drops the price twice as hard. Losses also add board pressure.</p>
        <StandingAnswer game={g} />
        <label>
          Buy back <Tooltip content={<Breakdown rows={[['Room this quarter', fmtMoneyExact(st.buybackRoom)], ['Slider position', fmtPct(bb, 0)]]} total={['Amount', fmtMoneyExact(buy)]} />}><strong className="num">{fmtMoneyExact(buy)}</strong></Tooltip> (room this quarter {fmtMoney(st.buybackRoom)})
          <input type="range" min={0} max={1} step={0.05} value={bb} onChange={(ev) => setBb(Number(ev.target.value))} aria-label="Buyback amount" />
        </label>
        <ConfirmButton label="Buy back stock" disabled={buy <= 0} cost={<>Spend {fmtMoneyExact(buy)} cash to retire shares. {buybackEffect(g, buy)}</>} onConfirm={() => dispatch({ type: 'buyback', amount: buy })} />
        <InvestorRelationsControl g={g} />
      </section>
    );
  }
  const q = float <= e.floatMin ? e.atMin : float >= e.floatMax ? e.atMax : null;
  const frac = (float - e.floatMin) / Math.max(1e-9, e.floatMax - e.floatMin);
  const raise = q?.raise ?? e.atMin.raise + (e.atMax.raise - e.atMin.raise) * frac;
  return (
    <section className="panel" aria-label="IPO">
      <h3 className="panel-title">Go public (IPO)</h3>
      <p className={`hint ${e.eligible ? '' : 'is-warn'}`}>{e.eligible ? 'You meet every requirement.' : 'Not eligible yet:'}</p>
      <ul className="fin-list" aria-label="IPO eligibility">
        {e.reasons.map((r) => (
          <li key={r}><span>{r}</span><span className="tag is-bad">unmet</span></li>
        ))}
        {e.reasons.length === 0 && <li><span>Era, revenue, reputation and market conditions</span><span className="tag">met</span></li>}
      </ul>
      <p className="hint">
        Requirements: era {e.minEra}+, annual revenue {fmtMoney(e.minRevenue)}, investor reputation {e.minRep}, market valuation factor {e.minMacroValuation}.
      </p>
      <label>
        Float sold: <strong className="num" data-plain="">{fmtPct(float, 0)}</strong>
        <input type="range" min={e.floatMin} max={e.floatMax} step={0.01} value={float} onChange={(ev) => setFloat(Number(ev.target.value))} aria-label="Float" />
      </label>
      <p className="hint">
        <Tooltip content={<Breakdown rows={[['Pre-money (valuation x discount)', fmtMoneyExact(e.atMin.preMoney)], ['Gross raise', fmtMoneyExact(raise)], ['Underwriter fee', fmtPct(BALANCE.finance.ipo.fee, 0)]]} total={['Cash in', fmtMoneyExact(raise * (1 - BALANCE.finance.ipo.fee))]} />}>
          <span>Raises about {fmtMoney(raise * (1 - BALANCE.finance.ipo.fee))} after fees; equity to {fmtPct(g.finance.founderEquity * (1 - float), 1)}</span>
        </Tooltip>
      </p>
      <ConfirmButton label="IPO" disabled={!e.eligible} reason={weeklyBanReason(g, 'ipo') ?? e.reasons[0]} cost={<>List the company selling {fmtPct(float, 0)}: about {fmtMoney(raise * (1 - BALANCE.finance.ipo.fee))} in, your equity drops to {fmtPct(g.finance.founderEquity * (1 - float), 1)}, and you pay {fmtMoneyExact(BALANCE.finance.ipo.publicCost)} per quarter of listing costs. {ipoExpectationText(e.atMin)}</>} onConfirm={() => dispatch({ type: 'ipo', floatFrac: float })} />
    </section>
  );
}

/** M39 A: what a sale at `price` would score now: the exit points line, the projected score and the bests rule. */
function SaleScoreNote({ g, price }: { g: GameState; price: number }) {
  const v = saleView(g, price);
  return (
    <span data-testid="sale-score-note">
      {v.exitLine !== null && <>{v.exitLine} </>}
      Projected score: {Math.round(v.preview.total).toLocaleString('en-US')} ({v.preview.legacyPoints} LP).
      {v.tooShortForBests && <> Under {minYearsText()}: not counted for bests.</>}
    </span>
  );
}

function MnaPanel({ g, s }: { g: GameState; s: FinanceSummary }) {
  const ctx = useFinanceCtx(g);
  const dispatch = useGameStore((st) => st.dispatch);
  const name = (id: string | null): string => (id ? (g.rivals.find((r) => r.id === id)?.name ?? id) : 'a private-equity fund');
  return (
    <section className="panel" aria-label="Mergers and acquisitions">
      <h3 className="panel-title">Mergers and acquisitions</h3>
      <h4 className="panel-sub">Rivals for sale</h4>
      <RivalDeals g={g} ctx={ctx} />
      <h4 className="panel-sub">Startups</h4>
      {s.startupDeals.length === 0 && <p className="muted">No startups are on offer right now.</p>}
      <ul className="fin-list" aria-label="Startup deals">
        {s.startupDeals.map((d) => (
          <li key={d.id}>
            <span>
              <strong>{d.name}</strong> <span className="hint">{cap(d.discipline)}: {d.nodeIds.length} techs, {fmtNum(d.rpRate, 1)} RP/wk, team {fmtMoney(d.weeklyCost)}/wk, offer ends week {d.expiresTick}</span>
              {d.blocked && <span className="hint is-warn"> Unavailable: {d.blocked}</span>}
            </span>
            <Tooltip
              content={
                <Breakdown
                  rows={[
                    ['Techs included', String(d.nodeIds.length)],
                    ['Team cost per week', fmtMoneyExact(d.weeklyCost)],
                    ['Team RP per week', fmtNum(d.rpRate, 2)],
                    ['Price from techs and team', fmtMoneyExact(d.rulePrice ?? d.price)],
                    ['Price', startupPriceTerm(d, BALANCE).text],
                  ]}
                  total={['Purchase price', fmtMoneyExact(d.price)]}
                />
              }
            >
              <span className="num">{fmtMoney(d.price)}</span>
            </Tooltip>
            <span className="hint" data-testid={`startup-term-${d.id}`}>{startupPriceTerm(d, BALANCE).bySize ? 'priced by your size' : 'priced by its techs'}</span>
            <ConfirmButton label="Buy" disabled={d.blocked !== null} cost={<>Pay {fmtMoneyExact(d.price)} cash for {d.nodeIds.length} techs and a team costing {fmtMoneyExact(d.weeklyCost)}/wk. {startupPriceTerm(d, BALANCE).text}</>} onConfirm={() => dispatch({ type: 'buyStartup', dealId: d.id })} />
          </li>
        ))}
      </ul>
      {s.integrations.length > 0 && (
        <>
          <h4 className="panel-sub">Integrated teams</h4>
          <ul className="fin-list" aria-label="Integrations">
            {s.integrations.map((i) => (
              <li key={i.id}>
                <span>{name(i.source)}: costs {fmtMoney(i.weeklyCost)}/wk</span>
                <ConfirmButton label="End integration" danger cost={<>Let the team go (severance applies); you stop paying {fmtMoneyExact(i.weeklyCost)}/wk and lose their research.</>} onConfirm={() => dispatch({ type: 'endIntegration', integrationId: i.id })} />
              </li>
            ))}
          </ul>
        </>
      )}
      <h4 className="panel-sub">Sell the company</h4>
      {s.buyoutOffer ? (
        <div className="confirm-box" aria-label="Buyout offer">
          <span>{name(s.buyoutOffer.rivalId)} offers <Tooltip content={<Breakdown rows={[['Offer', fmtMoneyExact(s.buyoutOffer.price)], ['Your valuation', fmtMoneyExact(s.valuation)]]} />}><strong className="num">{fmtMoney(s.buyoutOffer.price)}</strong></Tooltip> (open until week {s.buyoutOffer.expiresTick}).</span>
          <ConfirmButton label="Accept buyout" danger cost={<>This ends the run as a sale for {fmtMoneyExact(s.buyoutOffer.price)}: a scored exit that counts as a loss. There is no undo. <SaleScoreNote g={g} price={s.buyoutOffer.price} /></>} onConfirm={() => dispatch({ type: 'acceptBuyout' })} />
        </div>
      ) : (
        <>
          <p className="hint">
            <Tooltip content={<Breakdown rows={[['Bidder', name(s.buyout.rivalId)], ['Valuation', fmtMoneyExact(s.valuation)]]} total={['Expected price', fmtMoneyExact(s.buyout.price)]} />}>
              <span>Soliciting would bring an offer near {fmtMoney(s.buyout.price)} from {name(s.buyout.rivalId)}.</span>
            </Tooltip>{' '}
            {s.buyout.blocked && <span className="is-warn">Unavailable: {s.buyout.blocked}</span>}
          </p>
          <ConfirmButton label="Solicit buyout" disabled={s.buyout.blocked !== null} cost={<>Put the company up for sale. An offer arrives at once and stays open a few weeks; nothing is sold unless you accept.</>} onConfirm={() => dispatch({ type: 'solicitBuyout' })} />
        </>
      )}
    </section>
  );
}

export function Finance() {
  const g = useGameStore((st) => st.game);
  const simple = useView() === 'simple';
  const ctx = useMemo(() => (g ? { data: makeContext(g).data, balance: BALANCE, diff: DIFFICULTY[g.difficulty] } : null), [g?.difficulty]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g || !ctx) return null;
  const s = financeSummary(g, ctx);
  if (simple) {
    return (
      <div className="finance-screen">
        <LastYearLink g={g} />
        <SimpleMoney g={g} />
        <MoneyTrend g={g} />
        <EquityPanel g={g} s={s} />
        {s.board.hasBoard && <BoardPanel s={s} />}
        <FundingPanel g={g} />
        <DebtLine g={g} />
        <More id="finance">
          <MoneyPanel g={g} />
          {!s.board.hasBoard && <BoardPanel s={s} />}
          <div className="fin-grid">
            <LoansPanel g={g} s={s} />
            <IpoPanel g={g} s={s} />
            <DebtPanel g={g} />
            <ComputePanel g={g} />
            <ContractsPanel g={g} />
            <ContractResearchPanel g={g} />
          </div>
          <MnaPanel g={g} s={s} />
        </More>
      </div>
    );
  }
  return (
    <div className="finance-screen">
      <LastYearLink g={g} />
      <MoneyPanel g={g} />
      <MoneyTrend g={g} />
      <EquityPanel g={g} s={s} />
      <div className="fin-grid">
        <BoardPanel s={s} />
        <FundingPanel g={g} />
        <LoansPanel g={g} s={s} />
        <IpoPanel g={g} s={s} />
        <DebtPanel g={g} />
        <ComputePanel g={g} />
        <ContractsPanel g={g} />
        <ContractResearchPanel g={g} />
      </div>
      <MnaPanel g={g} s={s} />
    </div>
  );
}

/** M37: re-opens the year-end report of the latest closed year (never pauses). */
function LastYearLink({ g }: { g: GameState }) {
  const show = useFeelUi((s) => s.showYearCard);
  const T = latestYearEnd(g);
  if (T === null) return null;
  return (
    <p className="hint fin-last-year">
      <button type="button" className="link" data-testid="finance-last-year" onClick={() => show({ endTick: T, resumeSpeed: null })}>
        Last year
      </button>{' '}
      <span className="muted">report card, {formatMonthYear(T - 1)}</span>
    </p>
  );
}

/** Simple view: net per week and runway, the two numbers that say how long you have. */
function SimpleMoney({ g }: { g: GameState }) {
  const mv = moneyView(g);
  const net = mv.committed.net;
  const rw = mv.committed.runway;
  return (
    <section className="panel money-simple" aria-label="Net and runway">
      <div className="money-kpis">
        <div className="kpi">
          <span className="kpi-label">Net / week</span>
          <Tooltip content={<NetBreakdown g={g} />}>
            <span className={`kpi-value num ${net < 0 ? 'is-bad' : ''}`}>{`${net > 0 ? '+' : ''}${fmtMoney(net)}`}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Runway</span>
          <Tooltip content={<RunwayBreakdown g={g} />}>
            <span className="kpi-value num">{rw === null ? 'Profitable' : fmtRunway(rw)}</span>
          </Tooltip>
        </div>
      </div>
    </section>
  );
}

/** L15: what a buyback does, read from the action itself: founder equity before and after, and the market cap. */
function buybackEffect(g: GameState, amount: number): string {
  const r = applyAction(g, { type: 'buyback', amount }, makeContext(g));
  const before = g.finance;
  if (r.error !== null || amount <= 0) return `Your equity is ${fmtPct(before.founderEquity, 2)} now.`;
  const after = r.state.finance;
  return `Your equity goes from ${fmtPct(before.founderEquity, 2)} to ${fmtPct(after.founderEquity, 2)}; market cap from ${fmtMoney(before.valuation)} to about ${fmtMoney(after.valuation)} (the cash leaves the company, and idle cash is only part of its value).`;
}
