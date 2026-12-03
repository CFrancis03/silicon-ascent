// Event actions (docs/specs/events-eras.md §4): resolving the pending event.
import { resolveEventInstance } from './events';
import type { ActionOf, ActionResult, GameState, TickContext } from './types';

/** resolveEvent: applies choice `choiceIndex` of the pending event (index in range, every `requires` met). */
export function resolveEvent(state: GameState, action: ActionOf<'resolveEvent'>, ctx: TickContext): ActionResult {
  const pending = state.events.pending;
  if (!pending) return { state, error: 'No event is waiting for an answer.' };
  return resolveEventInstance(state, pending.id, action.choiceIndex, ctx, 'action');
}
