// UI-only thresholds of the Market screen (docs/specs/market-ui.md §5). They do not change sim results.
import { BALANCE } from '../../../data/balance';

export const MUI = {
  /** Same line as the score's "you lead this segment". */
  leadMinShare: BALANCE.victory.score.leadMinShare,
  trendWeeks: 13,
  trendMinBase: 0.02,
  trendAbs: 0.03,
  trendRel: 0.25,
  oppHorizonYears: 5,
  oppLeaderWeight: 0.5,
  oppMaxBadges: 2,
  oppMinFracOfTotal: 0.1,
  productInSegmentMinShare: 0.01,
  sparkWeeks: 26,
  chartRecentWeeks: 104,
  chartMaxRivals: 3,
  eraNewsWeeks: 8,
  wantsMinWeight: 0.05,
  wantsMax: 6,
  whyMinGap: 0.1,
  priceSimilarBand: 0.1,
  growthFast: 0.25,
  growthSteady: 0.1,
  buyerLevels: { price: [1.0, 2.0], quality: [0.8, 1.4], brand: [0.5, 1.0] },
  capacityWarnUtil: 0.85,
  numberBudget: 40,
} as const;
