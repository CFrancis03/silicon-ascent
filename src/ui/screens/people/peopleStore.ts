// UI-only state for the People screen: the last research push (so it can be reverted) and the last bulk-action result.
import { create } from 'zustand';
import type { Assignment } from '../../../sim';

export interface PushEntry {
  /** Focus before the first push since the last revert. */
  from: Assignment;
  /** Focus set by the most recent push. */
  to: Assignment;
}

/** Everything pushed since the last revert (UI state, never part of the sim save). */
export interface PushRecord {
  entries: Record<string, PushEntry>;
  tick: number;
}

export interface BulkMessage {
  kind: 'info' | 'warn';
  text: string;
}

interface PeopleUi {
  lastPush: PushRecord | null;
  message: BulkMessage | null;
  /** Active staff filter chip ids (kept here so a tip's Show me can turn a chip on). */
  filters: readonly string[];
  setFilters: (ids: readonly string[]) => void;
  setLastPush: (p: PushRecord | null) => void;
  setMessage: (m: BulkMessage | null) => void;
  reset: () => void;
}

export const usePeopleUi = create<PeopleUi>((set) => ({
  lastPush: null,
  message: null,
  filters: [],
  setFilters: (filters) => set({ filters }),
  setLastPush: (lastPush) => set({ lastPush }),
  setMessage: (message) => set({ message }),
  reset: () => set({ lastPush: null, message: null, filters: [] }),
}));
