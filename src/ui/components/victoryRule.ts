import { BALANCE, DIFFICULTY } from '../../data/balance';
import { victoryBars } from '../../sim';
import type { GameState, VictoryPath } from '../../sim';
import { fmtMoney, fmtPct } from '../format';

const V = BALANCE.victory;

/** The bars a run faces: the base bars, or with `g` the effective ones after its banked milestones (victoryBars). */
export function effectiveBars(g?: GameState): {
  dominanceHold: number;
  /** The Dominance share bar after the difficulty's dominanceBarMult (M30 L12). */
  dominanceShare: number;
  legacyHold: number;
  legacyHoldBase: number;
  /** The difficulty's legacyThirdPartyMult (1 without a run). */
  thirdPartyMult: number;
  /** The difficulty's legacyEcosystemMult (1 without a run): scales both Legacy ecosystem floors. */
  ecosystemMult: number;
  marketCapBase: number;
  marketCapThreshold: number;
  moonshotBank: number;
} {
  const cap = V.marketCap.threshold;
  if (!g) return { dominanceHold: V.dominance.holdWeeks, dominanceShare: V.dominance.share, legacyHold: V.legacy.holdWeeks, legacyHoldBase: V.legacy.holdWeeks, thirdPartyMult: 1, ecosystemMult: 1, marketCapBase: cap, marketCapThreshold: cap, moonshotBank: 0 };
  const b = victoryBars(g, BALANCE, DIFFICULTY[g.difficulty]);
  return { dominanceHold: b.dominanceHold, dominanceShare: b.dominanceShare, legacyHold: b.legacyHold, legacyHoldBase: b.legacyHoldBase, thirdPartyMult: DIFFICULTY[g.difficulty].legacyThirdPartyMult ?? 1, ecosystemMult: DIFFICULTY[g.difficulty].legacyEcosystemMult ?? 1, marketCapBase: b.marketCapBase, marketCapThreshold: b.marketCapThreshold, moonshotBank: b.bank.moonshot };
}

/**
 * M35: how the Dominance hold clock moves, from victory.dominance band / maxRate / maxFade (the weakest of your top
 * segments against the bar decides it).
 */
export function dominanceClockText(): string {
  const D = V.dominance;
  const fast = 1 + D.band * (D.maxRate - 1);
  return `The weakest of those segments sets the clock: at the bar it counts a week a week, ${fmtPct(fast - 1, 0)} over the bar ${String(D.maxRate)} weeks a week; under the bar it slows, stops at ${fmtPct(1 - D.band, 0)} of it and drains below that (up to ${String(D.maxFade)} weeks a week), but never restarts from zero.`;
}

/** " (104 weeks before banked milestones)" when a bar is lower than the base, else "". */
const bankedNote = (eff: number, base: number, fmt: (x: number) => string): string => (eff < base ? ` (${fmt(base)} before banked milestones)` : '');

/**
 * Plain-language win condition per path; every number is read from BALANCE.victory, and with `g` the holds, the
 * Market Cap bar and the moonshot cost are the run's effective ones after banked milestones (M27 §1.1).
 */
export function victoryRule(path: VictoryPath, g?: GameState): string {
  const e = effectiveBars(g);
  const weeks = (x: number): string => `${String(x)} weeks`;
  switch (path) {
    case 'moonshot':
      return `Complete a victory moonshot (AGI, quantum or fusion) from the Moonshots lane of the Tech Tree. It costs a lot of research points${e.moonshotBank > 0 ? ` (${fmtPct(1 - e.moonshotBank, 0)} of normal after banked milestones)` : ''}, needs compute, and can fail.`;
    case 'marketCap':
      return `Be a public company worth at least ${fmtMoney(e.marketCapThreshold)}${bankedNote(e.marketCapThreshold, e.marketCapBase, fmtMoney)} for ${String(V.marketCap.holdWeeks)} weeks in a row, from era ${String(V.marketCap.minEra)}.`;
    case 'dominance':
      return `Hold at least ${fmtPct(e.dominanceShare, 0)} market share in ${String(V.dominance.segments)} segments at once for ${String(e.dominanceHold)} weeks${bankedNote(e.dominanceHold, V.dominance.holdWeeks, weeks)} (a segment under ${fmtPct(V.dominance.minSegmentFrac, 0)} of the world market does not count), from era ${String(V.dominance.minEra)}. ${dominanceClockText()}`;
    case 'legacy':
      return `Own the platforms your industry runs on: ${fmtPct(V.legacy.share, 0)} of hosted revenue, ${fmtPct(V.legacy.minThirdParty * e.thirdPartyMult, 0)} of it earned by other companies' products, and at least ${fmtMoney(V.legacy.minEcosystem * e.ecosystemMult)} a year of that third-party revenue (the Legacy ecosystem row), held ${String(e.legacyHold)} weeks${bankedNote(e.legacyHold, e.legacyHoldBase, weeks)}, from era ${String(V.legacy.minEra)}. With Vertical Integration the bars are ${fmtPct(V.legacy.integrated.share, 0)} and ${fmtPct(V.legacy.integrated.minThirdParty * e.thirdPartyMult, 0)}, and your own software on your own platforms also counts toward the ecosystem. With Vertical Integration and Walled Garden, Legacy instead asks you to hold ${fmtPct(V.legacy.closed.deviceShare, 0)} of the world's device sales while software on your devices (yours or rivals') earns ${fmtMoney(V.legacy.closed.minEcosystem * e.ecosystemMult)} a year.`;
  }
}
