// M32: Simple / Detailed state (the choice itself lives in prefs; "More" open state is session-only).
import { create } from 'zustand';
import { usePrefs } from './prefs';
import type { ViewMode } from './prefs';
import { useTutorialStore } from './tutorial/tutorialStore';

/** The view in force. An active tutorial step shows the full screen, so every tutorial anchor is on it. */
export function useView(): ViewMode {
  const view = usePrefs((s) => s.view);
  const tutoring = useTutorialStore((s) => s.mode === 'active');
  return tutoring ? 'detailed' : view;
}

/** Session-only open state of the per-screen "More" disclosures (never persisted). */
export const useViewUi = create<{ open: Record<string, boolean>; setOpen: (id: string, on: boolean) => void }>((set) => ({
  open: {},
  setOpen: (id, on) => set((s) => ({ open: { ...s.open, [id]: on } })),
}));
