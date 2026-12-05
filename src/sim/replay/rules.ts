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
