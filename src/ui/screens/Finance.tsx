// Finance screen: equity, valuation, board, funding, loans, IPO/stock, M&A. Reads selectors; dispatches actions only.
import { useMemo, useState } from 'react';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { acquisitionOptions, boardWarning, eraScale, financeSummary, fundingOptions, ipoEligibility, ipoExpectationText, loanQuote, makeContext, raiseQuote, streetExpectationText, valuationBreakdown } from '../../sim';
import type { FinanceSummary, GameState } from '../../sim';
import { ConfirmButton } from '../components/Confirm';
import { Meter } from '../components/Meter';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct, fmtWeeks, formatDate, formatMonthYear } from '../format';
import { useGameStore } from '../store';
import { cap, tidy } from './products/labels';
import { quarterPace, targetPace } from './finance/targetPace';
import { MoneyPanel } from './finance/MoneyPanel';
import { ComputePanel, DebtPanel } from './finance/OperationsPanels';

const ROUND_LABEL: Record<string, string> = {
  angel: 'Angel', seed: 'Seed', seriesA: 'Series A', seriesB: 'Series B', seriesC: 'Series C', seriesD: 'Series D',
};
const rl = (id: string | null): string => (id ? (ROUND_LABEL[id] ?? id) : 'Promise');

function useFinanceCtx(g: GameState) {
  return useMemo(() => ({ data: makeContext(g).data, balance: BALANCE, diff: DIFFICULTY[g.difficulty] }), [g.difficulty]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Kpi({ label, value, tip, tone }: { label: string; value: string; tip: React.ReactNode; tone?: string }) {
  return (
    <div className="kpi">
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

function EquityPanel({ g, s }: { g: GameState; s: FinanceSummary }) {
  const start = BALANCE.finance.startingFounderEquity;
  const rows = g.finance.rounds.map((r, i) => {
    const before = g.finance.rounds.slice(0, i).reduce((e, x) => e * (1 - x.dilution), start);
    return { r, before, after: before * (1 - r.dilution) };
  });
  const p = s.valuationParts;
  return (
    <section className="panel" aria-label="Equity and valuation">
      <h3 className="panel-title">Equity and valuation</h3>
      <div className="detail-grid">
        <Kpi
          label="Your equity"
          value={fmtPct(s.founderEquity, 1)}
          tone={s.board.firingPossible ? 'is-warn' : ''}
          tip={<Breakdown rows={[['Starting stake', fmtPct(start, 1)], ...rows.map((x) => [`After ${rl(x.r.roundId)}`, fmtPct(x.after, 1)] as [string, string])]} total={['Now', fmtPct(s.founderEquity, 4)]} />}
        />
        <Kpi
          label={s.stock ? 'Market cap' : 'Valuation'}
          value={fmtMoney(s.valuation)}
          tip={
            <Breakdown
              rows={[
                ['Annual revenue (EMA x 52)', fmtMoneyExact(p.annualRevenue)],
                ['YoY growth', fmtPct(p.growth, 1)],
                ['Growth adjustment', `x${p.growthAdj.toFixed(2)}`],
                ['Reputation adjustment', `x${p.repAdj.toFixed(2)}`],
                ['Margin adjustment', `x${p.marginAdj.toFixed(2)}`],
                ['Market (macro) factor', `x${p.macro.toFixed(2)}`],
                ['Revenue multiple', `x${p.multiple.toFixed(2)}`],
                ['Floor', fmtMoneyExact(p.floor)],
                ...valuationBreakdown(p, s.stock !== null).rows.map((r) => [r.label, fmtMoneyExact(r.amount)] as [string, string]),
              ]}
              total={[s.stock ? 'Market cap' : 'Valuation', fmtMoneyExact(s.valuation)]}
            />
          }
        />
        <Kpi
          label="Your stake's value"
          value={fmtMoney(s.valuation * s.founderEquity)}
          tip={<Breakdown rows={[['Valuation', fmtMoneyExact(s.valuation)], ['Your equity', fmtPct(s.founderEquity, 2)]]} total={['Stake value', fmtMoneyExact(s.valuation * s.founderEquity)]} />}
        />
        <Kpi
          label="Annual revenue"
          value={fmtMoney(s.annualRevenue)}
          tip={<Breakdown rows={[['Weekly revenue EMA', fmtMoneyExact(g.finance.revenueEma)], ['Weeks per year', String(BALANCE.time.weeksPerYear)]]} total={['Annual', fmtMoneyExact(s.annualRevenue)]} />}
        />
      </div>
      <BoardWarningNote g={g} />
      <h4 className="panel-sub">Cap table history (stage: {s.stage})</h4>
      {rows.length === 0 ? (
        <p className="muted">
          {s.founderEquity < 0.999 ? `No private funding rounds. You started with ${fmtPct(start, 0)}; your equity is now ${fmtPct(s.founderEquity, 1)} (the IPO float and some events dilute it).` : `Bootstrapped: you own ${fmtPct(start, 0)} and no investors hold a stake.`}
        </p>
      ) : (
        <table className="fin-table" aria-label="Funding rounds">
          <thead>
            <tr><th>Round</th><th>Week</th><th>Raised</th><th>Post-money</th><th>Dilution</th><th>Your equity</th></tr>
          </thead>
          <tbody>
            {rows.map(({ r, before, after }) => (
              <tr key={`${r.roundId}-${String(r.tick)}`}>
                <td>{rl(r.roundId)} {r.down && <span className="tag is-bad">down</span>}</td>
                <td className="num" data-plain="">{r.tick}</td>
                <td className="num" data-plain="">{fmtMoney(r.raised)}</td>
                <td className="num" data-plain="">{fmtMoney(r.postMoney)}</td>
                <td className="num"><Tooltip content={<Breakdown rows={[['Raised / post-money', fmtPct(r.raised / Math.max(1, r.postMoney), 1)], ['Down-round penalty', r.down ? `x${BALANCE.finance.downRoundDilutionMult}` : 'none']]} total={['Your stake lost', fmtPct(r.dilution, 1)]} />}><span>-{fmtPct(r.dilution, 1)}</span></Tooltip></td>
                <td className="num"><Tooltip content={<Breakdown rows={[['Before the round', fmtPct(before, 2)], ['After the round', fmtPct(after, 2)]]} total={['Change', fmtPct(after - before, 2)]} />}><span>{fmtPct(before, 1)} to {fmtPct(after, 1)}</span></Tooltip></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

const DRIVER_UNIT = { week: 'per wk', once: 'once', quarter: 'per qtr' } as const;

function BoardPanel({ s }: { s: FinanceSummary }) {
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
          <ul className="fin-list" aria-label="Pressure drivers">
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
      <p className={`hint ${b.fired ? 'is-bad' : b.firingPossible ? 'is-warn' : ''}`}>
        Firing rule: if pressure reaches {b.max} while your equity is below {fmtPct(b.controlEquity)}, the board fires you and the run ends.
        {' '}Your equity is {fmtPct(s.founderEquity, 1)}: {b.fired ? 'you are being fired this week.' : b.firingPossible ? 'you are exposed.' : 'you keep control, so the board can only pressure you.'}
      </p>
      <h4 className="panel-sub">Investor targets</h4>
      {s.targets.length === 0 ? (
        <p className="muted">No revenue promises outstanding.</p>
      ) : (
        <ul className="fin-list" aria-label="Investor targets">
          {s.targets.map((t) => (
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
  const [frac, setFrac] = useState(1);
  const shown = opts.rounds.slice(0, 3);
  return (
    <section className="panel" aria-label="Funding" data-tour="funding">
      <h3 className="panel-title">Funding</h3>
      {sheet && (
        <TermSheetView g={g} sheet={sheet} frac={frac} setFrac={setFrac} />
      )}
      {!sheet && opts.rounds.length === 0 && <p className="muted">No further private rounds: you are public.</p>}
      {!sheet &&
        shown.map((o) => (
          <div className="fin-option" key={o.roundId}>
            <div className="kv">
              <strong>{rl(o.roundId)}</strong>
              <Tooltip content={<Breakdown rows={[['Smallest raise', fmtMoneyExact(o.minRaise)], ['Largest raise', fmtMoneyExact(o.maxRaise)], ['Expected pre-money', fmtMoneyExact(o.preMoney)]]} total={['Pitch cost (paid up front)', fmtMoneyExact(o.pitchCost)]} />}><span className="num">{fmtMoney(o.minRaise)} to {fmtMoney(o.maxRaise)}</span></Tooltip>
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
            <ConfirmButton
              label={`Request ${rl(o.roundId)} term sheet`}
              disabled={!o.available}
              cost={<>Pitching costs {fmtMoneyExact(o.pitchCost)} up front, whether or not you accept. You then review the terms before anything is signed.</>}
              onConfirm={() => dispatch({ type: 'requestTermSheet', roundId: o.roundId })}
            />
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
  const [term, setTerm] = useState<number>(terms[0] ?? 52);
  const [frac, setFrac] = useState(0.5);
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
      {q.error && amount > 0 && <p className="hint is-bad">{q.error}</p>}
      <ConfirmButton label="Take loan" disabled={amount <= 0 || q.error !== null} cost={<>Borrow {fmtMoneyExact(amount)} at {fmtPct(q.rateAnnual, 1)}/yr over {fmtWeeks(term)}. Total interest {fmtMoneyExact(q.totalInterest)}. Debt counts against your valuation and covenants.</>} onConfirm={() => dispatch({ type: 'takeLoan', amount, termWeeks: term })} />
      {s.loans.length > 0 && (
        <ul className="fin-list" aria-label="Open loans">
          {s.loans.map((l) => {
            const penalty = l.principal * L.prepayPenalty;
            return (
              <li key={l.id}>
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
          <Kpi label="Share price" value={`$${st.sharePrice.toFixed(2)}`} tip={<Breakdown rows={[['Market cap', fmtMoneyExact(st.marketCap)], ['Shares', fmtNum(st.shares, 2)]]} total={['Price', `$${st.sharePrice.toFixed(4)}`]} />} />
          <Kpi label="Market cap" value={fmtMoney(st.marketCap)} tip={<Breakdown rows={valuationBreakdown(s.valuationParts, true).rows.map((r) => [r.label, fmtMoneyExact(r.amount)] as [string, string])} total={['Market cap', fmtMoneyExact(st.marketCap)]} />} />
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
        <label>
          Buy back <Tooltip content={<Breakdown rows={[['Room this quarter', fmtMoneyExact(st.buybackRoom)], ['Slider position', fmtPct(bb, 0)]]} total={['Amount', fmtMoneyExact(buy)]} />}><strong className="num">{fmtMoneyExact(buy)}</strong></Tooltip> (room this quarter {fmtMoney(st.buybackRoom)})
          <input type="range" min={0} max={1} step={0.05} value={bb} onChange={(ev) => setBb(Number(ev.target.value))} aria-label="Buyback amount" />
        </label>
        <ConfirmButton label="Buy back stock" disabled={buy <= 0} cost={<>Spend {fmtMoneyExact(buy)} cash to retire shares, raising your equity from {fmtPct(s.founderEquity, 2)}.</>} onConfirm={() => dispatch({ type: 'buyback', amount: buy })} />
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
      <ConfirmButton label="IPO" disabled={!e.eligible} cost={<>List the company selling {fmtPct(float, 0)}: about {fmtMoney(raise * (1 - BALANCE.finance.ipo.fee))} in, your equity drops to {fmtPct(g.finance.founderEquity * (1 - float), 1)}, and you pay {fmtMoneyExact(BALANCE.finance.ipo.publicCost)} per quarter of listing costs. {ipoExpectationText(e.atMin)}</>} onConfirm={() => dispatch({ type: 'ipo', floatFrac: float })} />
    </section>
  );
}

function MnaPanel({ g, s }: { g: GameState; s: FinanceSummary }) {
  const ctx = useFinanceCtx(g);
  const dispatch = useGameStore((st) => st.dispatch);
  const all = acquisitionOptions(g, ctx);
  // A stock row that is blocked for the same reason as its cash row adds nothing: show the reason once.
  const opts = all.filter((o) => !(o.payment === 'stock' && o.blocked !== null && all.some((c) => c.rivalId === o.rivalId && c.payment === 'cash' && c.blocked === o.blocked)));
  const name = (id: string | null): string => (id ? (g.rivals.find((r) => r.id === id)?.name ?? id) : 'a private-equity fund');
  return (
    <section className="panel" aria-label="Mergers and acquisitions">
      <h3 className="panel-title">Mergers and acquisitions</h3>
      <h4 className="panel-sub">Rivals for sale</h4>
      {opts.length === 0 && <p className="muted">No active rivals to buy.</p>}
      <ul className="fin-list" aria-label="Acquisition options">
        {opts.map((o) => (
          <li key={`${o.rivalId}-${o.payment}`}>
            <span>
              <strong>{name(o.rivalId)}</strong> ({o.payment}) {o.distressed && <span className="tag">distressed</span>}
              <span className="hint">
                {' '}
                gain {o.nodes} techs, {o.products} products, {fmtNum(o.integrationRp, 1)} RP/wk (team costs {fmtMoney(o.integrationCost)}/wk); overpaying costs up to {tidy(o.overpayRep)} investor rep
              </span>
              {o.blocked && <span className="hint is-warn"> Unavailable: {o.blocked}</span>}
            </span>
            <Tooltip content={<Breakdown rows={[['Premium over value', fmtPct(o.premium, 0)], ['Distress discount', o.distressed ? `x${BALANCE.finance.mna.distressDiscount}` : 'none'], ['Your dilution (stock deals)', fmtPct(o.dilution, 1)]]} total={['Price', fmtMoneyExact(o.price)]} />}>
              <span className="num">{fmtMoney(o.price)}</span>
            </Tooltip>
            <ConfirmButton label="Acquire" disabled={o.blocked !== null} cost={<>Pay {fmtMoneyExact(o.price)} in {o.payment}{o.payment === 'stock' ? ` (you are diluted by ${fmtPct(o.dilution, 1)})` : ''}. Their research team joins at {fmtMoneyExact(o.integrationCost)}/wk until you end the integration. {s.stock ? 'Market cap' : 'Valuation'} {fmtMoney(o.valueNow)} now, about {fmtMoney(o.valueAfter)} after (pro forma).</>} onConfirm={() => dispatch({ type: 'acquireRival', rivalId: o.rivalId, payment: o.payment })} />
          </li>
        ))}
      </ul>
      <h4 className="panel-sub">Startups</h4>
      {s.startupDeals.length === 0 && <p className="muted">No startups are on offer right now.</p>}
      <ul className="fin-list" aria-label="Startup deals">
        {s.startupDeals.map((d) => (
          <li key={d.id}>
            <span>
              <strong>{d.name}</strong> <span className="hint">{cap(d.discipline)}: {d.nodeIds.length} techs, {fmtNum(d.rpRate, 1)} RP/wk, team {fmtMoney(d.weeklyCost)}/wk, offer ends week {d.expiresTick}</span>
              {d.blocked && <span className="hint is-warn"> Unavailable: {d.blocked}</span>}
            </span>
            <Tooltip content={<Breakdown rows={[['Techs included', String(d.nodeIds.length)], ['Team cost per week', fmtMoneyExact(d.weeklyCost)], ['Team RP per week', fmtNum(d.rpRate, 2)]]} total={['Purchase price', fmtMoneyExact(d.price)]} />}><span className="num">{fmtMoney(d.price)}</span></Tooltip>
            <ConfirmButton label="Buy" disabled={d.blocked !== null} cost={<>Pay {fmtMoneyExact(d.price)} cash for {d.nodeIds.length} techs and a team costing {fmtMoneyExact(d.weeklyCost)}/wk.</>} onConfirm={() => dispatch({ type: 'buyStartup', dealId: d.id })} />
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
          <ConfirmButton label="Accept buyout" danger cost={<>This ends the run as a sale for {fmtMoneyExact(s.buyoutOffer.price)}: a scored exit that counts as a loss. There is no undo.</>} onConfirm={() => dispatch({ type: 'acceptBuyout' })} />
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
  const ctx = useMemo(() => (g ? { data: makeContext(g).data, balance: BALANCE, diff: DIFFICULTY[g.difficulty] } : null), [g?.difficulty]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g || !ctx) return null;
  const s = financeSummary(g, ctx);
  return (
    <div className="finance-screen">
      <MoneyPanel g={g} />
      <EquityPanel g={g} s={s} />
      <div className="fin-grid">
        <BoardPanel s={s} />
        <FundingPanel g={g} />
        <LoansPanel g={g} s={s} />
        <IpoPanel g={g} s={s} />
        <DebtPanel g={g} />
        <ComputePanel g={g} />
      </div>
      <MnaPanel g={g} s={s} />
    </div>
  );
}
