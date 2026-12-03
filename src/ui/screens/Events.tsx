import { gameData } from '../../data';
import { formatDate } from '../format';
import { useGameStore } from '../store';

/** Past events and the choices made, newest first, then the general log. */
export function Events() {
  const history = useGameStore((s) => s.game?.events.history);
  const log = useGameStore((s) => s.game?.log);
  const rows = [...(history ?? [])].reverse();
  return (
    <div className="dashboard">
      <section className="panel" aria-label="Event history">
        <h2 className="panel-title">Events</h2>
        {rows.length === 0 ? (
          <p className="muted">Nothing has happened yet.</p>
        ) : (
          <ul className="log-list">
            {rows.map((h, i) => {
              const def = gameData.events.find((e) => e.id === h.eventId);
              const choice = h.choiceIndex < 0 ? null : (def?.choices[h.choiceIndex]?.label ?? `Choice ${String(h.choiceIndex + 1)}`);
              return (
                <li key={`${String(h.tick)}-${h.eventId}-${String(i)}`} className={def ? `log-${def.tone === 'mixed' ? 'info' : def.tone}` : undefined}>
                  <span className="muted num">{formatDate(h.tick)}</span> <strong>{def?.title ?? h.eventId}</strong>
                  {': '}
                  {choice === null ? 'dropped unanswered' : choice}
                  {h.auto && choice !== null ? ' (decided automatically)' : ''}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="panel" aria-label="Full log">
        <h3 className="panel-title">Log</h3>
        <ul className="log-list">
          {[...(log ?? [])].reverse().map((l, i) => (
            <li key={`${String(l.tick)}-${String(i)}`} className={`log-${l.kind}`}>
              <span className="muted num">{formatDate(l.tick)}</span> {l.text}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
