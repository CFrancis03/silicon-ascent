import { useMemo } from 'react';
import type { GameData, GameState } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtNum } from '../../format';
import { useGameStore } from '../../store';
import { maxQueue, queueEntries } from './model';
import { useTreeUi } from './uiStore';

export function QueuePanel({ game, data }: { game: GameState; data: GameData }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const select = useTreeUi((s) => s.select);
  const requestFocus = useTreeUi((s) => s.requestFocus);
  const entries = useMemo(() => queueEntries(game, data), [game, data]);
  return (
    <section className="panel tt-queue" aria-label="Research queue" data-tour="research-queue">
      <h3 className="panel-title">Research queue ({entries.length}/{maxQueue()})</h3>
      {entries.length === 0 ? (
        <p className="muted">Nothing queued. Select a technology and press Queue.</p>
      ) : (
        <ol className="tt-queue-list">
          {entries.map((q, i) => (
            <li key={q.id} className={q.active ? 'is-active' : ''}>
              <button type="button" className="link" onClick={() => { select(q.id); requestFocus(q.id); }}>{q.name}</button>
              <Tooltip content={<Breakdown rows={[['Cost now', `${fmtNum(q.cost, 1)} RP`], ['Progress', `${String(q.progressPct)}%`]]} total={['Status', q.active ? 'researching' : 'waiting']} />}>
                <span className="num">{q.active ? `${String(q.progressPct)}%` : 'waiting'}</span>
              </Tooltip>
              <span className="tt-queue-btns">
                <button type="button" aria-label={`Move ${q.name} up`} disabled={i === 0} onClick={() => dispatch({ type: 'queueResearch', nodeId: q.id, index: i - 1 })}>Up</button>
                <button type="button" aria-label={`Move ${q.name} down`} disabled={i === entries.length - 1} onClick={() => dispatch({ type: 'queueResearch', nodeId: q.id, index: i + 1 })}>Down</button>
                <button type="button" aria-label={`Cancel ${q.name}`} onClick={() => dispatch({ type: 'dequeueResearch', nodeId: q.id })}>Cancel</button>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
