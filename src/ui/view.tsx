// M32: Simple / Detailed. Simple hides numbers, never actions: whatever it drops sits in a "More" disclosure.
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { Collapsible } from './components/Collapsible';
import { useView, useViewUi } from './viewState';

/** Children render in Detailed only. */
export function DetailOnly({ children }: { children: ReactNode }) {
  return useView() === 'detailed' ? <>{children}</> : null;
}

/** Children render in Simple only. */
export function SimpleOnly({ children }: { children: ReactNode }) {
  return useView() === 'simple' ? <>{children}</> : null;
}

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
