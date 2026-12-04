import { useEffect } from 'react';
import { useGameStore } from '../store';

/** Digits 1-9 pick the choice shown with that number (choice.index + 1) in an open event or offer window. */
export function useChoiceHotkeys(choices: { index: number; available: boolean }[], pick: (index: number) => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
      if (useGameStore.getState().helpOpen) return; // the help overlay covers the choices
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      const c = choices.find((x) => x.index === Number(e.key) - 1);
      if (c?.available) {
        e.preventDefault();
        pick(c.index);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choices, pick]);
}
