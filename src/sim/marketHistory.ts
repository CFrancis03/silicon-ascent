// history.market (M11): per-segment weekly owner shares, segment size and the player's segment revenue, kept
// compact so a full run's save stays small. Every series is an integer series (HistorySeries) split in two: the
// last `recentWeeks` samples (`recent`) and everything older (`old`, only ticks divisible by `olderEveryWeeks`).
// Both parts are strings of deltas, each zigzag-mapped to a non-negative integer and written little-endian in
// 5-bit base64url digits (A–f end a number, g–_ continue it), so a small change costs one character.
// Recording a tick appends to `recent` and drops/moves its first value: O(1) string work per series.
import type { Balance, DeepReadonly, GameState, HistorySeries, MarketHistory, MarketSegmentHistory } from './types';

export type MarketHistoryBalance = DeepReadonly<Balance['history']['market']>;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** Values per digit; digits ≥ DIGIT_BITS mean "more digits follow". */
const DIGIT_BITS = 32;
const DIGIT_OF = new Map<string, number>([...ALPHABET].map((c, i) => [c, i]));
const ENCODED_RE = /^[A-Za-z0-9_-]*$/;
/** The encoding of a zero delta. */
const ZERO_DIGIT = 'A';

/** Signed integer → non-negative (0, −1, 1, −2 … → 0, 1, 2, 3 …), without 32-bit bit ops. */
function zigzag(v: number): number {
  return v >= 0 ? 2 * v : -2 * v - 1;
}

function unzigzag(z: number): number {
  return z % 2 === 0 ? z / 2 : -(z + 1) / 2;
}

/** One integer as base64url varint digits. */
export function encodeInt(v: number): string {
  let z = zigzag(v);
  let out = '';
  while (z >= DIGIT_BITS) {
    out += ALPHABET[DIGIT_BITS + (z % DIGIT_BITS)] as string;
    z = Math.floor(z / DIGIT_BITS);
  }
  return out + (ALPHABET[z] as string);
}

/** Encodes integers as deltas from `base` (the inverse of decodeDeltas). */
export function encodeDeltas(values: readonly number[], base = 0): string {
  let out = '';
  let prev = base;
  for (const v of values) {
    out += encodeInt(v - prev);
    prev = v;
  }
  return out;
}

/** Decodes a delta string; null if it is malformed (bad char, or a number cut off mid-digits). */
export function decodeDeltas(s: string, base = 0): number[] | null {
  if (!ENCODED_RE.test(s)) return null;
  const out: number[] = [];
  let prev = base;
  let z = 0;
  let mult = 1;
  for (const c of s) {
    const d = DIGIT_OF.get(c) as number;
    if (d >= DIGIT_BITS) {
      z += (d - DIGIT_BITS) * mult;
      mult *= DIGIT_BITS;
      continue;
    }
    z += d * mult;
    prev += unzigzag(z);
    out.push(prev);
    z = 0;
    mult = 1;
  }
  return mult === 1 ? out : null;
}

/**
 * Digit value by char code; NaN for other ASCII codes and undefined past 127, which behave in the arithmetic below
 * exactly as the `undefined` of a failed Map lookup did (callers pass well-formed strings anyway).
 */
const DIGIT_AT: Float64Array = (() => {
  const t = new Float64Array(128).fill(Number.NaN);
  for (let i = 0; i < ALPHABET.length; i++) t[ALPHABET.charCodeAt(i)] = i;
  return t;
})();

/** Results of the last `firstDelta` call (module scratch: it runs for every series every week). */
let firstDeltaValue = 0;
let firstDeltaChars = 0;

/** The first delta of a (well-formed, non-empty) delta string and how many characters it takes. */
function firstDelta(s: string): void {
  let z = 0;
  let mult = 1;
  for (let i = 0; i < s.length; i++) {
    const d = DIGIT_AT[s.charCodeAt(i)] as number;
    if (d < DIGIT_BITS) {
      firstDeltaValue = unzigzag(z + d * mult);
      firstDeltaChars = i + 1;
      return;
    }
    z += (d - DIGIT_BITS) * mult;
    mult *= DIGIT_BITS;
  }
  firstDeltaValue = 0;
  firstDeltaChars = s.length;
}

export function emptySeries(): HistorySeries {
  return { old: '', oldLast: 0, recent: '', recentBase: 0, last: 0 };
}

