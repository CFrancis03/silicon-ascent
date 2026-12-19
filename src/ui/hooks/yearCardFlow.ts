// M37 year card trigger (hooks-m37.md §3.1, lead decision 4): pure, so the flow is testable without React.
import { ALERTS, BALANCE } from '../../data/balance';
import { latestYearEnd } from '../../sim';
import type { GameState } from '../../sim';
import type { YearCardMode } from '../prefs';

/**
 * The year end T whose card a played step from `prev` to `next` should show, or null: the step must be one played
 * week (same seed, tick + 1) onto a year end, the run still going, at least minWeeks of the year played, the setting
 * on (every 5 years: year numbers 5, 10, ...), and no tutorial step open.
 */
export function yearCardDue(prev: GameState, next: GameState, mode: YearCardMode, tutorialOpen: boolean, k = ALERTS.hooks.year): number | null {
  if (mode === 'off' || tutorialOpen) return null;
  if (prev.seed !== next.seed || next.tick !== prev.tick + 1) return null;
  const wpy = BALANCE.time.weeksPerYear;
  if (next.tick % wpy !== 0 || next.status !== 'running') return null;
  const T = latestYearEnd(next, k);
  if (T === null || T !== next.tick) return null;
  if (mode === 'every5' && Math.ceil((T - next.meta.startTick) / wpy) % 5 !== 0) return null;
  return T;
}
