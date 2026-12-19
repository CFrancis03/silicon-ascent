import { describe, expect, it } from 'vitest';
import { pickCorner, placeCard } from './placeCard';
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

describe('pickCorner (L25: the coach tip stays off the buttons)', () => {
  const size = { width: 340, height: 160 };
  const vp = { width: 1440, height: 900 };
  const retire: Rect = { left: 1200, top: 760, width: 90, height: 30 };
  const topRight: Rect = { left: 1100, top: 70, width: 200, height: 30 };

  it('stays bottom right when nothing is there', () => {
    expect(pickCorner(size, vp, [])).toBe('br');
  });
  it('moves off a Retire button under the bottom-right corner', () => {
    const c = pickCorner(size, vp, [retire]);
    expect(c).not.toBe('br');
    const spot = { br: { left: 1086, top: 726 }, bl: { left: 14, top: 726 } }[c];
    expect(hits(spot, size, retire)).toBe(false);
  });
  it('skips every corner that has a control and takes the free one', () => {
    expect(pickCorner(size, vp, [retire, topRight])).toBe('bl');
  });
  it('never takes a top corner, even when both bottom corners have controls (M39 #13)', () => {
    const bl: Rect = { left: 10, top: 740, width: 300, height: 100 };
    const br: Rect = { left: 1100, top: 740, width: 300, height: 100 };
    expect(['br', 'bl']).toContain(pickCorner(size, vp, [bl, br]));
  });
});
