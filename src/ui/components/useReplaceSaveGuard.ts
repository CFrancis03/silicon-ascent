import { useCallback, useState } from 'react';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { ReplaceSaveConfirm } from './ReplaceSaveGuard';
import { slotMeta } from '../persistence';
import type { SlotMeta } from '../persistence';

/**
 * Starting or importing a run while an autosave exists would eventually replace it (the next autosave, or quitting).
 * `request(action)` runs the action at once when there is nothing to lose, else shows an inline confirm that names the
 * save (company, date, difficulty, Ironman / weekly) and offers to export it first.
 */
export function useReplaceSaveGuard(): { request: (action: () => void) => void; dialog: ReactNode } {
  const [pending, setPending] = useState<{ action: () => void; meta: SlotMeta } | null>(null);
  const request = useCallback((action: () => void) => {
    const meta = slotMeta('auto');
    if (!meta) action();
    else setPending({ action, meta });
  }, []);
  const dialog = pending
    ? createElement(ReplaceSaveConfirm, {
        meta: pending.meta,
        onConfirm: () => {
          const a = pending.action;
          setPending(null);
          a();
        },
        onCancel: () => setPending(null),
      })
    : null;
  return { request, dialog };
}

