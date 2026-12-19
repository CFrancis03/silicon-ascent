import { useSyncExternalStore } from 'react';

const Q = '(prefers-reduced-motion: reduce)';
const mq = (): MediaQueryList | null => (typeof matchMedia === 'function' ? matchMedia(Q) : null);

export const prefersReducedMotion = (): boolean => mq()?.matches ?? false;

function subscribe(cb: () => void): () => void {
  const m = mq();
  m?.addEventListener('change', cb);
  return () => m?.removeEventListener('change', cb);
}

/** Live value of the prefers-reduced-motion media query. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}
