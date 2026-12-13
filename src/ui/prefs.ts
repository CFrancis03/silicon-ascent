// Player preferences kept in localStorage (never in game saves). Separate from the tips and theme keys.
import { create } from 'zustand';
import { readJson, writeJson } from './localSettings';

export const PREFS_KEY = 'silicon-ascent.prefs';

interface PrefsPersisted {
  /** Stop the clock when cash hits zero and when runway first drops under the alert threshold (M24 F1). Default on. */
  pauseOnMoney: boolean;
}

function load(): PrefsPersisted {
  const v = readJson<Partial<PrefsPersisted>>(PREFS_KEY, {});
  return { pauseOnMoney: typeof v.pauseOnMoney === 'boolean' ? v.pauseOnMoney : true };
}

interface PrefsStore extends PrefsPersisted {
  setPauseOnMoney: (on: boolean) => void;
  /** Re-read storage (tests). */
  reload: () => void;
}

export const usePrefs = create<PrefsStore>((set) => ({
  ...load(),
  setPauseOnMoney: (pauseOnMoney) => {
    writeJson(PREFS_KEY, { pauseOnMoney } satisfies PrefsPersisted);
    set({ pauseOnMoney });
  },
  reload: () => set(load()),
}));
