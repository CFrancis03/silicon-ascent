// Research push panel: move the selected people to one research discipline, preview the RP change, and revert it.
import { useMemo, useState } from 'react';
import { DISCIPLINES } from '../../../sim';
import type { Assignment, Discipline, GameState } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { simContext, useGameStore } from '../../store';
import { encodeAssignment } from './assignment';
import { usePeopleUi } from './peopleStore';
import { runAssignMany } from './bulkActions';
import { fmtMoney, pluralize } from '../../format';
import { cap, planPush, pushableIds } from './staffLogic';

const rp = (n: number): string => n.toFixed(1);

export function PushPanel({ game, ids: selected, hidden = 0 }: { game: GameState; ids: readonly string[]; hidden?: number }) {
  // Company-team managers stay put (M26 L1): they coordinate sales, marketing, support and ops.
  const split = useMemo(() => pushableIds(game, selected), [game, selected]);
  const ids = split.ids;
  const [discipline, setDiscipline] = useState<Discipline>('hardware');
  const lastPush = usePeopleUi((s) => s.lastPush);
  const setLastPush = usePeopleUi((s) => s.setLastPush);
  const setMessage = usePeopleUi((s) => s.setMessage);
  const plan = useMemo(
    () => (ids.length > 0 ? planPush(game, ids, discipline, simContext(game)) : null),
    [game, ids, discipline],
  );

  // Only people still on staff count towards a revert (fired or departed people are skipped by revert()).
  const revertable = lastPush ? game.company.staff.filter((e) => e.id in lastPush.entries).length : 0;

  const push = (): void => {
    const target: Assignment = { kind: 'research', discipline };
    const previous = runAssignMany(ids, target);
    if (previous && Object.keys(previous).length > 0) {
      // Keep the oldest focus per person, so one revert undoes every push since the last revert.
      const prior = usePeopleUi.getState().lastPush;
      const entries = { ...(prior?.entries ?? {}) };
      for (const [id, from] of Object.entries(previous)) {
        const old = entries[id];
        // A person moved by hand since their last push starts a new baseline: revert returns them to that choice.
        const keep = old && encodeAssignment(old.to) === encodeAssignment(from) ? old.from : from;
        entries[id] = { from: keep, to: target };
      }
      setLastPush({ entries, tick: game.tick });
    }
  };

  const revert = (): void => {
    if (!lastPush) return;
    const st = useGameStore.getState();
    const now = new Map((st.game?.company.staff ?? []).map((e) => [e.id, e.assignment]));
    const groups = new Map<string, { a: Assignment; ids: string[] }>();
    let changedSince = 0;
    for (const [id, entry] of Object.entries(lastPush.entries)) {
      const cur = now.get(id);
      if (!cur) continue; // fired or gone
      if (encodeAssignment(cur) !== encodeAssignment(entry.to)) {
        changedSince++;
        continue;
      }
      const k = encodeAssignment(entry.from);
      const g = groups.get(k) ?? { a: entry.from, ids: [] };
      g.ids.push(id);
      groups.set(k, g);
    }
    let moved = 0;
    let skipped = 0;
    for (const g of groups.values()) {
      const res = st.dispatchQuiet({ type: 'assignMany', employeeIds: g.ids, assignment: g.a });
      moved += res?.assignMany?.moved ?? 0;
      skipped += res?.assignMany?.skipped ?? g.ids.length;
    }
    setLastPush(null);
    const extra = [skipped > 0 ? `${String(skipped)} skipped (their old focus is no longer available)` : '', changedSince > 0 ? `${String(changedSince)} left alone (moved again since)` : '']
      .filter(Boolean)
      .join(', ');
    setMessage({ kind: skipped + changedSince > 0 ? 'warn' : 'info', text: `Push reverted: ${String(moved)} moved back${extra ? `, ${extra}` : ''}.` });
  };

  const delta = plan ? plan.projected - plan.current : 0;
  return (
    <section className="panel push-panel" aria-label="Research push" data-tour="research-push">
      <h3 className="panel-title">Research push</h3>
      <div className="action-row">
        <label>
          Discipline{' '}
          <select value={discipline} aria-label="Push discipline" onChange={(e) => setDiscipline(e.target.value as Discipline)}>
            {DISCIPLINES.map((d) => (
              <option key={d} value={d}>{cap(d)}</option>
            ))}
          </select>
        </label>
        <Tooltip
          variant="control"
          focusable={ids.length === 0 || (plan?.moving ?? 0) === 0}
          content={
            ids.length === 0
              ? 'Select people in the table first.'
              : plan && plan.moving === 0
                ? 'Nobody selected can change to this focus.'
                : `Moves ${pluralize(plan?.moving ?? 0, 'person', 'people')} to ${cap(discipline)} research. They ramp for ${pluralize(plan?.rampWeeks ?? 0, 'week')}.`
          }
        >
          <button type="button" className="primary" disabled={ids.length === 0 || (plan?.moving ?? 0) === 0} onClick={push}>
            Push to {cap(discipline)}
          </button>
        </Tooltip>
        <Tooltip
          variant="control"
          focusable={!lastPush}
          content={lastPush ? `Moves the ${pluralize(revertable, 'person', 'people')} from the pushes since the last revert back to their previous focus.` : 'No push to revert.'}
        >
          <button type="button" disabled={!lastPush} onClick={revert}>Revert push</button>
        </Tooltip>
      </div>
      {split.held.length > 0 && (
        <p className="hint is-warn" data-testid="push-held">
          {String(split.held.length)} selected {split.held.length === 1 ? 'manager coordinates' : 'managers coordinate'} the company team (sales, marketing, support, ops) and
          {' '}{split.held.length === 1 ? 'stays' : 'stay'} put: moving them would put about {fmtMoney(split.revenueAtRisk)}/wk of revenue at risk. Reassign
          them one by one in the table if you mean it.
        </p>
      )}
      {plan ? (
        <dl className="push-stats" aria-label="Push preview">
          <div>
            <dt>Eligible</dt>
            <dd>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Selected', String(plan.selected)],
                      ['Can do research here', String(plan.eligible)],
                      ['Would change team', String(plan.moving)],
                      ['Skipped', String(plan.skipped)],
                      ...plan.skippedReasons.map((r): [string, string] => [r.reason.replace(/\.$/, ''), String(r.count)]),
                    ]}
                  />
                }
              >
                <span data-testid="push-eligible">{plan.eligible}</span>
              </Tooltip>
              <span className="muted"> of {plan.selected}{hidden > 0 ? ` (${String(hidden)} selected hidden by filters)` : ''}</span>
            </dd>
          </div>
          <div>
            <dt>{cap(discipline)} RP / week now</dt>
            <dd>
              <Tooltip content="Same number as the Research screen: RP produced last week on this discipline.">
                <span data-testid="push-current">{rp(plan.current)}</span>
              </Tooltip>
            </dd>
          </div>
          <div>
            <dt>Projected</dt>
            <dd>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Now', rp(plan.current)],
                      ['While ramping', rp(plan.projectedRamping)],
                      ['After the ramp', rp(plan.projected)],
                      ['Given up in other disciplines', `-${rp(plan.givenUp)}`],
                    ]}
                    total={['Change after ramp', `${delta >= 0 ? '+' : ''}${rp(delta)} RP/wk`]}
                  />
                }
              >
                <span data-testid="push-projected" className={delta > 0 ? 'is-good' : undefined}>{rp(plan.projected)}</span>
              </Tooltip>
              <span className="muted"> ({delta >= 0 ? '+' : ''}{rp(delta)})</span>
            </dd>
          </div>
          <div>
            <dt>Ramp cost</dt>
            <dd>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['People ramping', String(plan.moving)],
                      ['Ramp length', `${String(plan.rampWeeks)} wk`],
                      ['RP/wk while ramping', rp(plan.projectedRamping)],
                      ['RP/wk after the ramp', rp(plan.projected)],
                    ]}
                    total={['RP lost over the ramp', rp(plan.rampCost)]}
                  />
                }
              >
                <span data-testid="push-ramp">-{rp(plan.rampCost)} RP</span>
              </Tooltip>
              <span className="muted"> over {plan.rampWeeks} wk</span>
            </dd>
          </div>
        </dl>
      ) : (
        <p className="hint">Select people in the table, then pick a discipline to preview the push.</p>
      )}
    </section>
  );
}
