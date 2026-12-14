// L3 / M27 §2: the company value as a list of rows that add up. Public: market cap = operating value x sentiment
// + cash up to one year of revenue + excess cash and stakes x excessCashWeight + stakes - debt; private: operating value + cash
// + stakes - debt. The amounts come from the sim's companyValueRows (one breakdown); this module only labels and
// formats them. Pure and display only: every number is read from finance.valuationParts.
import { BALANCE } from '../data/balance';
import { cashValueOf, companyValueRows } from '../sim';
import type { FinanceState } from '../sim';
import { fmtMoney, fmtMoneyExact, fmtPct } from './format';

export interface ValuationLine {
  label: string;
  /** Formatted for display. */
  text: string;
  /** The dollar amount, or the factor for a multiplier line. */
  value: number;
  kind: 'money' | 'factor';
  /** True for the money rows that add up to `total`; the others explain how a row was built. */
  adds: boolean;
}

export interface ValuationNeed {
  /** Operating value x sentiment needed for the target at today's cash, stakes and debt. */
  operatingTimesSentiment: number;
  /** The operating value that means at today's sentiment. */
  operating: number;
}

export interface ValuationBreakdownView {
  /** Explanation lines and the rows that add up (`adds`) to `total`, in order. */
  lines: ValuationLine[];
  /** max(floor, revenue x multiple). */
  operating: number;
  sentiment: number;
  /** Cash value + stakes - debt as the value counts them today (cash 1x while private). */
  nonOperatingNow: number;
  /** Cash value + stakes - debt as a public company counts them (what the Market Cap bar adds to operating x sentiment). */
  nonOperating: number;
  total: number;
  /** What operating value x sentiment must reach for a `target` market cap at today's cash (M27 §2 Victory bar). */
  need: (target: number) => ValuationNeed;
  /** Plain-words note about sentiment and idle cash (public companies only). */
  sentimentNote: string | null;
}

const pct0 = (x: number): string => `${String(Math.round(100 * x))}%`;

export function valuationBreakdown(f: FinanceState): ValuationBreakdownView | null {
  const p = f.valuationParts;
  if (!p) return null;
  const B = BALANCE.finance;
  const isPub = f.public !== null;
  const sim = companyValueRows(p, isPub, BALANCE);
  const sentiment = isPub ? p.sentiment : 1;
  const byFloor = p.operating > p.annualRevenue * p.multiple;
  const lines: ValuationLine[] = [
    { label: 'Annual revenue (weekly average x 52)', text: fmtMoneyExact(p.annualRevenue), value: p.annualRevenue, kind: 'money', adds: false },
    {
      label: `Revenue multiple (base x${B.baseMultiple.toFixed(2)} x growth x${p.growthAdj.toFixed(2)} x reputation x${p.repAdj.toFixed(2)} x margin x${p.marginAdj.toFixed(2)} x market x${p.macro.toFixed(2)})`,
      text: `x${p.multiple.toFixed(2)}`,
      value: p.multiple,
      kind: 'factor',
      adds: false,
    },
    {
      label: byFloor ? 'Operating value from the floor (techs and products; above revenue x multiple)' : 'Operating value (revenue x multiple)',
      text: fmtMoneyExact(p.operating),
      value: p.operating,
      kind: 'money',
      adds: !isPub,
    },
  ];
  const pool = p.stakeValue !== 0 ? 'cash and stakes' : 'cash';
  for (const r of sim.rows) {
    switch (r.id) {
      case 'operating':
        break;
      case 'sentiment':
        lines.push({
          label: `Market sentiment (reverts about ${fmtPct(B.sentimentRevert)} of the gap to x1.00 a week; never multiplies cash)`,
          text: `x${sentiment.toFixed(2)}`,
          value: sentiment,
          kind: 'factor',
          adds: false,
        });
        lines.push({ label: 'Operating value x sentiment', text: fmtMoneyExact(p.operating + r.amount), value: p.operating + r.amount, kind: 'money', adds: true });
        break;
      case 'cash':
        lines.push({
          label: !isPub ? '+ Cash' : p.cash < 0 ? '+ Cash (overdrawn)' : `+ Cash up to ${String(B.excessCashYears)} year of revenue`,
          text: fmtMoneyExact(r.amount),
          value: r.amount,
          kind: 'money',
          adds: true,
        });
        break;
      case 'excessCash':
        lines.push({
          label: `+ Excess ${pool} x${String(B.excessCashWeight)} (idle ${pool} above ${String(B.excessCashYears)} year of revenue counts ${pct0(B.excessCashWeight)}: invest it, buy back stock, or contract capacity; ${fmtMoney(p.excessCash)} idle)`,
          text: fmtMoneyExact(r.amount),
          value: r.amount,
          kind: 'money',
          adds: true,
        });
        break;
      case 'stakes':
        lines.push({ label: `+ ${r.label}`, text: fmtMoneyExact(r.amount), value: r.amount, kind: 'money', adds: true });
        break;
      case 'debt':
        lines.push({ label: '- Debt', text: fmtMoneyExact(r.amount), value: r.amount, kind: 'money', adds: true });
        break;
      case 'minimum':
        lines.push({ label: 'Minimum value floor', text: fmtMoneyExact(r.amount), value: r.amount, kind: 'money', adds: true });
        break;
    }
  }
  // The Market Cap path needs a public company, so the bar counts cash as a public company would.
  const nonOperating = cashValueOf(p.cash, p.annualRevenue, true, B, p.stakeValue).cashValue + p.stakeValue - p.debt;
  return {
    lines,
    operating: p.operating,
    sentiment,
    nonOperatingNow: p.cashValue + p.stakeValue - p.debt,
    nonOperating,
    total: sim.total,
    need: (target) => {
      const opS = Math.max(0, target - nonOperating);
      return { operatingTimesSentiment: opS, operating: sentiment > 0 ? opS / sentiment : Infinity };
    },
    sentimentNote: isPub
      ? `Sentiment is how optimistic investors are about you. It multiplies your operating value only: cash, stakes and debt count at face value. It drifts randomly about ${fmtPct(B.stockVol)} a week, pulls back toward x1.00 by ${fmtPct(B.sentimentRevert)} of the gap each week, rises when a quarter beats expectations and falls twice as hard when it misses, and stays between x${B.sentimentMin.toFixed(2)} and x${B.sentimentMax.toFixed(2)}. Idle cash${p.stakeValue !== 0 ? ' and stakes' : ''} above ${String(B.excessCashYears)} year of revenue counts ${pct0(B.excessCashWeight)}.`
      : null,
  };
}

/** Rows for a Breakdown: how the operating value is built, then the rows that add up to the total. */
export function valuationRows(f: FinanceState): { rows: [string, string][]; total: [string, string]; note: string | null } | null {
  const v = valuationBreakdown(f);
  if (!v) return null;
  return {
    rows: v.lines.map((l) => [l.label, l.text] as [string, string]),
    total: [f.public ? 'Market cap (operating x sentiment + cash value + stakes - debt)' : 'Valuation (operating value + cash + stakes - debt)', fmtMoneyExact(v.total)],
    note: v.sentimentNote,
  };
}
