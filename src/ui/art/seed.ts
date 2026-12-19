// Deterministic helpers for generated art. UI-only: the same id always gives the same picture. Not the sim RNG.

/** FNV-1a 32-bit hash of a string. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Small seeded stream (mulberry32). `next()` is in [0, 1). */
export function stream(seed: string): { next: () => number; pick: <T>(xs: readonly T[]) => T; int: (n: number) => number } {
  let a = hash32(seed) || 1;
  const next = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (n) => Math.floor(next() * n), pick: (xs) => xs[Math.floor(next() * xs.length)] as (typeof xs)[number] };
}

/** Era-palette colours (CSS variables, set per era and per light/dark mode). No green among them. */
export const ART_COLORS: readonly string[] = [
  'var(--accent)', 'var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)',
  'var(--series-5)', 'var(--series-6)', 'var(--series-7)', 'var(--series-8)', 'var(--warn)', 'var(--bad)',
];
