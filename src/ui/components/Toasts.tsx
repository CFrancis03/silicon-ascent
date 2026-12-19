import { useEffect } from 'react';
import { useGameStore } from '../store';
import type { Toast } from '../store';
import { focusOffice } from '../screens/people/focusOffice';
import { useFeelUi } from '../feel/feelStore';
import { goAdvice } from '../advisor/stage';

function ToastItem({ t }: { t: Toast }) {
  const dismiss = useGameStore((s) => s.dismissToast);
  useEffect(() => {
    const id = setTimeout(() => dismiss(t.id), 5000);
    return () => clearTimeout(id);
  }, [t.id, dismiss]);
  return (
    <div className={`toast toast-${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
      {t.text}
      {(t.count ?? 1) > 1 && <span className="toast-count"> (x{t.count})</span>}
      {t.advice && (
        <button
          type="button"
          className="link"
          onClick={() => {
            if (t.advice) goAdvice(t.advice);
            dismiss(t.id);
          }}
        >
          {' '}Go
        </button>
      )}
      {t.kind === 'error' && /office is full|is full \(/i.test(t.text) && (
        <button
          type="button"
          className="link"
          onClick={() => {
            useGameStore.getState().setScreen('people');
            setTimeout(focusOffice, 50);
            dismiss(t.id);
          }}
        >
          {' '}Open the Office panel
        </button>
      )}
      <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)}>x</button>
    </div>
  );
}

export function Toasts() {
  const toasts = useGameStore((s) => s.toasts);
  // The era card is the ceremony: toasts wait (their 5 s timers start once it closes) instead of covering its hint.
  const held = useFeelUi((s) => s.eraCard !== null);
  return (
    <div className="toasts" aria-live="polite">
      {held ? null : toasts.map((t) => <ToastItem key={t.id} t={t} />)}
    </div>
  );
}
