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

/** M37 year-end report card (hooks-m37.md §3.5). */
export interface YearCardInfo {
  /** The year end T it reports (the card reads yearReport at T). */
  endTick: number;
  /** Speed to restore on Continue (0 = it was paused); null = opened from Finance, which never paused. */
  resumeSpeed: 0 | 1 | 2 | 4 | null;
}

interface FeelUi {
  eraCard: EraCardInfo | null;
  showEraCard: (c: EraCardInfo) => void;
  /**
   * Closes the era card and restores the previous speed (unless an event is waiting, or a year card queued behind
   * the era card takes over the pause).
   */
  continueEra: () => void;
  /** Shown once no era card is up (it queues behind one fired on the same tick). */
  yearCard: YearCardInfo | null;
  showYearCard: (c: YearCardInfo) => void;
  /** Closes the year card and restores the speed it paused (unless an event is waiting). */
  continueYear: () => void;
  launch: LaunchInfo | null;
  showLaunch: (l: Omit<LaunchInfo, 'seq'>) => void;
  clearLaunch: () => void;
}

let seq = 0;

function resume(speed: 0 | 1 | 2 | 4 | null): void {
  if (speed === null || speed === 0) return;
  const st = useGameStore.getState();
  if (st.game?.status === 'running' && st.game.events.pending === null) st.setSpeed(speed);
}

export const useFeelUi = create<FeelUi>((set, get) => ({
  eraCard: null,
  showEraCard: (eraCard) => set({ eraCard }),
  continueEra: () => {
    const c = get().eraCard;
    if (!c) return;
    set({ eraCard: null });
    // A year card waiting behind the era card keeps the clock stopped; its Continue restores the speed.
    const queued = get().yearCard;
    if (queued !== null && queued.resumeSpeed !== null) return;
    resume(c.resumeSpeed);
  },
  yearCard: null,
  showYearCard: (yearCard) => set({ yearCard }),
  continueYear: () => {
    const c = get().yearCard;
    if (!c) return;
    set({ yearCard: null });
    resume(c.resumeSpeed);
  },
  launch: null,
  showLaunch: (l) => set({ launch: { ...l, seq: ++seq } }),
  clearLaunch: () => set({ launch: null }),
}));
