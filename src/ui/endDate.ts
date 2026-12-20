// The run's end date and what finishes after it (M24 F9). Display only: BALANCE.time.endTick is a sim rule, read here.
import { BALANCE } from '../data/balance';
import { formatMonthYear } from '../sim';
import { fmtWeeks } from './format';

const W = BALANCE.time.weeksPerYear;

/** The run's end month; `end` = the run's end tick (M39 G: a weekly sprint's deadline), default 2045. */
export function runEndLabel(end: number = BALANCE.time.endTick): string {
  return formatMonthYear(end);
}

/** "Run ends Jan 2045 (9.5 yr left)". */
export function runEndText(tick: number, end: number = BALANCE.time.endTick): string {
  const left = Math.max(0, end - tick);
  return `Run ends ${runEndLabel(end)} (${left >= 2 * W ? `${(left / W).toFixed(1)} yr` : fmtWeeks(left)} left)`;
}

/** Whether something that takes `weeks` from `tick` would finish after the run ends. */
export function finishesAfterEnd(tick: number, weeks: number | null): boolean {
  return weeks !== null && tick + weeks > BALANCE.time.endTick;
}

/** " (finishes after the run ends)" or "". */
export function afterEndNote(tick: number, weeks: number | null): string {
  return finishesAfterEnd(tick, weeks) ? ' (finishes after the run ends)' : '';
}

const HOLD_WEEKS: Partial<Record<string, number>> = {
  marketCap: BALANCE.victory.marketCap.holdWeeks,
  dominance: BALANCE.victory.dominance.holdWeeks,
  legacy: BALANCE.victory.legacy.holdWeeks,
};

/**
 * A hold that would finish after the run ends, with the reason (null when it fits). `effectiveHold` is the hold after
 * the milestone bank (VictoryPathView.holdWeeks); without it the BALANCE hold applies.
 */
export function holdLate(path: string, tick: number, blocker: string | null, effectiveHold?: number): string | null {
  const base = HOLD_WEEKS[path];
  if (base === undefined) return null;
  const hold = effectiveHold !== undefined && effectiveHold > 0 ? effectiveHold : base;
  const m = /Held (\d+) of (\d+) weeks/.exec(blocker ?? '');
  const left = m ? Number(m[2]) - Number(m[1]) : hold;
  if (!finishesAfterEnd(tick, left)) return null;
  return m
    ? `The hold still needs ${String(left)} weeks and finishes after the run ends.`
    : `Even if its conditions were met today, the ${String(hold)}-week hold finishes after the run ends.`;
}

