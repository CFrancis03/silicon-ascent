// The garage goal checklist (M31 spec §4): six lines for the first two years, garage era only.
import { useView } from '../viewState';
import { useEffect, useMemo } from 'react';
import { garageGoals } from '../../sim';
import type { GameState, GarageGoal } from '../../sim';
import { ALERTS } from '../../data/balance';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney } from '../format';
import { runKeyOf } from '../tutorial/tutorialStore';
import { GOALS_DONE_WEEKS, useGoalsStore } from './goalsStore';
import { useGoalsVisible } from './useGoalsVisible';
import { goScreen } from './stage';
import './advisor.css';

const HINT: Record<string, (g: GameState) => string> = {
  hire: () => 'Needs a non-founder engineer on staff.',
  research: (g) => `Technologies finished: ${String(g.research.purchasedCount)}.`,
  ship: (g) => `Products launched: ${String(g.products.filter((p) => p.launchedTick !== null).length)}.`,
  sell: (g) => `Revenue last week ${fmtMoney(g.company.revenueLastWeek)}; the goal is ${fmtMoney(ALERTS.checklist.sellWeekly)}.`,
  'break-even': (g) => `Closed quarters: ${String(g.finance.quarters.length)}. One must have a profit and some revenue.`,
  fund: (g) => `Rounds raised: ${String(g.finance.rounds.length)}, or cash for ${String(ALERTS.checklist.fundWeeks)} weeks of costs while not losing money.`,
};

export function GarageGoals({ g }: { g: GameState }) {
  const simple = useView() === 'simple';
  const visible = useGoalsVisible(g);
  const runKey = runKeyOf(g);
  const raw = useMemo(() => garageGoals(g), [g]);
  const latch = useGoalsStore((s) => s.latch);
  const latched = useGoalsStore((s) => s);
  const setHidden = useGoalsStore((s) => s.setHidden);
  const mine = latched.runKey === runKey ? latched : null;
  const metNow = raw.filter((x) => x.met).map((x) => x.id);
  const key = metNow.join(',');
  useEffect(() => {
    if (raw.length > 0) latch(runKey, metNow, raw.length, g.tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, key, raw.length]);
  if (raw.length === 0 || !visible) return null;
  const done = new Set([...(mine?.done ?? []), ...metNow]);
  const goals: (GarageGoal & { done: boolean })[] = raw.map((x) => ({ ...x, done: done.has(x.id) }));
  const count = goals.filter((x) => x.done).length;
  const finishedAt = mine?.allDoneTick ?? (count === goals.length ? g.tick : null);
  if (finishedAt !== null && g.tick - finishedAt > GOALS_DONE_WEEKS) return null;
  const hidden = mine?.hidden ?? false;
  return (
    <section className="panel goal-panel" aria-label="Garage goals" data-tour="garage-goals">
      <div className="goal-head">
        <h3 className="panel-title">{count === goals.length ? 'Garage done.' : 'Garage goals'}</h3>
        <span className="muted">
          <Tooltip content={<Breakdown rows={[['Goals met', String(count)], ['Goals in all', String(goals.length)]]} />}>
            <span className="num">{count} / {goals.length}</span>
          </Tooltip>{' '}
          <button type="button" className="link detail-only" aria-expanded={!hidden} onClick={() => setHidden(!hidden)}>
            {hidden ? 'Show' : 'Hide'}
          </button>
        </span>
      </div>
      {!hidden && (
        <ul className="goal-list">
          {(simple ? goals.filter((x) => !x.done).slice(0, 2) : goals).map((x) => (
            <li key={x.id} className={`goal-row${x.done ? ' is-done' : ''}`} data-testid={`goal-${x.id}`} data-done={x.done}>
              <span className="goal-check" aria-hidden="true">{x.done ? '✓' : ''}</span>
              <div className="goal-label-wrap">
                <Tooltip content={<Breakdown rows={[['Now', (HINT[x.id]?.(g)) ?? '']]} />}>
                  <span className="goal-label">
                    {x.label}
                    <span className="sr-only">{x.done ? ' (done)' : ' (not yet)'}</span>
                  </span>
                </Tooltip>
              </div>
              {!x.done && (
                <button type="button" className="link" onClick={() => goScreen(x.screen, x.focus)} aria-label={`Go: ${x.label}`}>
                  Go
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
