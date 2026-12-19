// Player preferences kept in localStorage (never in game saves). Separate from the tips and theme keys.
import { create } from 'zustand';
import { readJson, writeJson } from './localSettings';
import { FEEL } from './feel/config';
import { clampVolume } from './feel/audio';
import { useProfileStore } from './profile/profileStore';

export const PREFS_KEY = 'silicon-ascent.prefs';

interface PrefsPersisted {
  /** Stop the clock when cash hits zero and when runway first drops under the alert threshold (M24 F1). Default on. */
  pauseOnMoney: boolean;
  /** Include company and founder names in the run summary (M34). Default off. */
  shareNames: boolean;
  /** Sound (M33). `on: null` = default, which is off under prefers-reduced-motion and on otherwise. */
  sound: SoundPrefs;
  /** M31: the "Fix next" advisor panel and its top bar chip. Default on for every difficulty. */
  showAdvisor: boolean;
  /** M31: garage goals. null = automatic (new profiles and tutorial runs see them). */
  showGoals: boolean | null;
  /** M32: Simple shows the few numbers that drive the next decision; Detailed is the full screen. */
  view: ViewMode;
  /** Id of the newest "What's new" list the player has opened (null = never). */
  newsSeen: string | null;
  /** M37: the year-end report card pauses every year (default), every 5 years, or never (the Finance link stays). */
  yearCard: YearCardMode;
  /** M37: the one-line next goal bar under the top bar. Default on. */
  showGoalBar: boolean;
}

export type YearCardMode = 'yearly' | 'every5' | 'off';
export const YEAR_CARD_MODES: readonly YearCardMode[] = ['yearly', 'every5', 'off'];

export type ViewMode = 'simple' | 'detailed';

/** New profiles (no finished run) start in Simple; everyone else keeps today's Detailed view. */
function defaultView(): ViewMode {
  return useProfileStore.getState().profile.history.length === 0 ? 'simple' : 'detailed';
}

export interface SoundPrefs {
  on: boolean | null;
  volume: number;
  clicks: boolean;
}

/** Resolves the default for `on: null`. */
export const soundIsOn = (s: SoundPrefs, reducedMotion: boolean): boolean => (s.on === null ? !reducedMotion : s.on);

function loadSound(v: unknown): SoundPrefs {
  const o = (v !== null && typeof v === 'object' ? v : {}) as Partial<SoundPrefs>;
  return {
    on: typeof o.on === 'boolean' ? o.on : null,
    volume: typeof o.volume === 'number' ? clampVolume(o.volume) : FEEL.defaultVolume,
    clicks: typeof o.clicks === 'boolean' ? o.clicks : false,
  };
}

function load(): PrefsPersisted {
  const v = readJson<Partial<PrefsPersisted>>(PREFS_KEY, {});
  return {
    pauseOnMoney: typeof v.pauseOnMoney === 'boolean' ? v.pauseOnMoney : true,
    shareNames: typeof v.shareNames === 'boolean' ? v.shareNames : false,
    sound: loadSound(v.sound),
    showAdvisor: typeof v.showAdvisor === 'boolean' ? v.showAdvisor : true,
    showGoals: typeof v.showGoals === 'boolean' ? v.showGoals : null,
    view: v.view === 'simple' || v.view === 'detailed' ? v.view : defaultView(),
    newsSeen: typeof v.newsSeen === 'string' ? v.newsSeen : null,
    yearCard: (YEAR_CARD_MODES as readonly unknown[]).includes(v.yearCard) ? (v.yearCard as YearCardMode) : 'yearly',
    showGoalBar: typeof v.showGoalBar === 'boolean' ? v.showGoalBar : true,
  };
}

function persist(p: PrefsPersisted): void {
  writeJson(PREFS_KEY, {
    pauseOnMoney: p.pauseOnMoney,
    shareNames: p.shareNames,
    sound: p.sound,
    showAdvisor: p.showAdvisor,
    showGoals: p.showGoals,
    view: p.view,
    yearCard: p.yearCard,
    showGoalBar: p.showGoalBar,
    newsSeen: p.newsSeen,
  } satisfies PrefsPersisted);
}

interface PrefsStore extends PrefsPersisted {
  setPauseOnMoney: (on: boolean) => void;
  setShareNames: (on: boolean) => void;
  setSound: (patch: Partial<SoundPrefs>) => void;
  setShowAdvisor: (on: boolean) => void;
  setShowGoals: (on: boolean) => void;
  setView: (view: ViewMode) => void;
  setNewsSeen: (id: string) => void;
  setYearCard: (mode: YearCardMode) => void;
  setShowGoalBar: (on: boolean) => void;
  /** Re-read storage (tests). */
  reload: () => void;
}

export const usePrefs = create<PrefsStore>((set, get) => ({
  ...load(),
  setPauseOnMoney: (pauseOnMoney) => {
    persist({ ...get(), pauseOnMoney });
    set({ pauseOnMoney });
  },
  setShareNames: (shareNames) => {
    persist({ ...get(), shareNames });
    set({ shareNames });
  },
  setSound: (patch) => {
    const sound = loadSound({ ...get().sound, ...patch });
    persist({ ...get(), sound });
    set({ sound });
  },
  setShowAdvisor: (showAdvisor) => {
    persist({ ...get(), showAdvisor });
    set({ showAdvisor });
  },
  setShowGoals: (showGoals) => {
    persist({ ...get(), showGoals });
    set({ showGoals });
  },
  setView: (view) => {
    persist({ ...get(), view });
    set({ view });
  },
  setNewsSeen: (newsSeen) => {
    persist({ ...get(), newsSeen });
    set({ newsSeen });
  },
  setYearCard: (yearCard) => {
    persist({ ...get(), yearCard });
    set({ yearCard });
  },
  setShowGoalBar: (showGoalBar) => {
    persist({ ...get(), showGoalBar });
    set({ showGoalBar });
  },
  reload: () => set(load()),
}));
