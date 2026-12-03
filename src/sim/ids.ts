import type { GameState } from './types';

/** Allocates the next id (`<prefix>-<n>`) from `state.nextId`. IDs are never random. */
export function allocateId(state: GameState, prefix: string): { id: string; state: GameState } {
  return { id: `${prefix}-${state.nextId}`, state: { ...state, nextId: state.nextId + 1 } };
}
