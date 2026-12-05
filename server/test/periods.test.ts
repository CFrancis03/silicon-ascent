// Periods and the daily seed (§6, §13.10).
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { hmacSha256 } from '../src/crypto';
import { dailyClosesAt, dailyFor, dailySeed, isDateLabel, isWeekLabel, isoWeek, utcDate } from '../src/periods';
import { body, get, makeHarness, SECRET, T0 } from './harness';

describe('isoWeek (UTC)', () => {
  it('Sunday 23:59:59.999 UTC is week N, Monday 00:00:00 UTC is N+1', () => {
    expect(isoWeek(Date.UTC(2026, 11, 6, 23, 59, 59, 999))).toBe('2026-W49');
    expect(isoWeek(Date.UTC(2026, 11, 7, 0, 0, 0, 0))).toBe('2026-W50');
    expect(isoWeek(Date.UTC(2026, 10, 30, 0, 0, 0, 0))).toBe('2026-W49'); // Monday that starts W49
    expect(isoWeek(Date.UTC(2026, 10, 29, 23, 59, 59, 999))).toBe('2026-W48');
  });

  it('handles ISO week-years at year boundaries', () => {
    expect(isoWeek(Date.UTC(2020, 11, 31))).toBe('2020-W53');
    expect(isoWeek(Date.UTC(2021, 0, 3))).toBe('2020-W53');
    expect(isoWeek(Date.UTC(2021, 0, 4))).toBe('2021-W01');
    expect(isoWeek(Date.UTC(2024, 11, 30))).toBe('2025-W01');
    expect(isoWeek(Date.UTC(2026, 0, 1))).toBe('2026-W01');
    expect(isoWeek(Date.UTC(2027, 0, 1))).toBe('2026-W53');
  });

  it('labels validate', () => {
    expect(isWeekLabel('2026-W49')).toBe(true);
    expect(isWeekLabel('2026-W00')).toBe(false);
    expect(isWeekLabel('2026-49')).toBe(false);
    expect(isDateLabel('2026-12-05')).toBe(true);
    expect(isDateLabel('2026-02-30')).toBe(false);
    expect(isDateLabel('2026-13-40')).toBe(false);
  });
});

describe('dailySeed', () => {
  it('is stable for a fixed secret and date, and matches the spec formula', async () => {
    const a = await dailySeed('secret-1', '2026-12-05');
    expect(await dailySeed('secret-1', '2026-12-05')).toBe(a);
    const mac = await hmacSha256('secret-1', 'silicon-ascent:daily:2026-12-05');
    const u32 = new DataView(mac.buffer, mac.byteOffset).getUint32(0, false);
    expect(a).toBe(u32 & 0x7fffffff || 1);
  });

  it('differs by date and by secret', async () => {
    expect(await dailySeed('secret-1', '2026-12-05')).not.toBe(await dailySeed('secret-1', '2026-12-06'));
    expect(await dailySeed('secret-1', '2026-12-05')).not.toBe(await dailySeed('secret-2', '2026-12-05'));
  });

  it('is never 0 and always a valid ranked seed in [1, 2^31 - 1]', async () => {
    for (let i = 0; i < 400; i++) {
      const s = await dailySeed(`s${i}`, utcDate(T0 + i * 86_400_000));
      expect(Number.isSafeInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(1);
      expect(s).toBeLessThanOrEqual(0x7fffffff);
    }
  });
});

describe('dailyFor', () => {
  it("matches today's and yesterday's seeds within the window only", async () => {
    const d = '2026-12-05';
    const seed = await dailySeed(SECRET, d);
    expect(await dailyFor(SECRET, seed, Date.UTC(2026, 11, 5, 0, 0, 0))).toBe(d);
    expect(await dailyFor(SECRET, seed, Date.UTC(2026, 11, 6, 23, 59, 59, 999))).toBe(d);
    expect(await dailyFor(SECRET, seed, Date.UTC(2026, 11, 7, 0, 0, 1))).toBeNull();
    expect(await dailyFor(SECRET, seed, Date.UTC(2026, 11, 4, 23, 59, 59))).toBeNull(); // before it was revealed
    expect(await dailyFor(SECRET, seed === 1 ? 2 : 1, Date.UTC(2026, 11, 5, 12))).toBeNull();
  });

  it(`closesAt is D + ${CONFIG.dailyWindowHours} h`, () => {
    expect(dailyClosesAt('2026-12-05')).toBe(Date.UTC(2026, 11, 7));
  });
});

describe('GET /daily', () => {
  it("returns { date, seed, closesAt } for today's UTC date from the secret", async () => {
    const h = makeHarness();
    h.clock.now = Date.UTC(2026, 11, 5, 23, 59, 59);
    const res = await h.fetch(get('/daily'));
    expect(res.status).toBe(200);
    expect(await body(res)).toEqual({
      date: '2026-12-05',
      seed: await dailySeed(SECRET, '2026-12-05'),
      closesAt: Date.UTC(2026, 11, 7),
    });
    h.clock.now = Date.UTC(2026, 11, 6, 0, 0, 0);
    expect((await body<{ date: string }>(await h.fetch(get('/daily')))).date).toBe('2026-12-06');
  });
});
