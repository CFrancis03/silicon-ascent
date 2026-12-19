export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const overlap = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));

/**
 * Where to put the tutorial card so it does not cover what it describes: tries below, above, right and left of the
 * highlighted box, then the four viewport corners, and takes the first spot with no overlap (else the least overlap).
 * `gap` is the space kept around the highlight (its padding plus a margin). `avoid` lists boxes that must stay readable
 * (for example a live quote inside a large highlighted panel); overlap with them counts AVOID_WEIGHT times more.
 * `preferRight` tries the spot beside the box first (used for the nav, where below and above are the next entries).
 */
const AVOID_WEIGHT = 10;

export function placeCard(box: Rect, size: { width: number; height: number }, vp: { width: number; height: number }, gap = 15, avoid: Rect[] = [], preferRight = false): { left: number; top: number } {
  const m = 8;
  const { width: w, height: h } = size;
  const clampX = (x: number): number => Math.max(m, Math.min(x, vp.width - w - m));
  const clampY = (y: number): number => Math.max(m, Math.min(y, vp.height - h - m));
  const hi: Rect = { left: box.left - gap + 10, top: box.top - gap + 10, width: box.width + 2 * (gap - 10), height: box.height + 2 * (gap - 10) };
  const lowerHalf = box.top + box.height / 2 >= vp.height / 2;
  const below = { left: clampX(box.left), top: clampY(box.top + box.height + gap) };
  const above = { left: clampX(box.left), top: clampY(box.top - h - gap) };
  const right = { left: clampX(box.left + box.width + gap), top: clampY(box.top) };
  const left = { left: clampX(box.left - w - gap), top: clampY(box.top) };
  const corners = [
    { left: m, top: m },
    { left: vp.width - w - m, top: m },
    { left: m, top: vp.height - h - m },
    { left: vp.width - w - m, top: vp.height - h - m },
  ];
  // A card for a nav button goes beside it: below or above would cover the next entries of the list.
  const vertical = lowerHalf ? [above, below] : [below, above];
  const candidates = [...(preferRight ? [right, ...vertical, left] : [...vertical, right, left]), ...corners];
  let best = candidates[0] ?? below;
  let bestArea = Infinity;
  for (const c of candidates) {
    const r: Rect = { left: c.left, top: c.top, width: w, height: h };
    const area = overlap(r, hi) + AVOID_WEIGHT * avoid.reduce((a, b) => a + overlap(r, b), 0);
    if (area === 0) return c;
    if (area < bestArea) {
      best = c;
      bestArea = area;
    }
  }
  return best;
}

export type Corner = 'br' | 'bl' | 'tr' | 'tl';

/**
 * L25: which viewport corner a floating card should sit in so it does not cover controls. Corners are tried bottom right
 * first (the default), then bottom left, top right, top left; the first with no overlap with `avoid` wins, else the least.
 */
export function pickCorner(size: { width: number; height: number }, vp: { width: number; height: number }, avoid: Rect[], m = 14): Corner {
  const spots: [Corner, Rect][] = [
    ['br', { left: vp.width - size.width - m, top: vp.height - size.height - m, ...size }],
    ['bl', { left: m, top: vp.height - size.height - m, ...size }],
    ['tr', { left: vp.width - size.width - m, top: m, ...size }],
    ['tl', { left: m, top: m, ...size }],
  ];
  let best: Corner = 'br';
  let bestArea = Infinity;
  for (const [c, r] of spots) {
    const area = avoid.reduce((a, b) => a + overlap(r, b), 0);
    if (area === 0) return c;
    if (area < bestArea) {
      best = c;
      bestArea = area;
    }
  }
  return best;
}
