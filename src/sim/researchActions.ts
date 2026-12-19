// Research action handlers (docs/specs/research.md §5). Starting research = queueing a node (index 0
// to make it the top priority); cancelling = dequeueing (progress is kept). Doctrines and moonshots
// are researched like any node: a doctrine locks its alternatives when it completes, a moonshot rolls
// for success when its RP is in. A queue change moves the research slots at once (playtest M38 #2): the new top item
// takes the slot the same week, and the selectors show it researching before the week is played.
import { activeAfterQueueChange, nodeById } from './research';
import type { ActionOf, ActionResult, GameState, TickContext } from './types';

const ok = (state: GameState): ActionResult => ({ state, error: null });
const fail = (state: GameState, error: string): ActionResult => ({ state, error });

export function queueResearch(state: GameState, action: ActionOf<'queueResearch'>, ctx: TickContext): ActionResult {
  const B = ctx.balance.research;
  const r = state.research;
  const node = typeof action.nodeId === 'string' ? nodeById(ctx.data, action.nodeId) : null;
  if (!node) return fail(state, 'Unknown technology.');
  if (r.owned[node.id] !== undefined) return fail(state, `${node.name} is already researched.`);
  const lockedBy = r.locked[node.id];
  if (lockedBy !== undefined) {
    const chosen = r.doctrines[lockedBy];
    const chosenName = chosen === undefined ? 'another doctrine' : (nodeById(ctx.data, chosen)?.name ?? chosen);
    return fail(state, `${node.name} is locked out by ${chosenName}.`);
  }
  if (action.index !== null && !Number.isSafeInteger(action.index)) return fail(state, 'Queue position must be a whole number.');
  const rest = r.queue.filter((id) => id !== node.id);
  if (rest.length >= B.maxQueue) return fail(state, `The research queue is full (${B.maxQueue}).`);
  if (node.doctrineGroup !== null) {
    const rival = rest.find((id) => nodeById(ctx.data, id)?.doctrineGroup === node.doctrineGroup);
    if (rival !== undefined) {
      return fail(state, `${nodeById(ctx.data, rival)?.name ?? rival} from the same doctrine group is already queued.`);
    }
  }
  const at = action.index === null ? rest.length : Math.max(0, Math.min(rest.length, action.index));
  const queue = [...rest.slice(0, at), node.id, ...rest.slice(at)];
  return ok(withSlots({ ...state, research: { ...r, queue } }, ctx));
}

/** `state` with the research slots recomputed for its queue (research.ts activeAfterQueueChange). */
function withSlots(state: GameState, ctx: TickContext): GameState {
  const active = activeAfterQueueChange(state, ctx.data, ctx.balance, ctx.diff);
  const same = active.length === state.research.active.length && active.every((id, i) => id === state.research.active[i]);
  return same ? state : { ...state, research: { ...state.research, active } };
}

export function dequeueResearch(state: GameState, action: ActionOf<'dequeueResearch'>, ctx: TickContext): ActionResult {
  const r = state.research;
  if (!r.queue.includes(action.nodeId)) return fail(state, 'That technology is not queued.');
  return ok(withSlots({ ...state, research: { ...r, queue: r.queue.filter((id) => id !== action.nodeId), active: r.active.filter((id) => id !== action.nodeId) } }, ctx));
}
