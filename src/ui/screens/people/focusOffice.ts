import { useViewUi } from '../../viewState';
import { prefersReducedMotion } from '../../feel/useReducedMotion';

/** Scrolls the Office panel into view and focuses it (used by the "office is full" hints and toast). In Simple the panel sits under "More": open it first. */
export function focusOffice(): void {
  const go = (): boolean => {
    const el = document.getElementById('office-panel');
    if (!el) return false;
    el.scrollIntoView?.({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
    return true;
  };
  if (go()) return;
  useViewUi.getState().setOpen('people', true);
  requestAnimationFrame(() => requestAnimationFrame(() => void go()));
}