export function emptyMarketHistory(): MarketHistory {
  return { oldCount: 0, recentCount: 0, ticks: emptySeries(), segments: {} };
}

/** A series of `oldCount` + `recentCount` zeros (an owner or segment first seen now). */
function zeroSeries(oldCount: number, recentCount: number): HistorySeries {
  return { old: ZERO_DIGIT.repeat(oldCount), oldLast: 0, recent: ZERO_DIGIT.repeat(recentCount), recentBase: 0, last: 0 };
}

/**
 * Appends `value`, then removes the first `keepOld.length` recent values, moving the i-th into `old` where
 * `keepOld[i]` is true. Every series of one history drops (and keeps) in step with its ticks.
 */
function pushSeries(s: HistorySeries, value: number, keepOld: readonly boolean[]): HistorySeries {
  let recent = s.recent + encodeInt(value - s.last);
  let recentBase = s.recentBase;
  let old = s.old;
  let oldLast = s.oldLast;
  for (const keep of keepOld) {
    firstDelta(recent);
    recentBase += firstDeltaValue;
    recent = recent.slice(firstDeltaChars);
    if (keep) {
      old += encodeInt(recentBase - oldLast);
      oldLast = recentBase;
    }
  }
  return { old, oldLast, recent, recentBase, last: value };
}

/** Share 0..1 → stored integer. */
export function encodeShare(share: number, H: MarketHistoryBalance): number {
  return Math.round(share * H.shareScale);
}

export function decodeShare(q: number, H: MarketHistoryBalance): number {
  return q / H.shareScale;
}

/** $ → stored integer: 0 below $1, else round(moneyLogScale × log10($)) + 1. */
export function encodeMoney(x: number, H: MarketHistoryBalance): number {
  return x >= 1 ? Math.round(H.moneyLogScale * Math.log10(x)) + 1 : 0;
}

export function decodeMoney(q: number, H: MarketHistoryBalance): number {
  return q <= 0 ? 0 : 10 ** ((q - 1) / H.moneyLogScale);
}

/**
 * Appends this tick's sample (history system, after the market ran): for every segment its size, the player's
 * revenue there and every owner's revenue-share EMA. Owners and segments seen for the first time get zeros for
 * the earlier samples; ones no longer present record 0. Once more than recentWeeks samples are recent, the
 * oldest moves to `old` if its tick is divisible by olderEveryWeeks, else it is dropped.
 */
export function recordMarketHistory(state: GameState, H: MarketHistoryBalance): MarketHistory {
  const prev = state.history.market;
  // The oldest recent samples past recentWeeks leave `recent` (normally one per tick once full): kept in `old`
  // when their tick is on the olderEveryWeeks grid.
  const keepOld: boolean[] = [];
  let tickRecent = prev.ticks.recent + encodeInt(state.tick - prev.ticks.last);
  let tick = prev.ticks.recentBase;
  for (let i = prev.recentCount + 1 - H.recentWeeks; i > 0; i--) {
    firstDelta(tickRecent);
    tick += firstDeltaValue;
    tickRecent = tickRecent.slice(firstDeltaChars);
    keepOld.push(tick % H.olderEveryWeeks === 0);
  }
  let kept = 0;
  for (const k of keepOld) if (k) kept += 1;
  const push = (s: HistorySeries, v: number): HistorySeries => pushSeries(s, v, keepOld);

  const mkt = state.market;
  const segments: Record<string, MarketSegmentHistory> = {};
  const segIds = Object.keys(prev.segments);
  for (const id in mkt.segments) if (prev.segments[id] === undefined) segIds.push(id);
  for (const id of segIds) {
    const old = prev.segments[id] ?? {
      size: zeroSeries(prev.oldCount, prev.recentCount),
      revenue: zeroSeries(prev.oldCount, prev.recentCount),
      shares: {},
    };
    const now = mkt.segmentShares[id] ?? {};
    const shares: Record<string, HistorySeries> = {};
    for (const owner in old.shares) shares[owner] = push(old.shares[owner] as HistorySeries, encodeShare(now[owner] ?? 0, H));
    for (const owner in now) {
      if (shares[owner] !== undefined) continue;
      const q = encodeShare(now[owner] as number, H);
      if (q > 0) shares[owner] = push(zeroSeries(prev.oldCount, prev.recentCount), q);
    }
    segments[id] = {
      size: push(old.size, encodeMoney(mkt.segments[id]?.size ?? 0, H)),
      revenue: push(old.revenue, encodeMoney(mkt.playerSegmentRevenue[id] ?? 0, H)),
      shares,
    };
  }
  return {
    oldCount: prev.oldCount + kept,
    recentCount: prev.recentCount + 1 - keepOld.length,
    ticks: push(prev.ticks, state.tick),
    segments,
  };
}

