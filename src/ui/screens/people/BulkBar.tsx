// Bulk action bar for selected staff: set focus, crunch, salary to market, fire. Every action reports a summary.
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../data/balance';
import { planAssignMany } from '../../../sim';
import type { GameState, StaffRow } from '../../../sim';
import { ConfirmButton } from '../../components/Confirm';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoneyExact } from '../../format';
import { useGameStore } from '../../store';
import { usePeopleUi } from './peopleStore';
import { focusTargets, runAssignMany } from './bulkActions';
import { planSalaryToMarket } from './staffLogic';
import type { SalaryMode } from './staffLogic';

const E = BALANCE.economy;

function FocusMenu({ game, ids }: { game: GameState; ids: readonly string[] }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const targets = focusTargets(game);
  // Plain disclosure: Escape closes and returns focus to the trigger; a click outside closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    const onDown = (e: MouseEvent): void => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);
  return (
    <span className="focus-menu" ref={wrap}>
      <button ref={trigger} type="button" aria-expanded={open} disabled={ids.length === 0} onClick={() => setOpen(!open)}>
        Set focus
      </button>
      {open && (
        <div className="menu-pop" role="group" aria-label="Set focus to">
          {(['Company', 'Research', 'Product'] as const).map((g) => {
            const list = targets.filter((t) => t.group === g);
            if (list.length === 0) return null;
            return (
              <div key={g} role="group" aria-label={g}>
                <div className="menu-group muted">{g === 'Company' ? 'Company' : g === 'Research' ? 'Research discipline' : 'Product'}</div>
                {list.map((t) => {
                  const plan = planAssignMany(game, ids, t.assignment);
                  const ok = plan.result ? plan.result.moved + plan.result.unchanged : 0;
                  const none = ok === 0;
                  const reason = plan.result?.skippedByReason[0]?.reason ?? plan.error ?? '';
                  const item = (
                    <button
                      type="button"
                      className="menu-item"
                      aria-disabled={none}
                      onClick={() => {
                        if (none) return;
                        runAssignMany(ids, t.assignment);
                        setOpen(false);
                        trigger.current?.focus();
                      }}
                    >
                      {t.label}
                      {plan.result && ok < ids.length && ok > 0 ? ` (${String(ok)} of ${String(ids.length)})` : ''}
                    </button>
                  );
                  const tip = none ? (
                    `None of the ${String(ids.length)} selected can take this focus. ${reason}`
                  ) : plan.result && plan.result.skipped > 0 ? (
                    <Breakdown
                      rows={[
                        ['Can take it', String(ok)],
                        ['Would be skipped', String(plan.result.skipped)],
                        ...plan.result.skippedByReason.map((r): [string, string] => [r.reason.replace(/\.$/, ''), String(r.count)]),
                      ]}
                    />
                  ) : null;
                  return (
                    <div key={t.key} className={none ? 'menu-row is-disabled' : 'menu-row'}>
                      {tip ? <Tooltip variant="control" focusable={none} content={tip}>{item}</Tooltip> : item}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </span>
  );
}

export function BulkBar({ game, ids, rows, hidden, onFired }: { game: GameState; ids: readonly string[]; hidden: number; rows: ReadonlyMap<string, StaffRow>; onFired: () => void }) {
  const setMessage = usePeopleUi((s) => s.setMessage);
  const picked = ids.map((id) => rows.get(id)).filter((r): r is StaffRow => r !== undefined);

  const crunch = (on: boolean): void => {
    const changing = picked.filter((r) => r.leaveWeeksLeft === 0 && r.crunch !== on).length;
    const onLeave = picked.filter((r) => r.leaveWeeksLeft > 0).length;
    const same = picked.length - changing - onLeave;
    const res = useGameStore.getState().dispatchQuiet({ type: 'setCrunch', employeeIds: [...ids], on });
    if (!res || res.error !== null) {
      setMessage({ kind: 'warn', text: res?.error ?? 'Crunch failed.' });
      return;
    }
    const parts = [`${String(changing)} set to crunch ${on ? 'on' : 'off'}`];
    if (same > 0) parts.push(`${String(same)} already ${on ? 'on' : 'off'}`);
    if (onLeave > 0) parts.push(`${String(onLeave)} skipped (on burnout leave)`);
    setMessage({ kind: onLeave > 0 ? 'warn' : 'info', text: `${parts.join(', ')}.` });
  };

  const salaryTargets = picked.filter((r) => !r.isFounder);
  const toMarket = (mode: SalaryMode): void => {
    const plan = planSalaryToMarket(picked, mode);
    const queued = [...plan.raises, ...plan.cuts];
    const reasons = new Map<string, number>();
    if (plan.founders > 0) reasons.set("the founder doesn't draw a salary", plan.founders);
    // One store update for the whole batch.
    const results = useGameStore.getState().dispatchBatch(queued.map((q) => ({ type: 'setSalary', employeeId: q.id, salary: q.to })));
    let raised = 0;
    let cut = 0;
    queued.forEach((q, i) => {
      const res = results[i];
      if (res && res.error === null) {
        if (q.to > q.from) raised++;
        else cut++;
      } else {
        const why = res?.error?.includes('can change again') ? 'salary changed too recently' : (res?.error ?? 'failed').replace(/\.$/, '');
        reasons.set(why, (reasons.get(why) ?? 0) + 1);
      }
    });
    const skipped = [...reasons.values()].reduce((a, b) => a + b, 0);
    const parts = [mode === 'raise' ? `${String(raised)} raised to market` : `${String(raised + cut)} set to market (${String(raised)} raised, ${String(cut)} cut)`];
    if (plan.atMarket > 0) parts.push(`${String(plan.atMarket)} already at market`);
    if (plan.keptAbove > 0) parts.push(`${String(plan.keptAbove)} paid above market left alone`);
    if (skipped > 0) parts.push(`${String(skipped)} skipped (${[...reasons].map(([k, v]) => `${String(v)} × ${k}`).join('; ')})`);
    setMessage({ kind: skipped > 0 ? 'warn' : 'info', text: `${parts.join(', ')}.` });
  };

  const fireable = picked.filter((r) => !r.isFounder);
  const severance = fireable.reduce((a, r) => a + E.severanceWeeks * r.salary, 0);
  const doFire = (): void => {
    const results = useGameStore.getState().dispatchBatch(fireable.map((r) => ({ type: 'fire', employeeId: r.id })));
    const fired = results.filter((res) => res?.error === null).length;
    const founders = picked.length - fireable.length;
    setMessage({ kind: founders > 0 ? 'warn' : 'info', text: `${String(fired)} fired${founders > 0 ? `, ${String(founders)} skipped (the founder cannot be fired)` : ''}.` });
    onFired();
  };

  const raisePlan = planSalaryToMarket(picked, 'raise');
  const resetPlan = planSalaryToMarket(picked, 'reset');
  return (
    <div className="bulk-bar" role="toolbar" aria-label="Bulk actions" data-tour="staff-bulk-bar">
      <strong>{`${String(ids.length + hidden)} selected${hidden > 0 ? ` (${String(hidden)} hidden by filters)` : ''}`}</strong>
      <FocusMenu game={game} ids={ids} />
      <Tooltip variant="control" content={`Crunch: output x${String(E.crunchOutput)}, burnout +${String(E.crunchBurnout)}/wk, morale -${String(E.crunchMorale)}. People on burnout leave are skipped.`}>
        <span className="action-row">
          <button type="button" disabled={ids.length === 0} onClick={() => crunch(true)}>Crunch on</button>
          <button type="button" disabled={ids.length === 0} onClick={() => crunch(false)}>Crunch off</button>
        </span>
      </Tooltip>
      <Tooltip
        variant="control"
        content={
          <Breakdown
            rows={[
              ['Would get a raise', String(raisePlan.raises.length)],
              ['Paid above market (left alone)', String(raisePlan.keptAbove)],
              ['Already at market', String(raisePlan.atMarket)],
              ['Founder (no salary)', String(picked.length - salaryTargets.length)],
              ['Payroll change', `+${fmtMoneyExact(raisePlan.raiseCost)}/wk`],
              ['Morale', 'raises lift the pay term of the morale target now. Morale follows the target over ~12 weeks'],
            ]}
            total={['Per-person cooldown', `${String(E.salaryChangeCooldown)} wk between changes`]}
          />
        }
      >
        <button type="button" onClick={() => toMarket('raise')} disabled={raisePlan.raises.length === 0}>Raise to market</button>
      </Tooltip>
      <ConfirmButton
        label={`Reset to market (cuts ${String(resetPlan.cuts.length)})`}
        danger
        disabled={resetPlan.cuts.length === 0}
        reason={resetPlan.cuts.length === 0 ? 'Nobody selected is paid above market, so there is nothing to cut.' : undefined}
        cost={
          <Breakdown
            rows={[
              ['People who would take a pay cut', String(resetPlan.cuts.length)],
              ['Payroll saved', `${fmtMoneyExact(resetPlan.cutSaving)}/wk`],
              ['People who would get a raise', String(resetPlan.raises.length)],
              ['Payroll for the raises', `+${fmtMoneyExact(resetPlan.raiseCost)}/wk`],
              ['Cost of a cut', 'lower morale and loyalty, higher quit risk (poached staff were hired above market)'],
            ]}
            total={['Net payroll change', `${resetPlan.raiseCost - resetPlan.cutSaving >= 0 ? '+' : '-'}${fmtMoneyExact(Math.abs(resetPlan.raiseCost - resetPlan.cutSaving))}/wk`]}
          />
        }
        onConfirm={() => toMarket('reset')}
      />
      <ConfirmButton
        label={`Fire ${String(fireable.length)}`}
        danger
        disabled={fireable.length === 0}
        reason={fireable.length === 0 ? (ids.length === 0 ? 'No selected people are shown by the current filters.' : 'The founder cannot be fired.') : undefined}
        cost={
          <Breakdown
            rows={[
              ['People fired', String(fireable.length)],
              [`Severance (${String(E.severanceWeeks)} weeks of pay each)`, fmtMoneyExact(severance)],
            ]}
            total={['Remaining staff may lose morale', 'firing is not free']}
          />
        }
        onConfirm={doFire}
      />
    </div>
  );
}
