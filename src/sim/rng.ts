// Seeded PRNG for the simulation. Every random draw in the game goes through an Rng built from
// `state.rng`; nothing else in src/sim may produce randomness.
//
// Generator: sfc32 (Small Fast Counting, 128-bit state, passes PractRand/BigCrush), seeded via
// splitmix32. Algorithm constants below are part of the published algorithms, not tunables.

/** Four uint32 words. Lives in `GameState.rng` and round-trips through JSON. */
export type RngState = [number, number, number, number];

export interface Rng {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform integer in [lo, hi], both inclusive. */
  int(lo: number, hi: number): number;
  /** True with probability p (p <= 0 never, p >= 1 always). Always consumes exactly one draw. */
  chance(p: number): boolean;
  /** Uniformly chosen element. Throws on an empty array. */
  pick<T>(items: readonly T[]): T;
  /** Element chosen with probability proportional to weightFn(item, index) (weights must be finite and >= 0). */
  weighted<T>(items: readonly T[], weightFn: (item: T, index: number) => number): T;
  /** Normally distributed float (Box–Muller; consumes two draws). */
  normal(mean: number, sd: number): number;
  /** New array with the items in random order (Fisher–Yates). Does not mutate the input. */
  shuffle<T>(items: readonly T[]): T[];
  /** Snapshot of the internal state, to write back into `GameState.rng`. */
  getState(): RngState;
}

const UINT32_RANGE = 4294967296; // 2^32
const SPLITMIX_GOLDEN = 0x9e3779b9;
const SPLITMIX_MUL_1 = 0x21f0aaad;
const SPLITMIX_MUL_2 = 0x735a2d97;
const HI_WORD_SALT = 0x5bd1e995;
/** sfc32 authors recommend discarding the first outputs after seeding. */
const WARMUP_ROUNDS = 12;
const TWO_PI = 2 * Math.PI;

function splitmix32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + SPLITMIX_GOLDEN) | 0;
    let t = a ^ (a >>> 16);
    t = Math.imul(t, SPLITMIX_MUL_1);
    t ^= t >>> 15;
    t = Math.imul(t, SPLITMIX_MUL_2);
    t ^= t >>> 15;
    return t >>> 0;
  };
}

function isUint32(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < UINT32_RANGE;
}

export function isRngState(value: unknown): value is RngState {
  return Array.isArray(value) && value.length === 4 && isUint32(value[0]) && isUint32(value[1]) && isUint32(value[2]) && isUint32(value[3]);
}

/** Derives a well-mixed initial state from any safe integer seed (negative and > 2^32 included). */
export function seedRngState(seed: number): RngState {
  if (!Number.isSafeInteger(seed)) throw new Error(`RNG seed must be a safe integer, got ${String(seed)}`);
  const lo = seed >>> 0;
  const hi = Math.floor(seed / UINT32_RANGE) >>> 0;
  const smLo = splitmix32(lo);
  const smHi = splitmix32(hi ^ HI_WORD_SALT);
  const state: RngState = [
    (smLo() ^ smHi()) >>> 0,
    (smLo() ^ smHi()) >>> 0,
    (smLo() ^ smHi()) >>> 0,
    (smLo() ^ smHi()) >>> 0,
  ];
  const rng = createRng(state);
  for (let i = 0; i < WARMUP_ROUNDS; i++) rng.next();
  return rng.getState();
}

/** sfc32 rounds run after each absorbed UTF-16 code unit in `keyedRngState`. */
const ABSORB_ROUNDS = 2;

/**
 * A new state derived from `base` and a text key: every UTF-16 code unit of the key (then its length) is XORed
 * into the first word and the sfc32 round function (a bijection on the 128-bit state) is run ABSORB_ROUNDS times,
 * then WARMUP_ROUNDS more. All 128 bits of `base` and every character of the key reach the result, so equal
 * outputs from different keys need a 128-bit collision. Not a cryptographic hash: it only has to make streams
 * for different keys unrelated. Used for the per-player stream of ranked runs (leaderboard.md §2.2).
 */
export function keyedRngState(base: RngState, key: string): RngState {
  let state: RngState = [...base];
  const absorb = (unit: number, rounds: number): void => {
    state = [(state[0] ^ unit) >>> 0, state[1], state[2], state[3]];
    const rng = createRng(state);
    for (let r = 0; r < rounds; r++) rng.next();
    state = rng.getState();
  };
  for (let i = 0; i < key.length; i++) absorb(key.charCodeAt(i), ABSORB_ROUNDS);
  absorb(key.length >>> 0, WARMUP_ROUNDS);
  return state;
}

/**
 * sfc32 generator over four uint32 words. A class rather than a closure bag: `createRng` runs for every action and
 * every tick, and one object with prototype methods is much cheaper to build than nine closures. The arithmetic is
 * the same as before, step for step.
 */
class Sfc32 implements Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(initial: RngState) {
    this.a = initial[0];
    this.b = initial[1];
    this.c = initial[2];
    this.d = initial[3];
  }

  private nextUint32(): number {
    const t0 = (this.a + this.b) | 0;
    const b = this.b;
    this.a = b ^ (b >>> 9);
    const c0 = this.c;
    this.b = (c0 + (c0 << 3)) | 0;
    const c1 = (c0 << 21) | (c0 >>> 11);
    const d = (this.d + 1) | 0;
    this.d = d;
    const t = (t0 + d) | 0;
    this.c = (c1 + t) | 0;
    return t >>> 0;
  }

  next(): number {
    return this.nextUint32() / UINT32_RANGE;
  }

  int(lo: number, hi: number): number {
    if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi) || hi < lo) {
      throw new Error(`rng.int: invalid bounds [${String(lo)}, ${String(hi)}]`);
    }
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('rng.pick: empty array');
    return items[Math.floor(this.next() * items.length)] as T;
  }

  weighted<T>(items: readonly T[], weightFn: (item: T, index: number) => number): T {
    if (items.length === 0) throw new Error('rng.weighted: empty array');
    const weights = new Array<number>(items.length);
    let total = 0;
    for (let i = 0; i < items.length; i++) {
      const w = weightFn(items[i] as T, i);
      if (!Number.isFinite(w) || w < 0) throw new Error(`rng.weighted: invalid weight ${String(w)} at index ${i}`);
      weights[i] = w;
      total += w;
    }
    if (total <= 0) throw new Error('rng.weighted: all weights are zero');
    let r = this.next() * total;
    let lastPositive = -1;
    for (let i = 0; i < items.length; i++) {
      const w = weights[i] as number;
      if (w <= 0) continue;
      lastPositive = i;
      if (r < w) return items[i] as T;
      r -= w;
    }
    // Floating-point leftovers: fall back to the last item that could have been chosen.
    return items[lastPositive] as T;
  }

  normal(mean: number, sd: number): number {
    const u1 = 1 - this.next(); // (0, 1], so log() is finite
    const u2 = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(TWO_PI * u2);
  }

  shuffle<T>(items: readonly T[]): T[] {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i] as T;
      out[i] = out[j] as T;
      out[j] = tmp;
    }
    return out;
  }

  getState(): RngState {
    return [this.a >>> 0, this.b >>> 0, this.c >>> 0, this.d >>> 0];
  }
}

/**
 * Builds a generator from a state snapshot. The input array is not modified. The generator is a class instance:
 * call its methods on it (`rng.next()`), and wrap it (Object.create) rather than spread it to override one.
 */
export function createRng(initial: RngState): Rng {
  if (!isRngState(initial)) throw new Error('RNG state must be an array of four uint32 values');
  return new Sfc32(initial);
}
