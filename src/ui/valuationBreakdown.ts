// L3: the company value as a list of rows that add up. value = (max(floor, revenue x multiple) + net cash) x sentiment.
// Pure and display only: every number is read from finance.valuationParts / finance.public.
import { BALANCE } from '../data/balance';
import type { FinanceState } from '../sim';
import { fmtMoney, fmtMoneyExact, fmtPct } from './format';

export interface ValuationLine {
  label: string;
  /** Formatted for display. */
  text: string;
  /** The dollar amount, or the factor for a multiplier line. */
  value: number;
  kind: 'money' | 'factor';
}

export interface ValuationBreakdownView {
  /** Rows that add (money) or multiply (factor) into `total`, in order. */
  lines: ValuationLine[];
  fundamental: number;
  sentiment: number;
  total: number;
  /** Fundamental value needed to reach `target` market cap at today's sentiment, and at sentiment 1.0. */
  needAtSentiment: (target: number) => { now: number; neutral: number };
  /** Plain-words note about the sentiment swing (public companies only). */
  sentimentNote: string | null;
}

export function valuationBreakdown(f: FinanceState): ValuationBreakdownView | null {
  const p = f.valuationParts;
  if (!p) return null;
  const B = BALANCE.finance;
  const sentiment = f.public?.sentiment ?? 1;
  const revenueValue = Math.max(p.floor, p.annualRevenue * p.multiple);
  const raw = revenueValue + p.netCash;
  const lines: ValuationLine[] = [
    { label: 'Annual revenue (weekly average x 52)', text: fmtMoneyExact(p.annualRevenue), value: p.annualRevenue, kind: 'money' },
    { label: `Revenue multiple (base x${B.baseMultiple.toFixed(2)} x growth x${p.growthAdj.toFixed(2)} x reputation x${p.repAdj.toFixed(2)} x margin x${p.marginAdj.toFixed(2)} x market x${p.macro.toFixed(2)})`, text: `x${p.multiple.toFixed(2)}`, value: p.multiple, kind: 'factor' },
    {
      label: revenueValue > p.annualRevenue * p.multiple ? `Value from the floor (techs and products; above revenue x multiple)` : 'Revenue value (revenue x multiple)',
      text: fmtMoneyExact(revenueValue),
      value: revenueValue,
      kind: 'money',
    },
    { label: 'Net cash (cash minus debt)', text: fmtMoneyExact(p.netCash), value: p.netCash, kind: 'money' },
  ];
  if (p.fundamental > raw + 1e-6) lines.push({ label: `Minimum value floor`, text: fmtMoneyExact(p.fundamental - raw), value: p.fundamental - raw, kind: 'money' });
  lines.push({ label: 'Fundamental value', text: fmtMoneyExact(p.fundamental), value: p.fundamental, kind: 'money' });
  if (f.public) lines.push({ label: 'Market sentiment (the stock price mood)', text: `x${sentiment.toFixed(2)}`, value: sentiment, kind: 'factor' });
  const total = p.fundamental * sentiment;
  return {
    lines,
    fundamental: p.fundamental,
    sentiment,
    total,
    needAtSentiment: (target) => ({ now: sentiment > 0 ? target / sentiment : Infinity, neutral: target }),
    sentimentNote: f.public
      ? `Sentiment is how optimistic investors are about you. At x1.00 the market values you at exactly fundamental value. It drifts randomly about ${fmtPct(B.stockVol)} a week, pulls back toward x1.00 by ${fmtPct(B.sentimentRevert)} of the gap each week, jumps up when a quarter beats expectations and drops when it misses, and stays between x${B.sentimentMin.toFixed(2)} and x${B.sentimentMax.toFixed(2)}. So market cap can swing by a third in a quarter with flat revenue, and cash is counted at the same multiplier: ${fmtMoney(p.netCash)} of net cash is worth ${fmtMoney(p.netCash * sentiment)} in market cap.`
      : null,
  };
}

/** Rows for a Breakdown: money lines first, then the multiplier, ending in the total (rows reconcile: (revenue value + cash) x sentiment). */
export function valuationRows(f: FinanceState): { rows: [string, string][]; total: [string, string]; note: string | null } | null {
  const v = valuationBreakdown(f);
  if (!v) return null;
  return {
    rows: v.lines.map((l) => [l.label, l.text] as [string, string]),
    total: [f.public ? 'Market cap (fundamental x sentiment)' : 'Valuation (fundamental)', fmtMoneyExact(v.total)],
    note: v.sentimentNote,
  };
}
