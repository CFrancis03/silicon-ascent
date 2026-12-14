import type { FinanceState } from '../../sim';
import { valuationRows } from '../valuationBreakdown';
import { Breakdown } from './Tooltip';

/** Tooltip body for company value: rows that add up to the total, plus a plain-words note on sentiment (L3). */
export function ValuationTip({ f }: { f: FinanceState }) {
  const v = valuationRows(f);
  if (!v) return null;
  return (
    <>
      <Breakdown rows={v.rows} total={v.total} />
      {v.note && <span className="hint">{v.note}</span>}
    </>
  );
}
