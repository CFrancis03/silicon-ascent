// Pure parts of the You vs best rival block (docs/specs/market-ui.md §5.5 item 6).
import { BALANCE } from '../../../data/balance';
import { FEATURE_DIMS } from '../../../sim';
import type { SegmentDetail } from '../../../sim';
import { MUI } from './constants';
import type { Want } from './wants';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

export type PriceWord = 'cheaper' | 'similar' | 'pricier';

/** Your effective price against the rival's, within +-priceSimilarBand = similar. */
export function priceWord(mine: number, rival: number): PriceWord {
  if (rival <= 0) return 'similar';
  const r = mine / rival;
  if (r < 1 - MUI.priceSimilarBand) return 'cheaper';
  if (r > 1 + MUI.priceSimilarBand) return 'pricier';
  return 'similar';
}

export interface Row {
  id: string;
  label: string;
  mine: number;
  rival: number;
  /** Bar fractions 0..1. */
  mineFrac: number;
  rivalFrac: number;
}

export function compareRows(detail: SegmentDetail, wants: readonly Want[]): Row[] {
  const { mine, rival } = detail;
  if (!mine || !rival) return [];
  const rows: Row[] = wants.map((w) => {
    const top = detail.poolMaxDims[w.index] ?? 0;
    const m = mine.dims[w.index] ?? 0;
    const r = rival.dims[w.index] ?? 0;
    return { id: FEATURE_DIMS[w.index] as string, label: cap(w.dim), mine: m, rival: r, mineFrac: top > 0 ? clamp01(m / top) : 0, rivalFrac: top > 0 ? clamp01(r / top) : 0 };
  });
  const Q = BALANCE.products.qualityMax;
  rows.push({ id: 'quality', label: 'Quality', mine: mine.quality, rival: rival.quality, mineFrac: clamp01(mine.quality / Q), rivalFrac: clamp01(rival.quality / Q) });
  rows.push({ id: 'awareness', label: 'Awareness', mine: mine.awareness, rival: rival.awareness, mineFrac: clamp01(mine.awareness), rivalFrac: clamp01(rival.awareness) });
  return rows;
}

