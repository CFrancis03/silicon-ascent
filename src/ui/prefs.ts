// Player preferences kept in localStorage (never in game saves). Separate from the tips and theme keys.
import { create } from 'zustand';
import { readJson, writeJson } from './localSettings';

export const PREFS_KEY = 'silicon-ascent.prefs';

interface PrefsPersisted {
  /** Stop the clock when cash hits zero and when runway first drops under the alert threshold (M24 F1). Default on. */
  pauseOnMoney: boolean;
  /** M31: the "Fix next" advisor panel and its top bar chip. Default on for every difficulty. */
  showAdvisor: boolean;
  /** M31: garage goals. null = automatic (new profiles and tutorial runs see them). */
  showGoals: boolean | null;
}

function load(): PrefsPersisted {
  const v = readJson<Partial<PrefsPersisted>>(PREFS_KEY, {});
  return {
    pauseOnMoney: typeof v.pauseOnMoney === 'boolean' ? v.pauseOnMoney : true,
    showAdvisor: typeof v.showAdvisor === 'boolean' ? v.showAdvisor : true,
    showGoals: typeof v.showGoals === 'boolean' ? v.showGoals : null,
  };
}

interface PrefsStore extends PrefsPersisted {
  setPauseOnMoney: (on: boolean) => void;
  setShowAdvisor: (on: boolean) => void;
  setShowGoals: (on: boolean) => void;
  /** Re-read storage (tests). */
  reload: () => void;
}

export const usePrefs = create<PrefsStore>((set, get) => {
  const save = (patch: Partial<PrefsPersisted>): void => {
    const cur = get();
    writeJson(PREFS_KEY, { pauseOnMoney: cur.pauseOnMoney, showAdvisor: cur.showAdvisor, showGoals: cur.showGoals, ...patch } satisfies PrefsPersisted);
    set(patch);
  };
  return {
    ...load(),
    setPauseOnMoney: (pauseOnMoney) => save({ pauseOnMoney }),
    setShowAdvisor: (showAdvisor) => save({ showAdvisor }),
    setShowGoals: (showGoals) => save({ showGoals }),
    reload: () => set(load()),
  };
});
