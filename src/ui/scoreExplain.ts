// L14 (display): how the end-of-run score was built, in plain words, with the run's own inputs.
// Pure; reads the stored breakdown (g.victory.score) and run stats, never recomputes the sim's score.
import { BALANCE } from '../data/balance';
import type { GameState } from '../sim';
import { fmtMoney } from './format';

const fmtNum = (n: number, digits = 0): string => n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export interface ScoreLine {
  key: 'outcome' | 'wealth' | 'tech' | 'market' | 'speed';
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
  const mk: Omit<ScoreLine, 'share'>[] = [
    {
      key: 'outcome',
      label: 'Outcome',
      points: sc.outcome,
      how: won
        ? `A flat ${fmtNum(S.outcomeBase.victory)} for winning, whichever path.`
        : `A flat ${fmtNum(S.outcomeBase[(reason ?? 'timeout') as keyof typeof S.outcomeBase])} for this ending (${reason ?? 'timeout'}); a victory is worth ${fmtNum(S.outcomeBase.victory)}.`,
    },
    {
      key: 'wealth',
      label: 'Wealth',
      points: sc.wealth,
      how: `${fmtNum(S.wealthPts)} x log10(1 + founder wealth / ${fmtMoney(S.wealthRef)}) with founder wealth ${fmtMoney(sc.founderWealth)} (your equity x the final company value or sale price). Each 10x in wealth adds ${fmtNum(S.wealthPts)} points, so the first billions matter far more than the next.`,
    },
    {
      key: 'tech',
      label: 'Technology',
      points: sc.tech,
      how: `${String(S.perTech)} per technology (${String(g.research.purchasedCount)}) plus ${String(S.perMoonshot)} per moonshot (${String(st.moonshotsCompleted)}).`,
    },
    {
      key: 'market',
      label: 'Market',
      points: sc.market,
      how: `${String(S.perSegmentYearLed)} per segment-year led (${fmtNum(st.segmentWeeksLed / weeksPerYear, 1)} so far) plus ${fmtNum(S.legacyPeakPts)} x your peak platform share (${fmtNum(st.peakLegacyShare * 100, 0)}%), capped at ${fmtNum(S.marketCap)}.`,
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
  const lines: ScoreLine[] = mk.map((l) => ({ ...l, share: sc.subtotal > 0 ? l.points / sc.subtotal : 0 }));
  const biggest = lines.reduce<ScoreLine | null>((b, l) => (b === null || l.points > b.points ? l : b), null);
  return {
    lines,
    subtotal: sc.subtotal,
    multiplier: sc.difficultyMult,
    total: sc.total,
    biggest,
    summary: `The five parts add up to ${fmtNum(sc.subtotal)}, then the ${g.difficulty} difficulty multiplier of x${sc.difficultyMult.toFixed(2)} gives ${fmtNum(sc.total)}. Legacy points are the final score divided by ${fmtNum(S.scorePerLegacyPoint)}, scaled by the scenario.`,
  };
}
