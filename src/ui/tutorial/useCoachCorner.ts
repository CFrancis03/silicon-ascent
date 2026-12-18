import { useEffect } from 'react';
import type { RefObject } from 'react';
import { pickCorner } from './placeCard';
import type { Corner, Rect } from './placeCard';

const CONTROLS = 'main button, main a[href], main input, main select, main textarea, main [role="button"], main [role="tab"], .top-bar button';

function controlRects(skip: HTMLElement): Rect[] {
  const out: Rect[] = [];
  document.querySelectorAll<HTMLElement>(CONTROLS).forEach((el) => {
    if (skip.contains(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) out.push({ left: r.left, top: r.top, width: r.width, height: r.height });
  });
  // E11: the left nav is a control too; the whole strip is kept clear so a tip never sits over a screen button.
  document.querySelectorAll<HTMLElement>('.left-nav').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) out.push({ left: r.left, top: r.top, width: r.width, height: r.height });
  });
  return out;
}

const POS: Record<Corner, { left: string; right: string; top: string; bottom: string }> = {
  br: { left: 'auto', right: '14px', top: 'auto', bottom: '14px' },
  bl: { left: '14px', right: 'auto', top: 'auto', bottom: '14px' },
  tr: { left: 'auto', right: '14px', top: '64px', bottom: 'auto' },
  tl: { left: '14px', right: 'auto', top: '64px', bottom: 'auto' },
};

/** L25: keeps the floating coach stack off the screen's buttons by moving it to a free corner (re-checked once a second and on resize). */
export function useCoachCorner(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    const place = (): void => {
      const r = el.getBoundingClientRect();
      const vp = { width: window.innerWidth, height: window.innerHeight };
      // Measure against the default corner's footprint, ignoring the stack's own position.
      const corner = pickCorner({ width: r.width, height: r.height }, vp, controlRects(el));
      const p = POS[corner];
      el.style.left = p.left;
      el.style.right = p.right;
      el.style.top = p.top;
      el.style.bottom = p.bottom;
      el.dataset['corner'] = corner;
    };
    place();
    const id = setInterval(place, 1000);
    window.addEventListener('resize', place);
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', place);
    };
  }, [ref, active]);
}
