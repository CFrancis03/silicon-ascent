import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { describeSave, downloadSave, loadFromSlot, slotMeta } from '../persistence';
import type { SlotMeta } from '../persistence';
import { formatDate } from '../format';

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
  const dialog = pending ? (
    <ReplaceSaveConfirm
      meta={pending.meta}
      onConfirm={() => {
        const a = pending.action;
        setPending(null);
        a();
      }}
      onCancel={() => setPending(null)}
    />
  ) : null;
  return { request, dialog };
}

export function ReplaceSaveConfirm({ meta, onConfirm, onCancel }: { meta: SlotMeta; onConfirm: () => void; onCancel: () => void }) {
  const ironman = meta.ironman === true;
  const doExport = () => {
    const r = loadFromSlot('auto');
    if (r.state) downloadSave(r.state);
  };
  return (
    <div className="confirm-box" role="alertdialog" aria-label="Replace the autosave?" data-testid="replace-save-confirm">
      <p>
        <strong>This replaces your autosave.</strong> You will lose: {describeSave(meta, formatDate)}.
        {ironman && ' Ironman runs cannot be restored once the autosave is overwritten (an older copy counts as a rollback).'} The old
        autosave is kept once as a backup under Continue, until another run replaces it.
      </p>
      <div className="action-row">
        <button type="button" onClick={doExport}>Export the autosave first</button>
        <button type="button" className="danger" onClick={onConfirm}>Replace it</button>
        <button type="button" onClick={onCancel} autoFocus>Cancel</button>
      </div>
    </div>
  );
}
