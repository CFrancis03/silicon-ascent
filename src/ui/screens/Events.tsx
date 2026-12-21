import { EmptyState } from '../art/EmptyState';
import { useMemo } from 'react';
import { activeEffects, eventHistory } from '../../sim';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { formatDate } from '../format';
import { collapsePayPolicy, compactLogMoney } from '../logView';
import { useGameStore } from '../store';
import { More } from '../view';
import { useView } from '../viewState';
import { effectWeeksLeftText, startEffectTitle, weeklyEffectTitle } from '../weekly';

function Legend({ items, note }: { items: [string, string][]; note: string }) {
  return (
    <p className="log-legend muted" aria-label="Colour legend">
      {items.map(([cls, label]) => (
        <span key={cls} className={`log-legend-item ${cls}`}><i className="log-swatch" aria-hidden="true" />{label}</span>
      ))}
      <span>{note}</span>
    </p>
  );
}

/** Past events and the choices made, newest first, then the general log. */
export function Events() {
  const game = useGameStore((s) => s.game);
  const log = useGameStore((s) => s.game?.log);
  const logRows = useMemo(() => collapsePayPolicy(log ?? []).reverse(), [log]);
  const rows = useMemo(() => (game ? eventHistory(game) : []), [game?.events.history, game?.rivals, game?.company.staff, game?.products]); // eslint-disable-line react-hooks/exhaustive-deps
  const simple = useView() === 'simple';
  const sprintRun = (game?.meta.weekly?.sprint ?? null) !== null;
  const active = useMemo(() => (game ? activeEffects(game) : []), [game?.events.activeMods, game?.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="dashboard">
      <section className="panel" aria-label="Active effects" data-tour="active-effects">
        <h3 className="panel-title">{simple ? 'Effects' : 'Active effects'}</h3>
        {active.length === 0 ? (
          <p className="muted">{simple ? 'None.' : 'No timed event effects are running.'}</p>
        ) : (
          <ul className="log-list">
            {active.map((a0) => {
              const a = { ...a0, title: weeklyEffectTitle(a0.eventId) ?? startEffectTitle(a0.eventId, a0.key, sprintRun) ?? a0.title };
              return (
              <li key={`${a.eventId}-${a.key}`}>
                <strong>{a.label} {a.valueText}</strong> from {a.title}: <Tooltip content={<Breakdown rows={[['Effect', `${a.label} ${a.valueText}`], ['From', a.title]]} total={['Weeks left', effectWeeksLeftText(a.eventId, a.weeksLeft)]} />}>
                  <span className="num">{effectWeeksLeftText(a.eventId, a.weeksLeft)}</span>
                </Tooltip>
              </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="panel" aria-label="Event history" data-tour="event-history">
        <h2 className="panel-title">Events</h2>
        <div className="detail-only">
          <Legend
            items={[['log-good', 'Good news'], ['log-bad', 'Bad news'], ['', 'Mixed']]}
            note="Colour is the event."
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState kind="events" title="Nothing has happened yet." />
        ) : (
          <ul className="log-list">
            {(simple ? rows.slice(0, 5) : rows).map((h, i) => (
              <li key={`${String(h.tick)}-${h.eventId}-${String(i)}`} className={h.tone ? `log-${h.tone === 'mixed' ? 'info' : h.tone}` : undefined}>
                <span className="muted num" data-plain="">{formatDate(h.tick)}</span> <strong>{h.title}</strong>
                {': '}
                {h.choiceLabel === null ? 'dropped unanswered' : h.choiceLabel}
                {h.auto && h.choiceLabel !== null ? simple ? '' : ' (auto)' : ''}
              </li>
            ))}
          </ul>
        )}
      </section>
      <More id="events" title="Full log">
      <section className="panel" aria-label="Full log">
        <h3 className="panel-title">Log</h3>
        <Legend items={[['log-good', 'Good'], ['log-bad', 'Bad'], ['log-warning', 'Warning'], ['', 'Info']]} note="Colour is how the entry affects you." />
        <ul className="log-list">
          {logRows.map((l, i) => (
            <li key={`${String(l.tick)}-${String(i)}`} className={`log-${l.kind}`}>
              <span className="muted num" data-plain="">{formatDate(l.tick)}</span> {compactLogMoney(l.text)}
            </li>
          ))}
        </ul>
      </section>
      </More>
    </div>
  );
}
