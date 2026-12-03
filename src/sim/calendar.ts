// Integer-only Gregorian calendar math (no Date objects in the sim).
// Algorithms: Howard Hinnant, "chrono-Compatible Low-Level Date Algorithms". The numeric constants
// are properties of the Gregorian calendar, not tunables.

export interface CalendarDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

const DAYS_PER_WEEK = 7;
const DAYS_PER_400Y = 146_097;
const DAYS_0000_03_01_TO_1970_01_01 = 719_468;

/** Days since 1970-01-01 for a proleptic Gregorian date. */
export function daysFromCivil({ year, month, day }: CalendarDate): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * DAYS_PER_400Y + doe - DAYS_0000_03_01_TO_1970_01_01;
}

/** Proleptic Gregorian date for a day count since 1970-01-01. */
export function civilFromDays(days: number): CalendarDate {
  const z = days + DAYS_0000_03_01_TO_1970_01_01;
  const era = Math.floor(z / DAYS_PER_400Y);
  const doe = z - era * DAYS_PER_400Y;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

/** Calendar date of a tick, given the date of tick 0. */
export function dateOfTick(tick: number, epoch: CalendarDate): CalendarDate {
  return civilFromDays(daysFromCivil(epoch) + tick * DAYS_PER_WEEK);
}

/** Calendar year of a tick, given the date of tick 0. */
export function yearOfTick(tick: number, epoch: CalendarDate): number {
  return dateOfTick(tick, epoch).year;
}

/**
 * Tick of the week containing 1 January `year` (events-eras.md §3 `tickOfYear`): the last tick whose week
 * starts on or before that day. Negative for years before the epoch's week.
 */
export function tickOfYear(year: number, epoch: CalendarDate): number {
  return Math.floor((daysFromCivil({ year, month: 1, day: 1 }) - daysFromCivil(epoch)) / DAYS_PER_WEEK);
}
