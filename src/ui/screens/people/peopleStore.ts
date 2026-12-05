// UI-only state for the People screen: the last research push (so it can be reverted) and the last bulk-action result.
import { create } from 'zustand';
import type { Assignment, Discipline } from '../../../sim';

export interface PushRecord {
  discipline: Discipline;
  /** Each moved person's focus before the push (UI state, never part of the sim save). */
  previous: Record<string, Assignment>;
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
