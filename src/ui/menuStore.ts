// Which tab of the start screen is open (play / founder tree / achievements / legacy). UI-only state.
import { create } from 'zustand';

export type MenuTab = 'play' | 'founder' | 'achievements' | 'legacy';
export const MENU_TABS: { id: MenuTab; label: string }[] = [
  { id: 'play', label: 'New game' },
  { id: 'founder', label: 'Founder tree' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'legacy', label: 'Legacy' },
];

interface MenuStore {
  tab: MenuTab;
  setTab: (tab: MenuTab) => void;
}

export const useMenuStore = create<MenuStore>((set) => ({ tab: 'play', setTab: (tab) => set({ tab }) }));
