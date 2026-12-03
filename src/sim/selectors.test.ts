import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { createGame } from './index';
import { TEST_DATA } from './test-utils';
import {
  currentDate,
  formatDate,
  formatMonthYear,
  isGameOver,
  quarterOf,
  tickToDate,
  weeksRemaining,
} from './selectors';

const MS_PER_DAY = 86_400_000;

describe('calendar', () => {
  it('tick 0 is Monday 1978-01-02 and the end tick is 2045-01-02', () => {
    expect(tickToDate(0)).toEqual({ year: 1978, month: 1, day: 2 });
    expect(tickToDate(1)).toEqual({ year: 1978, month: 1, day: 9 });
    expect(tickToDate(BALANCE.time.endTick)).toEqual({ year: 2045, month: 1, day: 2 });
  });

  it('matches the proleptic Gregorian calendar for every tick of a run (leap years included)', () => {
    const { year, month, day } = BALANCE.time.epoch;
    const epochMs = Date.UTC(year, month - 1, day);
    for (let t = 0; t <= BALANCE.time.endTick; t++) {
      const d = tickToDate(t);
      expect(Date.UTC(d.year, d.month - 1, d.day)).toBe(epochMs + t * 7 * MS_PER_DAY);
    }
  });

  it('formats dates and quarters', () => {
    expect(formatDate(0)).toBe('1978-01-02');
    expect(formatMonthYear(0)).toBe('Jan 1978');
    expect(quarterOf(0)).toEqual({ year: 1978, quarter: 1 });
    expect(tickToDate(13)).toEqual({ year: 1978, month: 4, day: 3 });
    expect(quarterOf(13)).toEqual({ year: 1978, quarter: 2 });
    expect(formatMonthYear(BALANCE.time.endTick - 1)).toBe('Dec 2044');
  });
});

describe('state selectors', () => {
  it('reports date, remaining weeks and game-over status', () => {
    const s = createGame({ seed: 1, difficulty: 'hard' }, TEST_DATA);
    expect(currentDate(s)).toEqual({ year: 1978, month: 1, day: 2 });
    expect(weeksRemaining(s)).toBe(BALANCE.time.endTick);
    expect(isGameOver(s)).toBe(false);
    expect(isGameOver({ ...s, status: 'won' })).toBe(true);
  });
});
