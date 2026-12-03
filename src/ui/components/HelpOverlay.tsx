import { useEffect, useRef } from 'react';
import { SHORTCUT_GROUPS } from '../shortcuts';
import { useGameStore } from '../store';

/** "?" overlay listing every keyboard shortcut. Esc or the Close button dismisses it. */
export function HelpOverlay() {
  const open = useGameStore((s) => s.helpOpen);
  const setHelp = useGameStore((s) => s.setHelp);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <div className="modal-backdrop help-backdrop" onClick={() => setHelp(false)}>
      <div className="modal panel help-overlay" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={(e) => e.stopPropagation()}>
        <h2>Keyboard shortcuts</h2>
        <div className="help-groups">
          {SHORTCUT_GROUPS.map((g) => (
            <section key={g.title}>
              <h3 className="panel-title">{g.title}</h3>
              <dl className="help-list">
                {g.items.map((it) => (
                  <div className="help-row" key={it.label}>
                    <dt>
                      {it.keys.map((k) => (
                        <kbd key={k}>{k}</kbd>
                      ))}
                    </dt>
                    <dd>{it.label}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <button type="button" ref={closeRef} className="primary" onClick={() => setHelp(false)}>Close (Esc)</button>
      </div>
    </div>
  );
}
