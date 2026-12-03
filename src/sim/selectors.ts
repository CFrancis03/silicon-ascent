// Pure read-only derivations of GameState for the UI and bots. Never mutate; never draw randomness.
import { BALANCE } from '../data/balance';
import { dateOfTick } from './calendar';
import type { CalendarDate } from './calendar';
import type { GameState } from './types';

export type { CalendarDate };

type TimeConfig = Pick<typeof BALANCE.time, 'epoch' | 'endTick'>;

const MONTH_ABBREVIATIONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTHS_PER_QUARTER = 3;

export function tickToDate(tick: number, time: TimeConfig = BALANCE.time): CalendarDate {
  return dateOfTick(tick, time.epoch);
}

export function currentDate(state: GameState, time: TimeConfig = BALANCE.time): CalendarDate {
  return tickToDate(state.tick, time);
}

/** ISO-style `YYYY-MM-DD`. */
export function formatDate(tick: number, time: TimeConfig = BALANCE.time): string {
  const { year, month, day } = tickToDate(tick, time);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** e.g. `Jan 1978`. */
export function formatMonthYear(tick: number, time: TimeConfig = BALANCE.time): string {
  const { year, month } = tickToDate(tick, time);
  return `${MONTH_ABBREVIATIONS[month - 1] ?? '???'} ${year}`;
}

/** Calendar quarter (1..4) the tick's Monday falls in. */
export function quarterOf(tick: number, time: TimeConfig = BALANCE.time): { year: number; quarter: number } {
  const { year, month } = tickToDate(tick, time);
  return { year, quarter: Math.floor((month - 1) / MONTHS_PER_QUARTER) + 1 };
}

export function weeksRemaining(state: GameState, time: TimeConfig = BALANCE.time): number {
  return Math.max(0, time.endTick - state.tick);
}

export function isGameOver(state: GameState): boolean {
  return state.status !== 'running';
}
