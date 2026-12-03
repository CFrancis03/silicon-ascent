// All localStorage access for saves lives here. Slots: 'auto' + manual 1..3.
import { deserialize, serialize } from '../sim';
import type { GameState } from '../sim';

export const MANUAL_SLOTS = [1, 2, 3] as const;
export type SlotId = 'auto' | (typeof MANUAL_SLOTS)[number];
export const ALL_SLOTS: readonly SlotId[] = ['auto', ...MANUAL_SLOTS];

export interface SlotMeta {
  slot: SlotId;
  savedAt: number;
  companyName: string;
  tick: number;
  difficulty: string;
}

interface Envelope {
  meta: SlotMeta;
  data: string;
}

const key = (slot: SlotId): string => `silicon-ascent.save.${String(slot)}`;

function storage(): Storage | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

/** Returns an error message, or null on success. */
export function saveToSlot(slot: SlotId, state: GameState): string | null {
  const ls = storage();
  if (!ls) return 'Local storage is unavailable.';
  try {
    const meta: SlotMeta = {
      slot,
      savedAt: Date.now(),
      companyName: state.company.name,
      tick: state.tick,
      difficulty: state.difficulty,
    };
    const env: Envelope = { meta, data: serialize(state) };
    ls.setItem(key(slot), JSON.stringify(env));
    return null;
  } catch (e) {
    return e instanceof Error ? `Save failed: ${e.message}` : 'Save failed.';
  }
}

function readEnvelope(slot: SlotId): Envelope | null {
  const raw = storage()?.getItem(key(slot));
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as Envelope;
    return typeof env.data === 'string' && env.meta ? env : null;
  } catch {
    return null;
  }
}

export function slotMeta(slot: SlotId): SlotMeta | null {
  return readEnvelope(slot)?.meta ?? null;
}

export function listSlots(): { slot: SlotId; meta: SlotMeta | null }[] {
  return ALL_SLOTS.map((slot) => ({ slot, meta: slotMeta(slot) }));
}

export type LoadResult = { state: GameState; error: null } | { state: null; error: string };

export function loadFromSlot(slot: SlotId): LoadResult {
  const env = readEnvelope(slot);
  if (!env) return { state: null, error: 'That slot is empty.' };
  return parseSave(env.data);
}

export function parseSave(json: string): LoadResult {
  try {
    return { state: deserialize(json), error: null };
  } catch (e) {
    return { state: null, error: e instanceof Error ? e.message : 'Could not read save.' };
  }
}

export function deleteSlot(slot: SlotId): void {
  storage()?.removeItem(key(slot));
}

export function exportJson(state: GameState): string {
  return serialize(state);
}

/** Triggers a browser download of the save JSON. */
export function downloadSave(state: GameState): void {
  const blob = new Blob([exportJson(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `silicon-ascent-${state.company.name.replace(/\W+/g, '-').toLowerCase()}-w${String(state.tick)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
