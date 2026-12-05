// Board periods and the daily seed (docs/specs/leaderboard.md §6). Everything is UTC.
import { CONFIG, DAY_MS, HOUR_MS } from './config';
import { hmacSha256 } from './crypto';

/** 'YYYY-MM-DD' (UTC) for an epoch-ms timestamp. */
export function utcDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Epoch ms of 00:00:00 UTC on a 'YYYY-MM-DD' date. */
export function dateStartMs(date: string): number {
  return Date.parse(`${date}T00:00:00.000Z`);
}

/**
 * ISO-8601 week label ('2026-W49') of an epoch-ms timestamp. Weeks run Monday 00:00:00 UTC up to,
 * but excluding, the next Monday; the week-year is the year of that week's Thursday.
 */
export function isoWeek(ms: number): string {
  const d = new Date(ms);
  const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const isoDay = (d.getUTCDay() + 6) % 7; // Monday = 0
  const thursday = new Date(dayStart + (3 - isoDay) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1);
  const week = Math.floor((thursday.getTime() - jan1) / DAY_MS / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

const WEEK_RE = /^(\d{4})-W(\d{2})$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isWeekLabel(s: string): boolean {
  const m = WEEK_RE.exec(s);
  return m !== null && Number(m[2]) >= 1 && Number(m[2]) <= 53;
}

export function isDateLabel(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const ms = dateStartMs(s);
  return Number.isFinite(ms) && utcDate(ms) === s;
}

/**
 * dailySeed(D) = (u32be(HMAC-SHA256(secret, "silicon-ascent:daily:" + D)[0..4]) & 0x7fffffff) || 1.
 * Always in [1, 2^31 - 1], the ranked seed range.
 */
export async function dailySeed(secret: string, date: string): Promise<number> {
  const mac = await hmacSha256(secret, `silicon-ascent:daily:${date}`);
  const u32 = ((mac[0]! << 24) | (mac[1]! << 16) | (mac[2]! << 8) | mac[3]!) >>> 0;
  return u32 & 0x7fffffff || 1;
}

export function dailyClosesAt(date: string): number {
  return dateStartMs(date) + CONFIG.dailyWindowHours * HOUR_MS;
}

/**
 * Which daily board (if any) a run received at `receivedMs` with `seed` belongs to. Checks
 * D = today and D = yesterday; the run must be received in [D 00:00, D + dailyWindowHours).
 */
export async function dailyFor(secret: string, seed: number, receivedMs: number): Promise<string | null> {
  const today = utcDate(receivedMs);
  const yesterday = utcDate(dateStartMs(today) - DAY_MS);
  for (const d of [today, yesterday]) {
    if (receivedMs >= dateStartMs(d) && receivedMs < dailyClosesAt(d) && (await dailySeed(secret, d)) === seed) {
      return d;
    }
  }
  return null;
}

/**
 * The transient per-source rate-limit key (also stored as runs.src_key while a run waits in the queue):
 * HMAC(dayKey, subject), where dayKey = HMAC(DAILY_SECRET, "silicon-ascent:ip-day:" + date) is derived per request
 * and never stored or logged. Keys can't be linked across days, and a leaked day key exposes that day only.
 *
 * This is pseudonymous, not anonymous: anyone holding DAILY_SECRET (the operator) can re-derive any day's key and
 * brute-force an IPv4 address out of a key in about 2^32 HMACs. See README "Accepted limits".
 */
export async function ipRateKey(secret: string, ip: string, nowMs: number): Promise<string> {
  const dayKey = await hmacSha256(secret, `silicon-ascent:ip-day:${utcDate(nowMs)}`);
  const mac = await hmacSha256(dayKey, `silicon-ascent:ip:${ip}`);
  let hex = '';
  for (const b of mac.subarray(0, 16)) hex += b.toString(16).padStart(2, '0');
  return hex;
}
