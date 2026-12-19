import { useEffect, useRef } from 'react';
import { useGameStore } from '../store';
import { eraCardText } from './eraCardText';
import { EraArt } from './eraArt';
import { useFeelUi } from './feelStore';

/** Full-screen card for an era change. The clock stays paused until Continue (Enter, Space, Esc or click). */
export function EraCard() {
  const card = useFeelUi((s) => s.eraCard);
  const cont = useFeelUi((s) => s.continueEra);
  const game = useGameStore((s) => s.game);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!card) return;
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    btn.current?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Tab') {
        e.preventDefault();
        btn.current?.focus();
        return;
      }
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        cont();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (returnTo?.isConnected) returnTo.focus();
    };
  }, [card, cont]);
  if (!card || !game) return null;
  const t = eraCardText(game);
  return (
    <div className="era-card" role="dialog" aria-modal="true" aria-label={`Era ${String(t.eraNumber)}: ${t.name}`} data-testid="era-card">
      <div className="era-card-body">
        <p className="era-card-kicker">Era {t.eraNumber} of {t.eraCount}</p>
        <h2 className="era-card-title">{t.name}</h2>
        <p className="era-card-year muted">{t.year}</p>
        <EraArt era={card.era} className="era-card-art" />
        <ul className="era-card-lines">
          {t.lines.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <button type="button" ref={btn} className="primary" onClick={cont}>Continue</button>
        <p className="hint">Enter, Space or Esc</p>
      </div>
    </div>
  );
}
