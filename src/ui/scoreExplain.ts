// L14 (display): how the end-of-run score was built, in plain words, with the run's own inputs.
// Pure; reads the stored breakdown (g.victory.score) and run stats, never recomputes the sim's score.
import { BALANCE } from '../data/balance';
import { exitPointsText } from '../sim';
import type { GameState } from '../sim';
import { fmtMoney } from './format';

const fmtNum = (n: number, digits = 0): string => n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export interface ScoreLine {
  key: 'outcome' | 'wealth' | 'tech' | 'market' | 'speed' | 'nearMiss' | 'cap';
  label: string;
  points: number;
  /** Share of the subtotal, 0..1. */
  share: number;
  /** How the points were computed, with this run's numbers. */
  how: string;
}

export interface ScoreExplanation {
  lines: ScoreLine[];
  subtotal: number;
  multiplier: number;
  total: number;
  /** The component that gave the most points. */
  biggest: ScoreLine | null;
  /** One paragraph on how the pieces combine. */
  summary: string;
}

export function scoreExplain(g: GameState): ScoreExplanation | null {
  const sc = g.victory.score;
  const o = g.outcome;
  if (!sc || !o) return null;
  const S = BALANCE.victory.score;
  const st = g.victory.stats;
  const won = o.kind === 'victory';
  const reason = o.kind === 'defeat' ? o.reason : null;
  const weeksPerYear = BALANCE.time.weeksPerYear;
  const yearsLeft = Math.max(0, (BALANCE.time.endTick - o.tick) / weeksPerYear);
  // M28 C11: a loss counts wealth, tech and market at lossWeight and is capped at lossCap (older breakdowns: 1, 0, 0).
  const weight = sc.weight ?? 1;
  const nearMiss = sc.nearMiss ?? 0;
  const capped = sc.capped ?? 0;
  const halfNote = weight !== 1 ? ` Counted at ${fmtNum(weight * 100)}% for a loss: ${fmtNum(weight * 100)}% of ` : '';
  const weighted = (raw: number): number => raw * weight;
  const counted = (raw: number): string => (weight !== 1 ? `${halfNote}${fmtNum(raw)} = ${fmtNum(weighted(raw))}.` : '');
  const ending = reason ?? 'timeout';
  // M39 A: a sale's or firing's outcome points scale with the company's real growth (null for other endings).
  const exitLine = reason !== null ? exitPointsText(sc, reason, BALANCE) : null;
  const mk: Omit<ScoreLine, 'share'>[] = [
    {
      key: 'outcome',
      label: 'Outcome',
      points: sc.outcome,
      how: won
        ? `A flat ${fmtNum(S.outcomeBase.victory)} for winning, whichever path.`
        : exitLine !== null
          ? `${exitLine} A sale or a firing earns its outcome points in proportion to the real (inflation-adjusted) value you built; a victory is worth ${fmtNum(S.outcomeBase.victory)}.`
          : `A flat ${fmtNum(S.outcomeBase[ending as keyof typeof S.outcomeBase])} for this ending (${ending}); a victory is worth ${fmtNum(S.outcomeBase.victory)}.`,
    },
    {
      key: 'wealth',
      label: 'Wealth',
      points: weighted(sc.wealth),
      how: `${fmtNum(S.wealthPts)} x log10(1 + founder wealth / ${fmtMoney(S.wealthRef)}) with founder wealth ${fmtMoney(sc.founderWealth)} (your equity x the final company value or sale price${reason === 'retired' ? ', at calm markets: no boom or sentiment premium' : ''}). Each 10x in wealth adds ${fmtNum(S.wealthPts)} points, so the first billions matter far more than the next.${counted(sc.wealth)}`,
    },
    {
      key: 'tech',
      label: 'Technology',
      points: weighted(sc.tech),
      how: `${String(S.perTech)} per technology (${String(g.research.purchasedCount)}) plus ${String(S.perMoonshot)} per moonshot (${String(st.moonshotsCompleted)}).${counted(sc.tech)}`,
    },
    {
      key: 'market',
      label: 'Market',
      points: weighted(sc.market),
      how: `${String(S.perSegmentYearLed)} per segment-year led (${fmtNum(st.segmentWeeksLed / weeksPerYear, 1)} so far) plus ${fmtNum(S.legacyPeakPts)} x your peak platform share (${fmtNum(st.peakLegacyShare * 100, 0)}%), capped at ${fmtNum(S.marketCap)}.${counted(sc.market)}`,
    },
    {
      key: 'speed',
      label: 'Speed',
      points: sc.speed,
      how: won
        ? `${String(S.perYearEarly)} per year left when you won (${fmtNum(yearsLeft, 1)} years before the end).`
        : 'Only a victory earns a speed bonus.',
    },
  ];
  if (!won && (reason === 'timeout' || reason === 'retired')) {
    mk.push({
      key: 'nearMiss',
      label: 'Near miss',
      points: nearMiss,
      how: `Up to ${fmtNum(S.nearMissPts)} for the furthest you got toward a win: your best victory bar reached ${fmtNum(st.peakProgress * 100, 0)}% (points start at ${fmtNum(S.nearMissFrom * 100, 0)}%).`,
    });
  }
  if (capped > 0) {
    mk.push({
      key: 'cap',
      label: 'Loss cap',
      points: -capped,
      how: `A loss scores at most ${fmtNum(S.lossCap)} before the difficulty multiplier, so any win (at least ${fmtNum(S.outcomeBase.victory)}) beats any loss.`,
    });
  }
  const lines: ScoreLine[] = mk.map((l) => ({ ...l, share: sc.subtotal > 0 ? l.points / sc.subtotal : 0 }));
  const biggest = lines.reduce<ScoreLine | null>((b, l) => (b === null || l.points > b.points ? l : b), null);
  return {
    lines,
    subtotal: sc.subtotal,
    multiplier: sc.difficultyMult,
    total: sc.total,
    biggest,
    summary: `The parts add up to ${fmtNum(sc.subtotal)}, then the ${g.difficulty} difficulty multiplier of x${sc.difficultyMult.toFixed(2)} gives ${fmtNum(sc.total)}. Legacy points are the final score divided by ${fmtNum(S.scorePerLegacyPoint)}, scaled by the scenario.`,
  };
}
