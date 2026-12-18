// Player preferences kept in localStorage (never in game saves). Separate from the tips and theme keys.
import { create } from 'zustand';
import { readJson, writeJson } from './localSettings';

export const PREFS_KEY = 'silicon-ascent.prefs';

interface PrefsPersisted {
  /** Stop the clock when cash hits zero and when runway first drops under the alert threshold (M24 F1). Default on. */
  pauseOnMoney: boolean;
  /** Include company and founder names in the run summary (M34). Default off. */
  shareNames: boolean;
}

function load(): PrefsPersisted {
  const v = readJson<Partial<PrefsPersisted>>(PREFS_KEY, {});
  return {
    pauseOnMoney: typeof v.pauseOnMoney === 'boolean' ? v.pauseOnMoney : true,
    shareNames: typeof v.shareNames === 'boolean' ? v.shareNames : false,
  };
}

function persist(p: PrefsPersisted): void {
  writeJson(PREFS_KEY, { pauseOnMoney: p.pauseOnMoney, shareNames: p.shareNames } satisfies PrefsPersisted);
}

interface PrefsStore extends PrefsPersisted {
  setPauseOnMoney: (on: boolean) => void;
  setShareNames: (on: boolean) => void;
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
  reload: () => set(load()),
}));
