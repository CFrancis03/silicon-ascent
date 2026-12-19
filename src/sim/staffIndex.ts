// Roster lookups by employee id in O(1) (a pure cache; results are exactly `staff.findIndex((e) => e.id === id)`).
//
// Why: bots and the replay encoder look employees up by id for every action (tens of thousands per run, mostly
// salary reviews), and a linear scan of a few hundred staff per lookup was a visible share of a harness run. The
// index is keyed by the roster array's identity: rosters are never mutated after they are stored in a state
// (every change builds a new array), and an action that only replaces one employee by an updated copy with the
// same id hands the index on to the new array (`inheritStaffIndex`), so a run of such actions builds it once.
import type { Employee } from './types';

/** Below this many staff a plain scan is as fast as the map (and the map is not worth building). */
const MIN_INDEXED = 32;

interface StaffIndex {
  /** Roster length when built (a cheap guard: a roster that changed length is reindexed). */
  length: number;
  /** id → index of the first employee with that id. */
  byId: Map<string, number>;
}

const INDEX = new WeakMap<readonly Employee[], StaffIndex>();

function build(staff: readonly Employee[]): StaffIndex {
  const byId = new Map<string, number>();
  for (let i = 0; i < staff.length; i++) {
    const id = (staff[i] as Employee).id;
    if (!byId.has(id)) byId.set(id, i);
  }
  const index: StaffIndex = { length: staff.length, byId };
  INDEX.set(staff, index);
  return index;
}

/** `staff.findIndex((e) => e.id === id)`. */
export function staffIndexOf(staff: readonly Employee[], id: unknown): number {
  if (staff.length < MIN_INDEXED || typeof id !== 'string') return staff.findIndex((e) => e.id === id);
  let index = INDEX.get(staff);
  if (index === undefined || index.length !== staff.length) index = build(staff);
  const i = index.byId.get(id);
  if (i === undefined) return -1;
  // Guard against a roster edited in place after it was indexed: fall back to the scan (and reindex).
  if ((staff[i] as Employee).id !== id) return build(staff).byId.get(id) ?? -1;
  return i;
}

/**
 * Hands `from`'s index to `to`, a copy of `from` where some employees were replaced by copies with the same ids
 * (same length, same id at every position), so `to` need not be reindexed.
 */
export function inheritStaffIndex(from: readonly Employee[], to: readonly Employee[]): void {
  const index = INDEX.get(from);
  if (index !== undefined && index.length === to.length) INDEX.set(to, index);
}
