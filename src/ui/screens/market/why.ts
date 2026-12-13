// "Why you're behind" line (docs/specs/market-ui.md §5.7). Pure: turns a SegmentDetail into one sentence.
import { BALANCE } from '../../../data/balance';
import { FEATURE_DIMS } from '../../../sim';
import type { GapTerm, SegmentDetail } from '../../../sim';
import { MUI } from './constants';

export interface WhyInfo {
  /** Display name of the pool (category). */
  poolName: string;
  track: 'consumer' | 'enterprise';
  /** Segment feature weights now, FEATURE_DIMS order. */
  fw: readonly number[];
  /** Name of a segment by id (for off-target copy). */
  segmentName: (id: string) => string;
  /** Target segment id of your product (the `mine` in the detail). */
  mineTarget: string | null;
  /** Which fulfillment channel is the tightest (for the capacity copy). */
  channel: string;
  /** Owner with the largest revenue share in the whole segment (the table's Leader), if it is not you. */
  leaderName?: string | null;
}

export interface Why {
  /** "Why you're behind:" for the problem case, else none. */
  prefix: string | null;
  text: string;
  /** The term that decided the line (null for non-gap cases). */
  term: GapTerm | null;
  kind: 'none' | 'noMine' | 'noRival' | 'lead' | 'close' | 'behind';
}

const EDGE: Record<GapTerm, string> = {
  features: 'better features',
  quality: 'higher quality',
  brand: 'a stronger reputation',
  price: 'a better price',
  freshness: 'a fresher product',
  platform: 'a bigger platform',
  sales: 'a bigger sales force',
  offTarget: 'a better fit for these buyers',
  ads: 'fewer ads',
  awareness: 'more buyers who know it',
  capacity: 'more capacity to serve demand',
};

const LIMIT: Partial<Record<GapTerm, string>> = {
  features: 'your features',
  quality: 'your quality',
  brand: 'your reputation',
  price: 'your price',
  freshness: 'a stale product',
  awareness: 'how few buyers know you',
};

/** The feature dimension where the rival beats you most, weighted by what buyers want; with its rank (1 = most wanted). */
export function worstFeature(detail: SegmentDetail, fw: readonly number[]): { dim: string; rank: number } | null {
  const { mine, rival } = detail;
  if (!mine || !rival) return null;
  let best = -1;
  let bestVal = 0;
  FEATURE_DIMS.forEach((_, d) => {
    const v = (fw[d] ?? 0) * ((rival.dims[d] ?? 0) - (mine.dims[d] ?? 0));
    if (v > bestVal) {
      bestVal = v;
      best = d;
    }
  });
  if (best < 0) return null;
  const w = fw[best] ?? 0;
  const rank = 1 + fw.filter((x) => x > w).length;
  return { dim: FEATURE_DIMS[best] as string, rank };
}

const ordinal = (n: number): string => `${String(n)}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

export function whyLine(detail: SegmentDetail, info: WhyInfo): Why {
  const { mine, rival } = detail;
  const pool = info.poolName;
  if (!detail.poolId) return { prefix: null, text: '', term: null, kind: 'none' };
  if (!mine) {
    return {
      prefix: null,
      text: rival ? `You have no product in ${pool}. ${rival.name} leads it.` : `Nobody sells ${pool} here yet.`,
      term: null,
      kind: 'noMine',
    };
  }
  if (!rival) {
    const terms: [GapTerm, number][] = [
      ['features', mine.parts.feature],
      ['quality', mine.parts.quality],
      ['brand', mine.parts.brand],
      ['price', mine.parts.price],
      ['freshness', mine.parts.fresh],
      ['awareness', Math.log(Math.max(mine.awareness, 1e-9) / BALANCE.market.awarenessRef)],
    ];
    const weakest = terms.reduce((a, b) => (b[1] < a[1] ? b : a));
    return { prefix: null, text: `No rival sells ${pool} here yet. Your share is limited by ${LIMIT[weakest[0]] ?? 'your product'}.`, term: weakest[0], kind: 'noRival' };
  }
  const gap = detail.gap;
  const sum = gap.reduce((a, g) => a + g.value, 0);
  const worst = gap[0];
  const best = gap[gap.length - 1];
  if (sum >= 0 && best) {
    return { prefix: null, text: `You lead ${pool} here. Your biggest edge over ${rival.name}: ${EDGE[best.term]}.`, term: best.term, kind: 'lead' };
  }
  if (!worst || worst.value > -MUI.whyMinGap) {
    return { prefix: null, text: `You and ${rival.name} are close. No single cause.`, term: null, kind: 'close' };
  }
  const R = rival.name;
  const owner = rival.ownerName;
  let text: string;
  switch (worst.term) {
    case 'features': {
      const f = worstFeature(detail, info.fw);
      text = f
        ? `${R} has better ${f.dim}, and buyers here rank ${f.dim} ${ordinal(f.rank)} of ${String(FEATURE_DIMS.length)} features. Research or redesign for ${f.dim}.`
        : `${R} has better features. Research or redesign for what buyers want.`;
      break;
    }
    case 'quality':
      text = `${R} is higher quality. Polish the next version or release an update.`;
      break;
    case 'brand':
      text = `${owner} has the stronger ${info.track} reputation here.`;
      break;
    case 'price':
      text = `You are too expensive for these buyers next to ${R}.`;
      break;
    case 'freshness':
      text = 'Your product is going stale. Release an update.';
      break;
    case 'platform':
      text = `${R}'s platform is bigger, and buyers value that.`;
      break;
    case 'sales':
      text = `${owner} has the bigger sales force. Hire sales staff.`;
      break;
    case 'offTarget':
      text = `Your product targets ${info.mineTarget ? info.segmentName(info.mineTarget) : 'another segment'}, so buyers here discount it.`;
      break;
    case 'ads':
      text = 'Your ads put these buyers off.';
      break;
    case 'awareness':
      text = 'Too few buyers know your product. Raise its marketing budget.';
      break;
    case 'capacity':
      text = `You can't serve all your demand. Hire ${info.channel} staff (see Capacity).`;
      break;
  }
  if (info.leaderName && owner !== info.leaderName) {
    text += ` (${R} is the top rival in ${pool}; ${info.leaderName} leads the segment overall.)`;
  }
  return { prefix: "Why you're behind:", text, term: worst.term, kind: 'behind' };
}

export const TERM_NAME: Record<GapTerm, string> = {
  features: 'Features',
  quality: 'Quality',
  brand: 'Brand',
  price: 'Price',
  freshness: 'Freshness',
  platform: 'Platform',
  sales: 'Sales force',
  offTarget: 'Off target',
  ads: 'Ads',
  awareness: 'Awareness',
  capacity: 'Capacity',
};
