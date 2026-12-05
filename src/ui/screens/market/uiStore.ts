// Market screen UI state: lives for the session (survives leaving the screen), never saved.
import { create } from 'zustand';
import type { SortKey } from '../../components/DataTable';

export type MarketTab = 'capacity' | 'revenue';
export type ChartRange = 'recent' | 'all';
export type ChartMode = 'share' | 'money';

interface MarketUi {
  /** Selected segment id; null until the player (or the default rule) picks one. */
  selected: string | null;
  /** Chosen pool per segment id. */
  pool: Record<string, string>;
  sort: readonly SortKey[];
  range: ChartRange;
  mode: ChartMode;
  tab: MarketTab | null;
  select: (id: string) => void;
  setPool: (segmentId: string, categoryId: string) => void;
  setSort: (sort: readonly SortKey[]) => void;
  setRange: (r: ChartRange) => void;
  setMode: (m: ChartMode) => void;
  setTab: (t: MarketTab | null) => void;
  reset: () => void;
}

export const DEFAULT_SORT: readonly SortKey[] = [{ id: 'size', dir: 'desc' }];
const INITIAL = { selected: null, pool: {}, sort: DEFAULT_SORT, range: 'recent', mode: 'share', tab: null } as const;

export const useMarketUi = create<MarketUi>((set) => ({
  ...INITIAL,
  select: (selected) => set({ selected }),
  setPool: (segmentId, categoryId) => set((s) => ({ pool: { ...s.pool, [segmentId]: categoryId } })),
  setSort: (sort) => set({ sort }),
  setRange: (range) => set({ range }),
  setMode: (mode) => set({ mode }),
  setTab: (tab) => set({ tab }),
  reset: () => set({ ...INITIAL, pool: {} }),
}));
