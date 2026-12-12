import { describe, expect, it } from 'vitest';
import { placeCard } from './placeCard';
import type { Rect } from './placeCard';

const vp = { width: 1366, height: 768 };
const size = { width: 350, height: 230 };
const hits = (c: { left: number; top: number }, b: Rect): boolean =>
  c.left < b.left + b.width && c.left + size.width > b.left && c.top < b.top + b.height && c.top + size.height > b.top;

describe('placeCard', () => {
  it('puts the card below a target in the upper half and above one in the lower half', () => {
    const top = placeCard({ left: 300, top: 100, width: 200, height: 60 }, size, vp);
    expect(top.top).toBeGreaterThan(160);
    const low = placeCard({ left: 300, top: 600, width: 200, height: 60 }, size, vp);
    expect(low.top + size.height).toBeLessThan(600);
  });
  it('never covers a tall target that spans most of the height', () => {
    const box = { left: 400, top: 80, width: 500, height: 620 };
    const c = placeCard(box, size, vp);
    expect(hits(c, box)).toBe(false);
  });
  it('keeps the card inside the viewport', () => {
    const c = placeCard({ left: 1300, top: 20, width: 60, height: 30 }, size, vp);
    expect(c.left).toBeGreaterThanOrEqual(8);
    expect(c.left + size.width).toBeLessThanOrEqual(vp.width - 8);
    expect(c.top + size.height).toBeLessThanOrEqual(vp.height - 8);
  });
});
