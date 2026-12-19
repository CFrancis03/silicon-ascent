import { useEffect, useRef, useState } from 'react';
import { buildRunSummary } from '../runSummary';
import { usePrefs } from '../prefs';
import { useGameStore } from '../store';

/** "Copy run summary" button with the names checkbox. Falls back to a selected read-only textarea. Only in a game. */
export function CopyRunSummary() {
  const g = useGameStore((s) => s.game);
  const pushToast = useGameStore((s) => s.pushToast);
  const names = usePrefs((s) => s.shareNames);
  const setNames = usePrefs((s) => s.setShareNames);
  const [fallback, setFallback] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (fallback !== null) area.current?.select();
  }, [fallback]);
  if (!g) return null;
  const copy = (): void => {
    const text = buildRunSummary(g, { names });
    const clip = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
    if (!clip) {
      setFallback(text);
      return;
    }
    clip.writeText(text).then(
      () => {
        setFallback(null);
        pushToast('info', 'Run summary copied');
      },
      () => setFallback(text),
    );
  };
  return (
    <span className="copy-summary">
      <button type="button" onClick={copy}>Copy run summary</button>
      <label className="check">
        <input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} /> Include company and founder names
      </label>
      {fallback !== null && (
        <>
          <textarea ref={area} readOnly rows={6} cols={44} value={fallback} aria-label="Run summary" />
          <span className="hint"> Press Ctrl+C</span>
        </>
      )}
    </span>
  );
}
