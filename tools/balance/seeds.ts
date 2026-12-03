// Deterministic seed derivation for the balance harness. Every game seed and bot seed is a pure function of
// (base seed, bot id, run index, stream), so a run is reproducible on its own and the results don't depend
// on how runs are spread over worker threads.

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
// murmur3 fmix32 constants (published algorithm constants, not tunables).
const FMIX_1 = 0x85ebca6b;
const FMIX_2 = 0xc2b2ae35;

function fnv1a(text: string): number {
  let h = FNV_OFFSET;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, FNV_PRIME);
  }
  return h >>> 0;
}

function fmix32(x: number): number {
  let h = x >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, FMIX_1);
  h ^= h >>> 13;
  h = Math.imul(h, FMIX_2);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Which random stream a seed feeds: the game's own RNG or the bot's private RNG. */
export type SeedStream = 'game' | 'bot';

/** uint32 seed for (base, bot, run, stream). Different streams of the same run are independent. */
export function deriveSeed(base: number, botId: string, runIndex: number, stream: SeedStream): number {
  return fmix32(fnv1a(`${base}|${botId}|${runIndex}|${stream}`));
}

/** Short hex digest of a string (report fingerprints). Not cryptographic. */
export function digest(text: string): string {
  let a = FNV_OFFSET;
  let b = fmix32(text.length ^ FNV_OFFSET);
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, FNV_PRIME);
    b = Math.imul(b ^ c ^ (a >>> 7), FMIX_1);
  }
  return fmix32(a).toString(16).padStart(8, '0') + fmix32(b ^ a).toString(16).padStart(8, '0');
}
