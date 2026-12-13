import { describe, expect, it } from 'vitest';
import { placeCard } from './placeCard';
import type { Rect } from './placeCard';

const hits = (c: { left: number; top: number }, size: { width: number; height: number }, b: Rect): boolean =>
  c.left < b.left + b.width && c.left + size.width > b.left && c.top < b.top + b.height && c.top + size.height > b.top;

describe('placeCard avoid (F19)', () => {
  const size = { width: 350, height: 230 };
  // Designer panel spans the content; its live quote is the right-hand column.
  const designer = { left: 200, top: 120, width: 1060, height: 560 };
  const quote = { left: 760, top: 160, width: 480, height: 300 };
  for (const vp of [{ width: 1280, height: 720 }, { width: 1366, height: 768 }]) {
    it(`keeps the quote visible at ${String(vp.width)}x${String(vp.height)}`, () => {
      const c = placeCard(designer, size, vp, 15, [quote]);
      expect(hits(c, size, quote)).toBe(false);
    });
  }
});
