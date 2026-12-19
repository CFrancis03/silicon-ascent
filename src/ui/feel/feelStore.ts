import { create } from 'zustand';
import { useGameStore } from '../store';

export interface LaunchInfo {
  seq: number;
  categoryId: string;
  /** "Name" plus "Launched" or "v3 launched"; several launches in one tick collapse to "2 products launched". */
  title: string;
  sub: string;
}

export interface EraCardInfo {
  era: number;
  /** Speed to restore on Continue (0 = it was paused). */
  resumeSpeed: 0 | 1 | 2 | 4;
}

interface FeelUi {
  eraCard: EraCardInfo | null;
  showEraCard: (c: EraCardInfo) => void;
  /** Closes the era card and restores the previous speed (unless an event is waiting). */
  continueEra: () => void;
  launch: LaunchInfo | null;
  showLaunch: (l: Omit<LaunchInfo, 'seq'>) => void;
  clearLaunch: () => void;
}

let seq = 0;
export const useFeelUi = create<FeelUi>((set, get) => ({
  eraCard: null,
  showEraCard: (eraCard) => set({ eraCard }),
  continueEra: () => {
    const c = get().eraCard;
    if (!c) return;
    set({ eraCard: null });
    const st = useGameStore.getState();
    if (c.resumeSpeed !== 0 && st.game?.status === 'running' && st.game.events.pending === null) st.setSpeed(c.resumeSpeed);
  },
  launch: null,
  showLaunch: (l) => set({ launch: { ...l, seq: ++seq } }),
  clearLaunch: () => set({ launch: null }),
}));
