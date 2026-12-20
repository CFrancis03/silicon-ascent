import { downloadSave, describeSave, loadFromSlot } from '../persistence';
import type { SlotMeta } from '../persistence';
import { formatDate } from '../format';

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
