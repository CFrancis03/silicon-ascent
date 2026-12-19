import { useEffect, useState } from 'react';
import { useGameStore } from '../store';
import { canvasToBlob, downloadBlob, renderShareCard, shareFileName } from './shareCard';

/** "Share" section on the end screen: preview, a hide-name checkbox, Save image and (when supported) Copy image. */
export function ShareCardPanel() {
  const g = useGameStore((s) => s.game);
  const pushToast = useGameStore((s) => s.pushToast);
  const [hideName, setHideName] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!g) return;
    let live = true;
    const root = document.querySelector('.app') ?? document.body;
    void renderShareCard(g, { showName: !hideName }, root)
      .then(canvasToBlob)
      .then((b) => {
        if (!live || !b) return;
        setBlob(b);
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(b);
        });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [g, hideName]);
  useEffect(() => () => setUrl((old) => {
    if (old) URL.revokeObjectURL(old);
    return null;
  }), []);
  if (!g?.outcome) return null;
  const canCopy = typeof ClipboardItem !== 'undefined' && typeof navigator !== 'undefined' && !!navigator.clipboard?.write;
  return (
    <section className="panel share-panel" aria-label="Share card" data-testid="share-panel">
      <h3 className="panel-title">Share</h3>
      {url ? <img className="share-preview" src={url} alt="Share card preview" width={600} height={315} /> : <p className="hint">Making the card...</p>}
      <div className="action-row">
        <button type="button" disabled={!blob} onClick={() => blob && downloadBlob(blob, shareFileName(g))}>Save image</button>
        {canCopy && (
          <button
            type="button"
            disabled={!blob}
            onClick={() => {
              if (!blob) return;
              navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(
                () => pushToast('info', 'Image copied'),
                () => pushToast('error', 'Could not copy the image. Use Save image.'),
              );
            }}
          >
            Copy image
          </button>
        )}
        <label className="check">
          <input type="checkbox" checked={hideName} onChange={(e) => setHideName(e.target.checked)} /> Hide company name
        </label>
      </div>
    </section>
  );
}
