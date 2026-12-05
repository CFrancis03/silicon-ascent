import { useMemo } from 'react';
import { eventHistory } from '../../sim';
import { formatDate } from '../format';
import { useGameStore } from '../store';

/** Past events and the choices made, newest first, then the general log. */
export function Events() {
  const game = useGameStore((s) => s.game);
  const log = useGameStore((s) => s.game?.log);
  const rows = useMemo(() => (game ? eventHistory(game) : []), [game?.events.history, game?.rivals, game?.company.staff, game?.products]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="dashboard">
      <section className="panel" aria-label="Event history" data-tour="event-history">
        <h2 className="panel-title">Events</h2>
        {rows.length === 0 ? (
          <p className="muted">Nothing has happened yet.</p>
        ) : (
          <ul className="log-list">
            {rows.map((h, i) => (
              <li key={`${String(h.tick)}-${h.eventId}-${String(i)}`} className={h.tone ? `log-${h.tone === 'mixed' ? 'info' : h.tone}` : undefined}>
                <span className="muted num" data-plain="">{formatDate(h.tick)}</span> <strong>{h.title}</strong>
                {': '}
                {h.choiceLabel === null ? 'dropped unanswered' : h.choiceLabel}
                {h.auto && h.choiceLabel !== null ? ' (decided automatically)' : ''}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="panel" aria-label="Full log">
        <h3 className="panel-title">Log</h3>
        <ul className="log-list">
          {[...(log ?? [])].reverse().map((l, i) => (
            <li key={`${String(l.tick)}-${String(i)}`} className={`log-${l.kind}`}>
              <span className="muted num" data-plain="">{formatDate(l.tick)}</span> {l.text}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
