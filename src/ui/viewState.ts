// M32: Simple / Detailed state (the choice itself lives in prefs; "More" open state is session-only).
import { create } from 'zustand';
import { usePrefs } from './prefs';
import type { ViewMode } from './prefs';
import { stepOf } from './tutorial/steps';
import { useTutorialStore } from './tutorial/tutorialStore';

/** The view in force: the player's choice, except while an active tutorial step points at something only Detailed shows. */
export function useView(): ViewMode {
  const view = usePrefs((s) => s.view);
  const tutoring = useTutorialStore((s) => s.mode === 'active' && stepOf(s.chapter, s.step)?.needsDetailed === true);
  return tutoring ? 'detailed' : view;
}

/** Session-only open state of the per-screen "More" disclosures (never persisted). */
export const useViewUi = create<{ open: Record<string, boolean>; setOpen: (id: string, on: boolean) => void }>((set) => ({
  open: {},
  setOpen: (id, on) => set((s) => ({ open: { ...s.open, [id]: on } })),
}));
