// Shared modal behaviour: move focus in on open, keep Tab inside, close on Escape, give focus back on close.
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

export const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]';

/** Visible, tabbable elements inside `root`, in DOM order. */
export function tabbables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && el.getAttribute('aria-hidden') !== 'true');
}

/** The next element for a Tab press inside `items`, or null when the browser may move focus on its own. */
export function trapTarget(items: readonly HTMLElement[], active: Element | null, shift: boolean, contains: boolean): HTMLElement | null {
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return null;
  if (!contains) return first;
  if (shift && active === first) return last;
  if (!shift && active === last) return first;
  return null;
}

/**
 * Attach to the dialog element. `onEscape` is optional: forced-choice dialogs (events, offers) leave it out so Escape
 * never decides for the player. `initial` picks the element to focus (default: the first `[data-autofocus]`, else the first tabbable).
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, active: boolean, onEscape?: () => void): void {
  const esc = useRef(onEscape);
  useEffect(() => {
    esc.current = onEscape;
  });
  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root) return;
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!root.contains(document.activeElement)) {
      const target = root.querySelector<HTMLElement>('[data-autofocus]') ?? tabbables(root)[0] ?? root;
      if (target === root && !root.hasAttribute('tabindex')) root.tabIndex = -1;
      target.focus();
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && esc.current) {
        e.preventDefault();
        esc.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const r = ref.current;
      if (!r) return;
      const to = trapTarget(tabbables(r), document.activeElement, e.shiftKey, r.contains(document.activeElement));
      if (to) {
        e.preventDefault();
        to.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (returnTo?.isConnected) returnTo.focus();
    };
  }, [active, ref]);
}
