import { usePrefs } from './prefs';
import { useEffect } from 'react';
import { useProductsUi } from './screens/products/uiStore';
import { useTreeUi } from './screens/techTree/uiStore';
import { SCREENS, TICK_MS, useGameStore } from './store';
import { useTipsStore } from './tutorial/tipsStore';

/** Advances the sim on an interval according to speed. */
export function useGameLoop(): void {
  const speed = useGameStore((s) => s.speed);
  const running = useGameStore((s) => s.game !== null);
  useEffect(() => {
    if (speed === 0 || !running) return;
    const id = setInterval(() => useGameStore.getState().tick(), TICK_MS[speed]);
    return () => clearInterval(id);
  }, [speed, running]);
}

function isTyping(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
}

function blurTyping(t: EventTarget | null): void {
  if (t instanceof HTMLElement) t.blur();
}

/** Escape closes the topmost overlay or selection. Returns whether anything was closed. */
function closeTopmost(): boolean {
  const st = useGameStore.getState();
  // L25: Escape dismisses a coach tip that is in the way.
  const tips = useTipsStore.getState();
  const tip = tips.queue[0];
  if (tip && !st.helpOpen) {
    tips.markSeen(tip.id);
    return true;
  }
  if (st.helpOpen) {
    st.setHelp(false);
    return true;
  }
  const pr = useProductsUi.getState();
  if (st.screen === 'products' && (pr.designer !== null || pr.selected !== null)) {
    if (pr.designer !== null) pr.closeDesigner();
    else pr.select(null);
    return true;
  }
  const tt = useTreeUi.getState();
  if (st.screen === 'tech' && tt.view === 'tree' && tt.focusBranch !== null) {
    tt.setFocusBranch(null);
    return true;
  }
  if (st.screen === 'tech' && tt.selected !== null) {
    tt.select(null);
    return true;
  }
  return false;
}

/**
 * Space = pause/resume, 1/2/3 = 1x/2x/4x, "." = one week, letters = screens, G = focus the tutorial card, ? = help, Esc = close.
 * While an event or offer is pending, digits belong to its choices (see choiceHotkeys).
 */
export function useHotkeys(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        // In a text box, Esc only leaves the box (the selection behind it stays); a second Esc closes things.
        if (isTyping(e.target) && !useGameStore.getState().helpOpen) blurTyping(e.target);
        else if (closeTopmost()) e.preventDefault();
        return;
      }
      if (isTyping(e.target)) return;
      const st = useGameStore.getState();
      if (e.key === '?') {
        e.preventDefault();
        st.setHelp(!st.helpOpen);
        return;
      }
      if (!st.game || st.helpOpen) return;
      if (e.key === 'g' || e.key === 'G') {
        const card = document.querySelector<HTMLElement>('[data-tutorial-card]');
        if (card) {
          e.preventDefault();
          card.focus();
        }
        return;
      }
      if (e.key === 'v' || e.key === 'V') {
        const pr = usePrefs.getState();
        pr.setView(pr.view === 'simple' ? 'detailed' : 'simple');
        return;
      }
      const pending = st.game.events.pending !== null;
      if (e.key === ' ') {
        e.preventDefault();
        st.togglePause();
      } else if (e.key === '.') st.stepWeek();
      else if (e.key === '1' || e.key === '2' || e.key === '3') {
        if (!pending) st.setSpeed(e.key === '1' ? 1 : e.key === '2' ? 2 : 4);
      } else {
        const screen = SCREENS.find((s) => s.key === e.key.toLowerCase());
        if (screen) st.setScreen(screen.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
