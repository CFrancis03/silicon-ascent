// M32: Simple / Detailed. Simple hides numbers, never actions: whatever it drops sits in a "More" disclosure.
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { usePrefs } from './prefs';
import type { ViewMode } from './prefs';
import { Collapsible } from './components/Collapsible';

export function useView(): ViewMode {
  return usePrefs((s) => s.view);
}

/** Children render in Detailed only. */
export function DetailOnly({ children }: { children: ReactNode }) {
  return useView() === 'detailed' ? <>{children}</> : null;
}

/** Children render in Simple only. */
export function SimpleOnly({ children }: { children: ReactNode }) {
  return useView() === 'simple' ? <>{children}</> : null;
}

/** Session-only open state of the per-screen "More" disclosures (never persisted). */
export const useViewUi = create<{ open: Record<string, boolean>; setOpen: (id: string, on: boolean) => void }>((set) => ({
  open: {},
  setOpen: (id, on) => set((s) => ({ open: { ...s.open, [id]: on } })),
}));

/** A closed disclosure in Simple, a plain fragment in Detailed. */
export function More({ id, title = 'More', children }: { id: string; title?: string; children: ReactNode }) {
  const view = useView();
  const open = useViewUi((s) => s.open[id] ?? false);
  const setOpen = useViewUi((s) => s.setOpen);
  if (view === 'detailed') return <Fragment>{children}</Fragment>;
  return (
    <Collapsible title={title} open={open} onOpenChange={(o) => setOpen(id, o)} className="more-box" headingLevel={3}>
      {children}
    </Collapsible>
  );
}

