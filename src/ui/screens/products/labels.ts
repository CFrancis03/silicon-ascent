// Labels and small pure helpers for the Products / Market screens. Display only.
import { BALANCE } from '../../../data/balance';
import type { BusinessModel, DevMode, UtilityParts } from '../../../sim';
import { fmtPct } from '../../format';

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const MODEL_LABEL: Record<BusinessModel, string> = {
  oneTime: 'One-time sale',
  licensing: 'Licensing',
  subscription: 'Subscription',
  freemium: 'Freemium',
  ads: 'Ads',
  platformFees: 'Platform fees',
};

/** Price unit by business model (price is $/unit or $/user-year). */
export function priceUnit(model: BusinessModel): string {
  return model === 'subscription' || model === 'freemium' || model === 'ads' ? '/user-yr' : '/unit';
}

const P = BALANCE.products;

export const MODE_INFO: Record<DevMode, { label: string; text: string }> = {
  rush: {
    label: 'Rush',
    text: `${fmtPct(P.modeSpeed.rush - 1)} faster; quality ${String(P.modeQuality.rush)}; tech debt x${String(P.modeDebt.rush)}.`,
  },
  normal: { label: 'Normal', text: 'Baseline speed, quality and tech debt.' },
  polish: {
    label: 'Polish',
    text: `${fmtPct(1 - P.modeSpeed.polish)} slower; quality +${String(P.modeQuality.polish)}; tech debt x${String(P.modeDebt.polish)}.`,
  },
};

const PART_LABELS: [keyof UtilityParts, string][] = [
  ['feature', 'Features (vs best in pool)'],
  ['quality', 'Quality'],
  ['brand', 'Brand'],
  ['price', 'Price'],
  ['fresh', 'Freshness'],
  ['network', 'Network effect'],
  ['ecosystem', 'Ecosystem'],
  ['host', 'Host platform'],
  ['sales', 'Sales force'],
  ['offTarget', 'Off-target penalty'],
  ['ads', 'Ads'],
];

export const sgn = (n: number): string => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;

export function utilityRows(parts: UtilityParts): [string, string][] {
  return PART_LABELS.filter(([k]) => Math.abs(parts[k]) > 0.005).map(([k, label]) => [label, sgn(parts[k])]);
}

