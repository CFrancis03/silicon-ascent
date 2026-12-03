/** Scrolls the Office panel into view and focuses it (used by the "office is full" hints and toast). */
export function focusOffice(): void {
  const el = document.getElementById('office-panel');
  if (!el) return;
  el.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  el.focus({ preventScroll: true });
}
