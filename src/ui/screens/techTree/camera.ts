// Live camera for the tree view. Pan and zoom never go through React state: gestures write here, and subscribers
// (the canvas transform, the header overlay, the minimap, the zoom readout) update the DOM directly.
import type { Camera } from './uiStore';

type Listener = (c: Camera) => void;

export class CameraBus {
  private cam: Camera;
  private readonly listeners = new Set<Listener>();
  constructor(initial: Camera) {
    this.cam = initial;
  }
  get(): Camera {
    return this.cam;
  }
  set(c: Camera): void {
    this.cam = c;
    for (const l of this.listeners) l(c);
  }
  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

/** Ease between two cameras over `ms` (0 = jump). Returns a cancel function. */
export function animateCamera(bus: CameraBus, to: Camera, ms: number, onDone?: () => void): () => void {
  if (ms <= 0 || typeof requestAnimationFrame === 'undefined') {
    bus.set(to);
    onDone?.();
    return () => undefined;
  }
  const from = bus.get();
  const t0 = performance.now();
  let raf = 0;
  const tick = (now: number): void => {
    const t = Math.min(1, (now - t0) / ms);
    const e = 1 - (1 - t) ** 3;
    bus.set({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k + (to.k - from.k) * e });
    if (t < 1) raf = requestAnimationFrame(tick);
    else onDone?.();
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

export const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
