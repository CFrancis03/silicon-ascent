import { BALANCE } from '../../data/balance';
import type { VictoryPath } from '../../sim';
import { fmtMoney, fmtPct } from '../format';

const V = BALANCE.victory;

/** Plain-language win condition per path; every number is read from BALANCE.victory. */
export function victoryRule(path: VictoryPath): string {
  switch (path) {
    case 'moonshot':
      return 'Complete a victory moonshot (AGI, quantum or fusion) from the Moonshots lane of the Tech Tree. It costs a lot of research points, needs compute, and can fail.';
    case 'marketCap':
      return `Be a public company worth at least ${fmtMoney(V.marketCap.threshold)} for ${String(V.marketCap.holdWeeks)} weeks in a row, from era ${String(V.marketCap.minEra)}.`;
    case 'dominance':
      return `Hold at least ${fmtPct(V.dominance.share, 0)} market share in ${String(V.dominance.segments)} segments at once for ${String(V.dominance.holdWeeks)} weeks in a row (a segment under ${fmtPct(V.dominance.minSegmentFrac, 0)} of the world market does not count), from era ${String(V.dominance.minEra)}.`;
    case 'legacy':
      return `Own the platforms your industry runs on: ${fmtPct(V.legacy.share, 0)} of hosted revenue, ${fmtPct(V.legacy.minThirdParty, 0)} of it earned by other companies' products, and at least ${fmtMoney(V.legacy.minEcosystem)} a year of that third-party revenue (the Legacy ecosystem row), held ${String(V.legacy.holdWeeks)} weeks, from era ${String(V.legacy.minEra)}. With Vertical Integration the bars are ${fmtPct(V.legacy.integrated.share, 0)} and ${fmtPct(V.legacy.integrated.minThirdParty, 0)}, and your own software on your own platforms also counts toward the ecosystem. With Vertical Integration and Walled Garden, Legacy instead asks you to hold ${fmtPct(V.legacy.closed.deviceShare, 0)} of the world's device sales while software on your devices (yours or rivals') earns ${fmtMoney(V.legacy.closed.minEcosystem)} a year.`;
  }
}
