import { useEffect } from 'react';
import { SCREENS, TICK_MS, useGameStore } from './store';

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

/** Space = pause/resume, 1/2/3 = 1x/2x/4x, letters = screens. */
export function useHotkeys(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const st = useGameStore.getState();
      if (!st.game) return;
      if (e.key === ' ') {
        e.preventDefault();
        st.togglePause();
      } else if (e.key === '1') st.setSpeed(1);
      else if (e.key === '2') st.setSpeed(2);
      else if (e.key === '3') st.setSpeed(4);
      else {
        const screen = SCREENS.find((s) => s.key === e.key.toLowerCase());
        if (screen) st.setScreen(screen.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
