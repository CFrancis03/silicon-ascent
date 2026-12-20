import { EmptyState } from '../../art/EmptyState';
import { useMemo } from 'react';
import { BALANCE } from '../../../data/balance';
import { researchBanks, researchQueueWhy } from '../../../sim';
import type { GameData, GameState } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtNum, fmtWeeks } from '../../format';
import { useGameStore } from '../../store';
import { maxQueue, queueEntries } from './model';
import { useTreeUi } from './uiStore';

export function QueuePanel({ game, data }: { game: GameState; data: GameData }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const select = useTreeUi((s) => s.select);
  const requestFocus = useTreeUi((s) => s.requestFocus);
  const entries = useMemo(() => queueEntries(game, data), [game, data]);
  const why = useMemo(() => new Map(researchQueueWhy(game, data).map((w) => [w.nodeId, w])), [game, data]);
  const etaOf = (id: string): number | null => why.get(id)?.etaWeeks ?? null;
  const banks = useMemo(() => researchBanks(game).filter((b) => b.bank >= 1 || b.rate > 0), [game]);
  // M39 F2: nodes running in an overflow lane (outside the slots).
  const laneIds = new Set(Object.values(game.research.lanes).filter((id): id is string => id !== null && !game.research.active.includes(id)));
  const L = BALANCE.research.lanes;
  return (
    <section className="panel tt-queue" aria-label="Research queue" data-tour="research-queue">
      <h3 className="panel-title">
        {/* M39 F3: the payout rule sits in the header's tooltip (the early Tech Tree has no word budget left for it). */}
        <Tooltip content={<span data-testid="queue-payout">Each tech takes at least {BALANCE.research.minWeeks} weeks{L.openFrac <= 1 ? '; a full bank opens its own lane.' : '.'}</span>}>
          <span>Research queue ({entries.length}/{maxQueue()})</span>
        </Tooltip>
      </h3>
      {banks.length > 0 && (
        <ul className="tt-banks detail-only" aria-label="RP banks">
          {banks.map((b) => (
            <li key={b.discipline} className={b.atCap ? 'is-full' : b.nearCap ? 'is-near' : ''}>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Banked', `${fmtNum(b.bank, 1)} RP`],
                      ['Earning', `${fmtNum(b.rate, 2)} RP / week`],
                      ['Cap', `${fmtNum(b.cap, 0)} RP (${String(BALANCE.research.bankCapWeeks)} weeks of income, at least ${String(BALANCE.research.bankCapFloor)} RP / week)`],
                      ...(L.openFrac <= 1 ? ([['Lane opens at', `${fmtNum(L.openFrac * b.cap, 0)} RP, when no slot works in this field`]] as [string, string][]) : []),
                    ]}
                    total={['Lost next week', `${fmtNum(b.lostNextWeek, 1)} RP`]}
                  />
                }
              >
                <span><span className="bank-disc">{b.discipline}</span> bank {Math.round(b.bank)} / {Math.round(b.cap)}{b.nearCap ? ': points above the cap are lost' : ''}</span>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
      {entries.length === 0 ? (
        <EmptyState kind="research" title="Nothing queued" hint="Select a technology and press Queue." />
      ) : (
        <ol className="tt-queue-list">
          {entries.map((q, i) => (
            <li key={q.id} className={q.active || laneIds.has(q.id) ? 'is-active' : ''}>
              <button type="button" className="link" onClick={() => { select(q.id); requestFocus(q.id); }}>{q.name}</button>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Cost now', `${fmtNum(q.cost, 1)} RP`],
                      ['Progress', `${String(q.progressPct)}%`],
                      ['ETA (bank, rate, slots, queue order)', etaOf(q.id) === null ? 'not within 10 years' : fmtWeeks(etaOf(q.id) ?? 0)],
                    ]}
                    total={['Status', q.active ? 'researching' : laneIds.has(q.id) ? 'researching in its own lane (a full bank)' : 'waiting']}
                  />
                }
              >
                <span className="num">{q.active ? `${String(q.progressPct)}%` : laneIds.has(q.id) ? `lane, ${String(q.progressPct)}%` : 'waiting'}{etaOf(q.id) !== null ? `, ${fmtWeeks(etaOf(q.id) ?? 0)}` : ''}</span>
              </Tooltip>
              {why.get(q.id)?.reason && <span className="tt-queue-why muted">{why.get(q.id)?.reason}</span>}
              {(why.get(q.id)?.unqueuedPrereqs.length ?? 0) > 0 && (
                <span className="tt-queue-why">
                  {why.get(q.id)?.unqueuedPrereqs.slice(0, 2).map((p) => (
                    <button key={p.id} type="button" className="link" onClick={() => dispatch({ type: 'queueResearch', nodeId: p.id, index: i })}>
                      Queue {p.name} first
                    </button>
                  ))}
                </span>
              )}
              <span className="tt-queue-btns">
                <button type="button" aria-label={`Move ${q.name} up`} disabled={i === 0} onClick={() => dispatch({ type: 'queueResearch', nodeId: q.id, index: i - 1 })} title="Move up">↑</button>
                <button type="button" aria-label={`Move ${q.name} down`} disabled={i === entries.length - 1} onClick={() => dispatch({ type: 'queueResearch', nodeId: q.id, index: i + 1 })} title="Move down">↓</button>
                <button type="button" aria-label={`Cancel ${q.name}`} onClick={() => dispatch({ type: 'dequeueResearch', nodeId: q.id })}>Cancel</button>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