/** A decoded series (old part then recent), or null if malformed or not `oldCount` + `recentCount` long. */
function decodeSeries(s: HistorySeries, oldCount: number, recentCount: number): number[] | null {
  const old = decodeDeltas(s.old);
  const recent = decodeDeltas(s.recent, s.recentBase);
  if (old === null || recent === null || old.length !== oldCount || recent.length !== recentCount) return null;
  return old.concat(recent);
}

/** One segment's market history, decoded for charts. Every array is aligned with `ticks`, oldest first. */
export interface MarketHistorySeries {
  segmentId: string;
  /**
   * The week of each sample (state.tick while simulated, so the newest is game.tick − 1): every olderEveryWeeks
   * weeks for the older part, then weekly for the last recentWeeks.
   */
  ticks: number[];
  /** Segment size, annual $ (stored to ≈0.23%). */
  size: number[];
  /** The player's product revenue attributed to the segment, $/week (≈0.23%). */
  playerRevenue: number[];
  /** Owner id ('player' or a rival id) → revenue-share EMA 0..1 (0.1% steps). Owners that never had a share are absent. */
  shares: Record<string, number[]>;
}

/** Decoded history of one segment (null if the segment has none, or the stored history is inconsistent). */
export function decodeMarketSegment(history: MarketHistory, segmentId: string, H: MarketHistoryBalance): MarketHistorySeries | null {
  const seg = history.segments[segmentId];
  if (!seg) return null;
  const { oldCount, recentCount } = history;
  const ticks = decodeSeries(history.ticks, oldCount, recentCount);
  const size = decodeSeries(seg.size, oldCount, recentCount);
  const revenue = decodeSeries(seg.revenue, oldCount, recentCount);
  if (!ticks || !size || !revenue) return null;
  const shares: Record<string, number[]> = {};
  for (const owner in seg.shares) {
    const q = decodeSeries(seg.shares[owner] as HistorySeries, oldCount, recentCount);
    if (!q) return null;
    shares[owner] = q.map((v) => decodeShare(v, H));
  }
  return {
    segmentId,
    ticks,
    size: size.map((v) => decodeMoney(v, H)),
    playerRevenue: revenue.map((v) => decodeMoney(v, H)),
    shares,
  };
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Why a stored history.market is malformed (the path of the first bad field, relative to history.market; '' for
 * the slice itself), or null if it is consistent: every series well-formed, holding `oldCount` old and
 * `recentCount` recent values, with `oldLast` and `last` matching them.
 */
export function marketHistoryError(v: unknown): string | null {
  if (!isObj(v)) return '';
  if (!isInt(v.oldCount) || v.oldCount < 0) return 'oldCount';
  if (!isInt(v.recentCount) || v.recentCount < 0) return 'recentCount';
  const { oldCount, recentCount } = v;
  const series = (s: unknown): boolean => {
    if (!isObj(s) || typeof s.old !== 'string' || typeof s.recent !== 'string') return false;
    if (!isInt(s.oldLast) || !isInt(s.recentBase) || !isInt(s.last)) return false;
    const old = decodeDeltas(s.old);
    const recent = decodeDeltas(s.recent, s.recentBase);
    if (old === null || recent === null || old.length !== oldCount || recent.length !== recentCount) return false;
    return (old.at(-1) ?? 0) === s.oldLast && (recent.at(-1) ?? s.recentBase) === s.last;
  };
  if (!series(v.ticks)) return 'ticks';
  if (!isObj(v.segments)) return 'segments';
  for (const id in v.segments) {
    const seg = v.segments[id];
    const where = `segments.${id}`;
    if (!isObj(seg)) return where;
    if (!series(seg.size)) return `${where}.size`;
    if (!series(seg.revenue)) return `${where}.revenue`;
    if (!isObj(seg.shares)) return `${where}.shares`;
    for (const owner in seg.shares) if (!series(seg.shares[owner])) return `${where}.shares.${owner}`;
  }
  return null;
}
