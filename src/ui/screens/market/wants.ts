// Pure parts of "What buyers want" (docs/specs/market-ui.md §5.5 item 5).
import { FEATURE_DIMS } from '../../../sim';
import type { DriftParam, SegmentDrift, SegmentView } from '../../../sim';
import { MUI } from './constants';

export interface Want {
  dim: string;
  index: number;
  weight: number;
  target: number;
  moving: boolean;
  up: boolean;
}

/** Feature weights >= wantsMinWeight, highest first, at most wantsMax. */
export function rankWants(fw: readonly number[], drift: SegmentDrift | undefined): Want[] {
  return FEATURE_DIMS.map((dim, index) => {
    const f = drift?.features[index];
    return { dim, index, weight: fw[index] ?? 0, target: f?.target ?? fw[index] ?? 0, moving: f?.moving ?? false, up: (f?.delta ?? 0) > 0 };
  })
    .filter((w) => w.weight >= MUI.wantsMinWeight)
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .slice(0, MUI.wantsMax);
}

export interface BuyerChip {
  id: 'price' | 'quality' | 'brand';
  text: string;
  moving: boolean;
  up: boolean;
  now: number;
  target: number;
}

export function buyerChips(view: Pick<SegmentView, 'betaP' | 'qW' | 'bW' | 'track'>, drift: SegmentDrift | undefined): BuyerChip[] {
  const L = MUI.buyerLevels;
  const mk = (id: BuyerChip['id'], value: number, p: DriftParam | undefined, text: string): BuyerChip => ({
    id,
    text,
    moving: p?.moving ?? false,
    up: (p?.delta ?? 0) > 0,
    now: value,
    target: p?.target ?? value,
  });
  return [
    mk('price', view.betaP, drift?.priceSensitivity, view.betaP >= L.price[1] ? 'Shops on price' : view.betaP <= L.price[0] ? 'Pays for quality' : 'Price matters'),
    mk('quality', view.qW, drift?.qualityWeight, view.qW >= L.quality[1] ? 'Quality matters a lot' : view.qW <= L.quality[0] ? 'Quality matters little' : 'Quality matters'),
    mk('brand', view.bW, drift?.brandWeight, view.bW >= L.brand[1] ? `Buys ${view.track} brands` : view.bW <= L.brand[0] ? 'Ignores brand' : 'Brand matters some'),
  ];
}

