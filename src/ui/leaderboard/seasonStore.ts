// The current leaderboard season, remembered once the Leaderboard screen has loaded it, so the start footer can show it
// without making a network request of its own (the menu stays quiet and fully offline until you open the leaderboard).
import { create } from 'zustand';
import type { SeasonInfo } from './api';

interface SeasonState {
  current: number | null;
  setFrom: (list: readonly SeasonInfo[]) => void;
}

export const useSeasonStore = create<SeasonState>((set) => ({
  current: null,
  setFrom: (list) => {
    const open = list.filter((s) => s.closesAt === null);
    const pool = open.length > 0 ? open : list;
    set({ current: pool.length > 0 ? Math.max(...pool.map((s) => s.number)) : null });
  },
}));
