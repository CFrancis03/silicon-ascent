// Research action handlers (docs/specs/research.md §5). Starting research = queueing a node (index 0
// to make it the top priority); cancelling = dequeueing (progress is kept). Doctrines and moonshots
// are researched like any node: a doctrine locks its alternatives when it completes, a moonshot rolls
// for success when its RP is in.
import { nodeById } from './research';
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
  return ok({ ...state, research: { ...r, queue } });
}

export function dequeueResearch(state: GameState, action: ActionOf<'dequeueResearch'>): ActionResult {
  const r = state.research;
  if (!r.queue.includes(action.nodeId)) return fail(state, 'That technology is not queued.');
  return ok({
    ...state,
    research: { ...r, queue: r.queue.filter((id) => id !== action.nodeId), active: r.active.filter((id) => id !== action.nodeId) },
  });
}
