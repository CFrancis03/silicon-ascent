// Rivals for sale (M26 M20 / L12): rows that can be bought, with the scale of the price and what comes with it;
// rows that can't be bought lead with the blocking rule, and the ones nothing can fix collapse into one line.
import { useMemo } from 'react';
import { BALANCE } from '../../../data/balance';
import { acquirePreviews, acquisitionOptions } from '../../../sim';
import type { AcquirePreview, GameState } from '../../../sim';
import { ConfirmButton } from '../../components/Confirm';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct } from '../../format';
import { useGameStore } from '../../store';
import { tidy } from '../products/labels';
type FinanceCtx = Parameters<typeof acquisitionOptions>[1];

const times = (n: number): string => (n >= 10 ? `${Math.round(n)}x` : `${n.toFixed(1)}x`);

/** The blocking rule in plain words, with money formatted (the sim's own text carries raw dollars). */
/** Whether a loan would make a cash deal affordable (M30 D6). */
function loanText(p: AcquirePreview): string {
  if (p.quote.payment !== 'cash') return '';
  if (p.loanNeeded === null) return `Even your ${fmtMoney(p.creditRoom)} of credit room would not cover it.`;
  if (p.loanNeeded > 0) return `A loan of ${fmtMoney(p.loanNeeded)} would cover it (credit room ${fmtMoney(p.creditRoom)}).`;
  return 'Your cash covers it.';
}

/** The price walked from full price to cash needed (M30 D6), shown on each row. */
function PriceLine({ p }: { p: AcquirePreview }) {
  const q = p.quote;
  const cash = q.payment === 'cash';
  return (
    <p className="hint" data-testid={`deal-price-${q.rivalId}-${q.payment}`}>
      <Tooltip
        content={
          <Breakdown
            rows={[
              ['Full price (valuation plus premium, after any distress discount)', fmtMoneyExact(p.fullPrice)],
              [`Your stake (${fmtPct(p.stakeHeld, 0)}) is not paid for again`, `-${fmtMoneyExact(p.stakeDiscount)}`],
              ...(cash ? ([['Their cash comes over and pays for part of it', `-${fmtMoneyExact(Math.min(Math.max(0, p.rivalCash), q.price))}`]] as [string, string][]) : []),
              ...(cash ? ([['Your credit room', fmtMoneyExact(p.creditRoom)]] as [string, string][]) : []),
            ]}
            total={[cash ? 'Cash needed' : 'Price in stock', fmtMoneyExact(cash ? p.cashNeeded : q.price)]}
          />
        }
      >
        <span className="num">
          Full price {fmtMoney(p.fullPrice)}
          {p.stakeHeld > 0 ? `, less your ${fmtPct(p.stakeHeld, 0)} stake ${fmtMoney(p.stakeDiscount)}` : ''}
          {cash ? `, less their cash ${fmtMoney(Math.min(Math.max(0, p.rivalCash), q.price))}: ${fmtMoney(p.cashNeeded)} needed` : `: ${fmtMoney(q.price)} in stock`}
        </span>
      </Tooltip>
      {cash ? ` ${loanText(p)}` : ''}
    </p>
  );
}

function blockRuleText(p: AcquirePreview, cash: number): string | null {
  if (p.blockKind === null) return null;
  switch (p.blockKind) {
    case 'cash':
      return `Not enough cash: the deal needs ${fmtMoney(p.cashNeeded)} (the price net of their cash) and you have ${fmtMoney(cash)} (${times(p.cashNeeded / Math.max(1, cash))} your cash). ${loanText(p)}`;
    case 'stockTooBig':
      return `Too large to pay in stock: stock deals are capped at ${fmtPct(BALANCE.finance.mna.maxStockFrac, 0)} of your market cap.`;
    default:
      return p.blockText;
  }
}

