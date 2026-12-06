// Which node is hovered or focused, outside React state so a hover re-renders only the hint, never the node list.
import { useSyncExternalStore } from 'react';

let current: string | null = null;
const listeners = new Set<() => void>();

export function setHover(id: string | null): void {
  if (id === current) return;
  current = id;
  for (const l of listeners) l();
}
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useHover = (): string | null => useSyncExternalStore(subscribe, () => current, () => null);
