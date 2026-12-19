import { useEffect, useRef } from 'react';
import { useGameStore } from '../store';
import { useDialogFocus } from './useDialogFocus';

/** L5: stops the clock when a moonshot roll fails and says what failed, its chance and what raises it. Display and queue only. */
export function MoonshotFailDialog() {
  const notice = useGameStore((s) => s.moonshotNotice);
  const dismiss = useGameStore((s) => s.dismissMoonshotNotice);
  const dispatchQuiet = useGameStore((s) => s.dispatchQuiet);
  const pushToast = useGameStore((s) => s.pushToast);
  const setScreen = useGameStore((s) => s.setScreen);
  const ref = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, !!notice);
  useEffect(() => {
    if (!notice) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [notice, dismiss]);
  if (!notice) return null;
  const queueAll = (): void => {
    let added = 0;
    let error: string | null = null;
    for (const nodeId of notice.queueIds) {
      const r = dispatchQuiet({ type: 'queueResearch', nodeId, index: null });
      if (r && r.error === null) added += 1;
      else if (r) error = r.error;
    }
    pushToast(error && added === 0 ? 'error' : 'info', `Queued ${String(added)} technolog${added === 1 ? 'y' : 'ies'}${error ? `. ${error}` : '.'}`);
    dismiss();
  };
  return (
    <div className="modal-backdrop">
      <div ref={dialogRef} className="modal panel tone-bad" role="alertdialog" aria-modal="true" aria-label={`${notice.name} failed`} data-testid="moonshot-fail">
        <h2>{notice.name} failed</h2>
        <p>{notice.text}</p>
        {notice.raisers.length > 0 && notice.queueIds.length > 1 && (
          <p className="hint">
            Queue with prerequisites adds {String(notice.queueIds.length)} technolog{notice.queueIds.length === 1 ? 'y' : 'ies'}: the chance techs, what they need first, then the retry.
          </p>
        )}
        <div className="offer-choices">
          <button type="button" ref={ref} data-autofocus onClick={dismiss}>Close and keep playing</button>
          {notice.queueIds.length > 0 && (
            <button type="button" onClick={queueAll} data-testid="moonshot-queue">
              Queue chance techs with prerequisites
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setScreen('tech');
              dismiss();
            }}
          >
            Open the Tech Tree
          </button>
        </div>
      </div>
    </div>
  );
}