function ConfirmBody({ p, cash }: { p: AcquirePreview; cash: number }) {
  const q = p.quote;
  return (
    <>
      <p>
        Pay {fmtMoneyExact(q.price)} in {q.payment}: {times(p.priceVsValuation)} your valuation{q.payment === 'cash' ? `, ${fmtPct(p.priceVsCash, 0)} of your cash` : ''}.
      </p>
      <ul className="tt-list">
        {q.payment === 'cash' && <li>You take over their {fmtMoney(p.rivalCash)} cash, so the net cost is {fmtMoney(p.netCashOut)} (your cash {fmtMoney(cash)} to {fmtMoney(cash - p.netCashOut)}).</li>}
        <li>
          Adds about {fmtMoney(p.movingRevenue)}/wk revenue and {p.productsMoving} product{p.productsMoving === 1 ? '' : 's'}
          {p.productsDropped > 0 ? `; ${String(p.productsDropped)} more would be shut down at your product cap, losing ${fmtMoney(p.droppedRevenue)}/wk of their ${fmtMoney(p.rivalRevenue)}/wk` : ''}.
        </li>
        <li>Brings {p.techsYouLack} technolog{p.techsYouLack === 1 ? 'y' : 'ies'} you do not have yet. After the deal you own them, so their row then counts fewer techs you lack.</li>
        <li>Their research team joins at {fmtMoneyExact(q.integrationCost)}/wk until you end the integration.</li>
        {q.payment === 'stock' && (
          <li>
            Your equity {fmtPct(p.equityBefore, 1)} to {fmtPct(p.equityAfter, 1)} (diluted by {fmtPct(q.dilution, 1)})
            {p.equityAfter < 0.5 ? ': below 50%, so the board can remove you' : ''}.
          </li>
        )}
        <li>
          {p.valuesStale ? (
            <>Your {p.marketCapNow !== null ? 'market cap' : 'valuation'} updates next week, because you already made a deal this week; no estimate until then.</>
          ) : (
            <>
              {p.marketCapNow !== null ? 'Market cap' : 'Valuation'} {fmtMoney(p.valueNow)} now, about {fmtMoney(p.valueAfter)} after (pro forma: the revenue of the products that move over counts at once at your multiple
              {p.marketCapNow !== null ? ' and sentiment' : ''}, never as growth){q.payment === 'stock' ? '; your share of it is diluted' : ''}.
            </>
          )}
        </li>
        {p.overlap.length > 0 && (
          <li>
            Combined segment share:{' '}
            {p.overlap.slice(0, 3).map((o) => `${o.segmentName} ${fmtPct(o.yours, 0)} to ${fmtPct(o.combined, 0)}`).join('; ')} (antitrust at {fmtPct(p.antitrustLimit, 0)}).
          </li>
        )}
        {q.stake > 0 && <li data-testid="deal-stake-note">You already own {fmtPct(q.stake, 0)} of them, so you pay only for the other {fmtPct(1 - q.stake, 0)}; your stake folds into the merged company.</li>}
        {q.overpayRep > 0 && <li>Overpaying costs up to {tidy(q.overpayRep)} investor reputation.</li>}
      </ul>
    </>
  );
}

export function RivalDeals({ g, ctx }: { g: GameState; ctx: FinanceCtx }) {
  const dispatch = useGameStore((st) => st.dispatch);
  const previews = useMemo(() => acquirePreviews(g, acquisitionOptions(g, ctx), ctx), [g, ctx]);
  // A stock row blocked for the same reason as its cash row adds nothing: show the reason once.
  const rows = previews.filter((p) => !(p.quote.payment === 'stock' && p.blockKind !== null && previews.some((c) => c.quote.rivalId === p.quote.rivalId && c.quote.payment === 'cash' && c.blockKind === p.blockKind)));
  const never = rows.filter((p) => p.blockKind === 'neverSells' || p.blockKind === 'gone');
  const shown = rows.filter((p) => !never.includes(p));
  const cash = g.company.cash;
  // The missing-capability reason is the same on every row: say it once.
  const capText = shown.find((p) => p.blockKind === 'capability')?.blockText ?? null;
  return (
    <>
      {capText && <p className="hint is-warn">{capText}</p>}
      {rows.length === 0 && <p className="muted">No active rivals to buy.</p>}
      <ul className="fin-list" aria-label="Acquisition options">
        {shown.map((p) => {
          const q = p.quote;
          const rule = blockRuleText(p, cash);
          return (
            <li key={`${q.rivalId}-${q.payment}`}>
              <span>
                <strong>{p.rivalName}</strong> ({q.payment}) {q.distressed && <span className="tag">distressed</span>}
                {rule && p.blockKind !== 'capability' && <span className="hint is-warn"> Unavailable: {rule}</span>}
                <span className="hint">
                  {' '}
                  {times(p.priceVsValuation)} your valuation{q.payment === 'cash' ? `, ${fmtPct(p.priceVsCash, 0)} of your cash` : ''}; their revenue {fmtMoney(p.rivalRevenue)}/wk, {q.products} products, {q.nodes} techs you lack, {fmtNum(q.integrationRp, 1)} RP/wk (team costs {fmtMoney(q.integrationCost)}/wk)
                </span>
                <PriceLine p={p} />
              </span>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Their valuation', fmtMoneyExact(p.rivalValuation)],
                      ['Premium over value', fmtPct(q.premium, 0)],
                      ['Distress discount', q.distressed ? `x${BALANCE.finance.mna.distressDiscount}` : 'none'],
                      ['Your stake (not paid for again)', q.stake > 0 ? fmtPct(q.stake, 0) : 'none'],
                      ['Your valuation', fmtMoneyExact(g.finance.valuation)],
                      ['Price / your valuation', times(p.priceVsValuation)],
                      ['Price / your cash', fmtPct(p.priceVsCash, 0)],
                      ['Your dilution (stock deals)', fmtPct(q.dilution, 1)],
                    ]}
                    total={['Price', fmtMoneyExact(q.price)]}
                  />
                }
              >
                <span className="num">{fmtMoney(q.price)}</span>
              </Tooltip>
              <ConfirmButton label="Acquire" ariaLabel={`Acquire ${p.rivalName}`} disabled={q.blocked !== null} cost={<ConfirmBody p={p} cash={cash} />} onConfirm={() => dispatch({ type: 'acquireRival', rivalId: q.rivalId, payment: q.payment })} />
            </li>
          );
        })}
        {never.length > 0 && (
          <li>
            <span className="hint">
              Can&apos;t be bought, at any price:{' '}
              {Array.from(new Set(never.map((p) => (p.blockKind === 'gone' ? `${p.rivalName} (out of business)` : `${p.rivalName} (${p.archetype.replace(/([A-Z])/g, ' $1').toLowerCase()})`)))).join(', ')}.
            </span>
          </li>
        )}
      </ul>
    </>
  );
}
