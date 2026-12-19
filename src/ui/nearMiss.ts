// M30 L2 near miss for the display (design-m30-a.md §1). Display only: the peak is the sim's `victory.stats.peakProgress`;
// the path named is the one closest to a win now (the peak itself does not remember which path set it).
import { BALANCE } from '../data/balance';
import { makeContext, victoryMetrics, victoryProgress } from '../sim';
import type { GameState } from '../sim';
import { nearMissPoints } from '../sim/score';
import { PATH_LABEL } from './pathLabels';
import type { VictoryPath } from '../sim';
import { fmtNum } from './format';

export interface NearMissView {
  /** Best progress reached (0..1). */
  peak: number;
  /** The path closest to a win now, and its progress now (null before any path opens). */
  closest: { path: VictoryPath; label: string; progress: number } | null;
  /** Bonus points if the run ended now (loss endings), and the most it can pay. */
  bonus: number;
  maxPts: number;
  from: number;
  /** One readable sentence. */
  text: string;
}

/** `awarded`: the points the finished run got (past tense on the score screen). */
export function nearMissView(g: GameState, awarded?: number): NearMissView {
  const V = BALANCE.victory;
  const peak = Math.min(1, Math.max(0, g.victory.stats.peakProgress ?? 0));
  const prog = victoryProgress(g);
  const moon = Math.min(1, Math.max(0, victoryMetrics(g, makeContext(g)).moonshotMetric));
  const era = g.world.era;
  let closest: NearMissView['closest'] = null;
  const consider = (path: VictoryPath, minEra: number, v: number): void => {
    if (era < minEra) return;
    if (closest === null || v > closest.progress) closest = { path, label: PATH_LABEL[path], progress: v };
  };
  consider('marketCap', V.marketCap.minEra, prog.marketCap);
  consider('dominance', V.dominance.minEra, prog.dominance);
  consider('legacy', V.legacy.minEra, prog.legacy);
  consider('moonshot', V.moonshot.minEra, moon);
  const bonus = nearMissPoints(peak, V.score);
  const c = closest as NearMissView['closest'];
  const pct = `${fmtNum(peak * 100, 0)}%`;
  const where = c ? ` (closest now: ${c.label} at ${fmtNum(c.progress * 100, 0)}%, today's figure)` : '';
  const shown = awarded ?? bonus;
  const pay = peak > V.score.nearMissFrom ? `${awarded === undefined ? 'a loss would add' : 'it added'} ${fmtNum(shown, 0)} of up to ${fmtNum(V.score.nearMissPts, 0)} near-miss points` : `the near-miss bonus starts at ${fmtNum(V.score.nearMissFrom * 100, 0)}%`;
  return { peak, closest: c, bonus, maxPts: V.score.nearMissPts, from: V.score.nearMissFrom, text: `Furthest toward a win: ${pct} of a path at your peak${where}; ${pay}.` };
}
