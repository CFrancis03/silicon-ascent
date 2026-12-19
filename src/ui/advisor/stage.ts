// M31: "Go" on an advice item opens the target screen with the fix staged (prefilled, never applied).
// The player confirms with the screen's usual button, so its runway preview shows the cost.
import { create } from 'zustand';
import type { Advice } from '../../sim';
import { useGameStore } from '../store';
import { useProductsUi } from '../screens/products/uiStore';
import { useTreeUi } from '../screens/techTree/uiStore';

interface StageStore {
  staged: Advice | null;
  /** Bumped on each Go so a screen can react even to the same advice twice. */
  seq: number;
  stage: (a: Advice) => void;
  clear: () => void;
}

export const useAdvisorStage = create<StageStore>((set) => ({
  staged: null,
  seq: 0,
  stage: (staged) => set((s) => ({ staged, seq: s.seq + 1 })),
  clear: () => set({ staged: null }),
}));

// Staging ends when the player leaves the target screen.
useGameStore.subscribe((s, prev) => {
  if (s.screen === prev.screen) return;
  const st = useAdvisorStage.getState().staged;
  if (st && st.screen !== s.screen) useAdvisorStage.getState().clear();
});

/** The ids a staged fix acts on (fire / assignMany), for the People screen's selection. */
export function stagedPeople(a: Advice | null): string[] {
  if (!a) return [];
  const ids: string[] = [];
  for (const f of a.fix) {
    if (f.type === 'fire') ids.push(f.employeeId);
    else if (f.type === 'assignMany') ids.push(...f.employeeIds);
  }
  return ids;
}

/** An anchor that exists only in some states falls back to its panel (Finance has no `runway` card; `marketing` needs a selected product). */
const FALLBACK: Record<string, string> = { runway: 'money', marketing: 'product-list' };

/** Brings the anchored element into view once the screen has rendered. */
export function revealAnchor(anchor: string | null): void {
  if (!anchor) return;
  const run = (): void => {
    const find = (a: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-tour="${a}"]`);
    const el = find(anchor) ?? (FALLBACK[anchor] ? find(FALLBACK[anchor]) : null);
    el?.scrollIntoView?.({ block: 'nearest' });
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(run));
  else run();
}

/** Go: open the screen, stage the fix, scroll to the anchor. Applies nothing. */
export function goAdvice(a: Advice): void {
  useAdvisorStage.getState().stage(a);
  const products = useProductsUi.getState();
  if (a.screen === 'products') {
    const design = a.fix.some((f) => f.type === 'designProduct');
    if (design) products.openDesigner();
    else {
      const pid = a.fix.map((f) => (f.type === 'setMarketing' || f.type === 'setDevMode' ? f.productId : f.type === 'assignMany' && f.assignment.kind === 'product' ? f.assignment.productId : null)).find((x) => x !== null);
      if (pid) products.select(pid);
    }
  }
  if (a.screen === 'tech') {
    const q = a.fix.find((f) => f.type === 'queueResearch');
    if (q) {
      useTreeUi.getState().select(q.nodeId);
      useTreeUi.getState().requestFocus(q.nodeId);
    }
  }
  useGameStore.getState().setScreen(a.screen);
  revealAnchor(a.focus);
}

/** A goal's Go: just the screen and anchor. */
export function goScreen(screen: Advice['screen'], focus: string | null): void {
  useGameStore.getState().setScreen(screen);
  revealAnchor(focus);
}
