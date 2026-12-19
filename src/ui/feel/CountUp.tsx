import { useLayoutEffect, useRef } from 'react';
import { useGameStore } from '../store';
import { FEEL } from './config';
import { shouldAnimate } from './countUpLogic';
import { prefersReducedMotion } from './useReducedMotion';

interface Anim {
  from: number;
  to: number;
  start: number;
  format: (n: number) => string;
  el: HTMLElement;
  ms: number;
}

// One rAF loop drives every count-up (at most one loop at a time).
const active = new Set<Anim>();
let raf = 0;
const easeOut = (t: number): number => 1 - (1 - t) ** 3;

function frame(now: number): void {
  raf = 0;
  if (typeof document !== 'undefined' && document.hidden) {
    for (const a of active) a.el.textContent = a.format(a.to);
    active.clear();
    return;
  }
  for (const a of active) {
    const t = Math.min(1, (now - a.start) / a.ms);
    a.el.textContent = a.format(a.from + (a.to - a.from) * easeOut(t));
    if (t >= 1) active.delete(a);
  }
  if (active.size > 0) raf = requestAnimationFrame(frame);
}

function run(a: Anim): void {
  for (const x of active) if (x.el === a.el) active.delete(x);
  a.el.textContent = a.format(a.from);
  active.add(a);
  if (raf === 0) raf = requestAnimationFrame(frame);
}

/** A number that counts up to its new value. Writes text only (no React re-render per frame). */
export function CountUp({ value, format, className, fromZero = false, ms = FEEL.countUpMs }: { value: number; format: (n: number) => string; className?: string; fromZero?: boolean; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(fromZero ? 0 : value);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = prev.current;
    prev.current = value;
    const speed = useGameStore.getState().speed;
    if (fromZero && from === 0 && value !== 0 && !prefersReducedMotion()) run({ from, to: value, start: performance.now(), format, el, ms });
    else if (shouldAnimate(from, value, speed, prefersReducedMotion())) run({ from, to: value, start: performance.now(), format, el, ms });
    else {
      for (const x of active) if (x.el === el) active.delete(x);
      el.textContent = format(value);
    }
  }, [value, format, fromZero, ms]);
  return <span ref={ref} className={className} />;
}
