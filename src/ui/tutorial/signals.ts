// UI signals the tutorial listens to. Components call `tourSignal` on user input only (a sort, a filter chip,
// a row or node click), never on defaults, so a step advances only when the player does the thing.
export type TourSignal =
  | 'staff.sorted'
  | 'staff.filtered'
  | 'market.segmentSelected'
  | 'tech.doctrineSelected'
  | 'tech.moonshotSelected';

type Listener = (name: TourSignal) => void;
const listeners = new Set<Listener>();

export function onTourSignal(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function tourSignal(name: TourSignal): void {
  listeners.forEach((fn) => fn(name));
}
