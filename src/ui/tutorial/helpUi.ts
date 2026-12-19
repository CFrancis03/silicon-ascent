// Which Help tab was open last (kept for the session).
import { create } from 'zustand';

export type HelpTab = 'learn' | 'tutorial' | 'shortcuts' | 'privacy' | 'news';

interface HelpUi {
  tab: HelpTab;
  setTab: (t: HelpTab) => void;
}
export const useHelpUi = create<HelpUi>((set) => ({ tab: 'learn', setTab: (tab) => set({ tab }) }));
