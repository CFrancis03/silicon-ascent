// Rivals screen UI state (never sim state): selection, sort order, and the position-change markers
// (the order the player last saw, plus which rows moved since). Persisted: the sort choice.
import { create } from 'zustand';
import type { RivalSortKey } from '../../sim';
import type { RivalMarker, RivalSnapshot } from './rivalMoves';

const SORT_KEY = 'silicon-ascent.rivals.sort';
const SORTS: readonly RivalSortKey[] = ['threat', 'value', 'revenue', 'name'];

function loadSort(): RivalSortKey {
  try {
    const v = localStorage.getItem(SORT_KEY);
    if (v && (SORTS as readonly string[]).includes(v)) return v as RivalSortKey;
  } catch {
    /* storage unavailable */
  }
  return 'threat';
}

interface RivalsUi {
  selected: string | null;
  select: (id: string | null) => void;
  sort: RivalSortKey;
  setSort: (k: RivalSortKey) => void;
  /** The order and figures the player last saw (null before the first visit). */
  seen: RivalSnapshot | null;
  /** Rows that moved since, by rival id. */
  markers: Record<string, RivalMarker>;
  /** The last rival the player poached from (explains a grudge jump). */
  lastPoach: { rivalId: string; tick: number } | null;
  setSeen: (seen: RivalSnapshot, markers: Record<string, RivalMarker>) => void;
  notePoach: (rivalId: string, tick: number) => void;
}

export const useRivalsUi = create<RivalsUi>((set) => ({
  selected: null,
  select: (selected) => set({ selected }),
  sort: loadSort(),
  setSort: (sort) => {
    try {
      localStorage.setItem(SORT_KEY, sort);
    } catch {
      /* storage unavailable */
    }
    set({ sort, seen: null, markers: {} });
  },
  seen: null,
  markers: {},
  lastPoach: null,
  setSeen: (seen, markers) => set({ seen, markers }),
  notePoach: (rivalId, tick) => set({ lastPoach: { rivalId, tick } }),
}));
