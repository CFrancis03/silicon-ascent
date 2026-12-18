import { create } from 'zustand';

export interface LaunchInfo {
  seq: number;
  categoryId: string;
  /** "Name" plus "Launched" or "v3 launched"; several launches in one tick collapse to "2 products launched". */
  title: string;
  sub: string;
}

interface FeelUi {
  launch: LaunchInfo | null;
  showLaunch: (l: Omit<LaunchInfo, 'seq'>) => void;
  clearLaunch: () => void;
}

let seq = 0;
export const useFeelUi = create<FeelUi>((set) => ({
  launch: null,
  showLaunch: (l) => set({ launch: { ...l, seq: ++seq } }),
  clearLaunch: () => set({ launch: null }),
}));
