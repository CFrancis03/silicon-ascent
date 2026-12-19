// Rules identity (docs/specs/leaderboard.md §5): a stable hash of everything that decides how a run plays out.
// Not a security hash: the server only uses it to pick the season and the sim bundle.
import { BALANCE, DIFFICULTY, SIM_RULES_REV } from '../../data/balance';
import { gameData } from '../../data';
import type { Balance, DeepReadonly, Difficulty, DifficultyMods, GameData } from '../types';

/** JSON with object keys sorted (arrays keep their order), so equal values always give equal text. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (typeof value !== 'object' || value === null) return value;
  const src = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(src).sort()) if (src[k] !== undefined) out[k] = sortKeys(src[k]);
  return out;
}

// Fast paths for the replay recorder (it copies and compares every action). They handle plain JSON data only:
// null, booleans, strings, finite numbers, plain arrays (no holes or undefined) and plain objects (Object.prototype,
// no toJSON, no own `__proto__`; undefined values are skipped as JSON skips them). For that data, JSON text is a
// faithful encoding (equal texts ⇔ equal values, with −0 = 0), so the results below are exactly the JSON ones.
// Anything else falls back to the JSON path itself, so the result (or the error) is always the JSON one.

/** Deeper than this, the fast paths give up and the JSON path decides. */
const MAX_FAST_DEPTH = 32;

function isPlainObject(v: object): boolean {
  return Object.getPrototypeOf(v) === Object.prototype && typeof (v as { toJSON?: unknown }).toJSON !== 'function' && !Object.hasOwn(v, '__proto__');
}

function isPlainArray(v: readonly unknown[]): boolean {
  return Object.getPrototypeOf(v) === Array.prototype && typeof (v as { toJSON?: unknown }).toJSON !== 'function';
}

/** True if `v` is plain JSON data (see above). */
function isPlain(v: unknown, depth: number): boolean {
  switch (typeof v) {
    case 'string':
    case 'boolean':
      return true;
    case 'number':
      return Number.isFinite(v);
    case 'object': {
      if (v === null) return true;
      if (depth >= MAX_FAST_DEPTH) return false;
      if (Array.isArray(v)) {
        if (!isPlainArray(v)) return false;
        for (let i = 0; i < v.length; i++) {
          const x: unknown = v[i];
          if (x === undefined || !isPlain(x, depth + 1)) return false;
        }
        return true;
      }
      if (!isPlainObject(v)) return false;
      const src = v as Record<string, unknown>;
      for (const k in src) {
        if (!Object.hasOwn(src, k)) return false;
        const x = src[k];
        if (x !== undefined && !isPlain(x, depth + 1)) return false;
      }
      return true;
    }
    default:
      return false;
  }
}

/** Copy of plain data (−0 becomes 0, undefined object values are dropped). */
function copyPlain(v: unknown): unknown {
  if (typeof v === 'number') return v === 0 ? 0 : v;
  if (typeof v !== 'object' || v === null) return v;
  if (Array.isArray(v)) {
    const out: unknown[] = new Array<unknown>(v.length);
    for (let i = 0; i < v.length; i++) out[i] = copyPlain(v[i]);
    return out;
  }
  const src = v as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(src)) {
    const x = src[k];
    if (x !== undefined) out[k] = copyPlain(x);
  }
  return out;
}

/** Structural equality of plain data (as their canonical JSON texts compare). */
function equalPlain(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return a === b;
  const arrA = Array.isArray(a);
  if (arrA !== Array.isArray(b)) return false;
  if (arrA) {
    const xa = a as unknown[];
    const xb = b as unknown[];
    if (xa.length !== xb.length) return false;
    for (let i = 0; i < xa.length; i++) if (!equalPlain(xa[i], xb[i])) return false;
    return true;
  }
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  let na = 0;
  for (const k of Object.keys(ra)) {
    const x = ra[k];
    if (x === undefined) continue;
    na += 1;
    const y = Object.hasOwn(rb, k) ? rb[k] : undefined;
    if (y === undefined || !equalPlain(x, y)) return false;
  }
  let nb = 0;
  for (const k of Object.keys(rb)) if (rb[k] !== undefined) nb += 1;
  return na === nb;
}

/** `JSON.parse(JSON.stringify(value))`, without the text round trip for plain data. */
export function jsonCopy<T>(value: T): T {
  return (isPlain(value, 0) ? copyPlain(value) : JSON.parse(JSON.stringify(value))) as T;
}

/** `canonicalJson(a) === canonicalJson(b)`, without building the texts for plain data. */
export function canonicalEqual(a: unknown, b: unknown): boolean {
  return isPlain(a, 0) && isPlain(b, 0) ? equalPlain(a, b) : canonicalJson(a) === canonicalJson(b);
}

const TWO_32 = 0x1_0000_0000;
/** Low byte of the FNV-1a 64-bit prime 0x100000001b3 (the rest is 2^40). */
const FNV_PRIME_LOW = 0x1b3;
/** 2^40 = 2^32 × 2^8: the prime's high part shifts the low word left by this many bits into the high word. */
const FNV_PRIME_SHIFT = 8;
const FNV_OFFSET_HI = 0xcbf29ce4;
const FNV_OFFSET_LO = 0x84222325;

/** FNV-1a 64-bit over UTF-16 code units, as 16 hex characters. */
export function fnv1a64hex(text: string): string {
  let hi = FNV_OFFSET_HI;
  let lo = FNV_OFFSET_LO;
  for (let i = 0; i < text.length; i++) {
    lo = (lo ^ text.charCodeAt(i)) >>> 0;
    const t = lo * FNV_PRIME_LOW;
    const carry = Math.floor(t / TWO_32);
    hi = (Math.imul(hi, FNV_PRIME_LOW) + ((lo << FNV_PRIME_SHIFT) >>> 0) + carry) >>> 0;
    lo = t >>> 0;
  }
  return hi.toString(16).padStart(8, '0') + lo.toString(16).padStart(8, '0');
}

const CACHE = new WeakMap<object, WeakMap<object, WeakMap<object, string>>>();

/**
 * Hash of { rulesRev, balance, difficulty, data } (canonical JSON). Memoized per (data, balance, difficulty)
 * object identity, so the full-content hash runs once per bundle.
 */
export function rulesHash(
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: Readonly<Record<Difficulty, DifficultyMods>> = DIFFICULTY,
  rulesRev: number = SIM_RULES_REV,
): string {
  let byBalance = CACHE.get(data);
  if (!byBalance) CACHE.set(data, (byBalance = new WeakMap()));
  let byDiff = byBalance.get(balance);
  if (!byDiff) byBalance.set(balance, (byDiff = new WeakMap()));
  const key = rulesRev === SIM_RULES_REV ? difficulty : null;
  const hit = key ? byDiff.get(key) : undefined;
  if (hit !== undefined) return hit;
  const hash = fnv1a64hex(canonicalJson({ rulesRev, balance, difficulty, data }));
  if (key) byDiff.set(key, hash);
  return hash;
}
