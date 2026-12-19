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
  /** Added in M39 so menus can name what a replacement would lose without parsing the save. */
  runId?: number | null;
  ironman?: boolean;
  /** Weekly challenge index, or null. */
  weekly?: number | null;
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
      runId: state.meta.runId,
      ironman: state.meta.ironman,
      weekly: state.meta.weekly?.weekIndex ?? null,
    };
    const env: Envelope = { meta, data: serialize(state) };
    if (slot === 'auto') backUpIfDifferentRun(ls, meta);
    ls.setItem(key(slot), JSON.stringify(env));
    return null;
  } catch (e) {
    return e instanceof Error ? `Save failed: ${e.message}` : 'Save failed.';
  }
}

const backupKey = 'silicon-ascent.save.backup';

/** Before the autosave is overwritten by a different run, keep the old one in a single backup slot. */
function backUpIfDifferentRun(ls: Storage, next: SlotMeta): void {
  const raw = ls.getItem(key('auto'));
  if (!raw) return;
  try {
    const prev = (JSON.parse(raw) as Envelope).meta;
    const sameRun =
      prev.runId !== undefined && prev.runId !== null && next.runId !== undefined && next.runId !== null
        ? prev.runId === next.runId
        : prev.companyName === next.companyName && prev.difficulty === next.difficulty && prev.tick <= next.tick;
    if (!sameRun) ls.setItem(backupKey, raw);
  } catch {
    // an unreadable old autosave is not worth a backup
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

function readBackup(): Envelope | null {
  const raw = storage()?.getItem(backupKey);
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as Envelope;
    return typeof env.data === 'string' && env.meta ? env : null;
  } catch {
    return null;
  }
}

/** The previous autosave kept when a different run overwrote it, or null. */
export function backupMeta(): SlotMeta | null {
  return readBackup()?.meta ?? null;
}

export function loadBackup(): LoadResult {
  const env = readBackup();
  if (!env) return { state: null, error: 'There is no backup.' };
  return parseSave(env.data);
}

/** One line naming a save: company, date, difficulty and Ironman / weekly status. */
export function describeSave(meta: SlotMeta, formatDate: (tick: number) => string): string {
  const flags = [meta.weekly !== undefined && meta.weekly !== null ? `weekly #${String(meta.weekly)}` : null, meta.ironman ? 'Ironman' : null].filter((x) => x !== null);
  return `${meta.companyName}, ${formatDate(meta.tick)}, ${meta.difficulty}${flags.length ? `, ${flags.join(' ')}` : ''}`;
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
