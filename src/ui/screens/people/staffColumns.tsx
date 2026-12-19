// Column definitions for the staff grid (People screen and product team panel).
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { BALANCE } from '../../../data/balance';
import { moraleParts } from '../../../sim';
import type { Employee, GameState, StaffRow } from '../../../sim';
import type { Column } from '../../components/DataTable';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoneyExact, pluralize } from '../../format';
import { useGameStore } from '../../store';
import { Portrait } from '../../art/Portrait';
import { AssignSelect, SalaryCell } from './StaffCells';
import { assignmentText, cap } from './staffLogic';

const E = BALANCE.economy;

export type StaffColumnId =
  | 'name' | 'role' | 'specialty' | 'assignment' | 'skill' | 'salary' | 'pay' | 'morale' | 'burnout'
  | 'loyalty' | 'risk' | 'tenure' | 'ramp' | 'crunch' | 'rp';

const pct = (f: number, d = 0): string => `${(f * 100).toFixed(d)}%`;

const sgn = (n: number, d = 1): string => `${n >= 0 ? '+' : '-'}${Math.abs(n).toFixed(d)}`;

/** Tooltip body for the three mood numbers and the quit chance, with the parts of the morale target. */
function moodTip(r: StaffRow, game: GameState): ReactNode {
  const m = moraleParts(game, r);
  const parts: [string, string][] = r.isFounder
    ? [['Founder morale', 'fixed, not affected by the factors below']]
    : [
        ['Morale target', m.target.toFixed(1)],
        ['Base', m.base.toFixed(1)],
        ['Tech debt', sgn(m.techDebt)],
        ['Recent hits, flops and quits (fades 3%/wk)', sgn(m.recent)],
        ...(m.techBonus !== 0 ? ([['Tech bonuses', sgn(m.techBonus)]] as [string, string][]) : []),
        [`Pay vs market (${m.payRatio === null ? '-' : pct(m.payRatio)})`, sgn(m.pay)],
        ['Crunch', sgn(m.crunch)],
        ['Burnout', sgn(m.burnout)],
        ['Team overload (too few managers)', sgn(m.overload)],
      ];
  return (
    <Breakdown
      rows={[
        ['Morale (0-100)', r.morale.toFixed(1)],
        ...parts,
        ['Burnout (0-100)', r.burnout.toFixed(1)],
        ['Loyalty (0-100)', r.loyalty.toFixed(1)],
        ['Crunch mode', r.crunch ? 'on' : 'off'],
        ['Chance to quit this week', pct(r.quitRisk, 1)],
      ]}
      total={['Morale moves toward the target', `${String(E.moraleLerp * 100)}% of the gap each week`]}
    />
  );
}

const NAME_RE = /\s*\(founder\)\s*$/i;

export interface ColumnCtx {
  game: GameState;
  byId: ReadonlyMap<string, Employee>;
}

/** Column set. `only` limits and orders the columns (the product panel uses a short list). */
export function staffColumns(ctx: ColumnCtx, only?: readonly StaffColumnId[]): Column<StaffRow>[] {
  const { game, byId } = ctx;
  const dispatchCrunch = (id: string, on: boolean): void => {
    useGameStore.getState().dispatch({ type: 'setCrunch', employeeIds: [id], on });
  };
  const all: Record<StaffColumnId, Column<StaffRow>> = {
    name: {
      id: 'name', header: 'Name', width: 'minmax(196px, 1.4fr)', sortValue: (r) => r.name,
      cell: (r) => (
        <span className={`staff-name${r.isFounder || r.skill >= 75 ? ' is-key' : ''}`}>
          <Portrait id={r.id} size={26} />
          <span>
            {r.isFounder ? `${r.name.replace(NAME_RE, '')} (founder)` : r.name}
            {r.leaveWeeksLeft > 0 && <span className="tag is-bad"> leave {r.leaveWeeksLeft} wk</span>}
          </span>
        </span>
      ),
    },
    role: { id: 'role', header: 'Role', width: '86px', sortValue: (r) => r.role, cell: (r) => cap(r.role) },
    specialty: { id: 'specialty', header: 'Specialty', width: '96px', sortValue: (r) => r.specialty, cell: (r) => (r.specialty ? cap(r.specialty) : '-') },
    assignment: {
      id: 'assignment', header: 'Assignment', width: '190px', sortValue: (r) => assignmentText(r, game.products),
      cell: (r) => {
        const e = byId.get(r.id);
        return e ? <AssignSelect game={game} e={e} row={r} /> : null;
      },
    },
    skill: { id: 'skill', header: 'Skill', width: '56px', align: 'right', sortValue: (r) => r.skill, cell: (r) => Math.round(r.skill),
      headerTip: 'Skill 0-100. Drives output and the market rate for this person.' },
    salary: {
      id: 'salary', header: 'Salary /wk', width: '164px', align: 'right', sortValue: (r) => r.salary,
      cell: (r) => {
        const e = byId.get(r.id);
        return e ? <SalaryCell game={game} e={e} r={r} /> : null;
      },
    },
    pay: {
      id: 'pay', header: 'Pay vs mkt', width: '84px', align: 'right', sortValue: (r) => r.payRatio,
      headerTip: 'Salary divided by the market rate for this role and skill. Below 100% hurts morale.',
      cell: (r) => (
        <Tooltip
          content={
            <Breakdown
              rows={[['Salary', fmtMoneyExact(r.salary)], ['Market rate', fmtMoneyExact(r.marketSalary)]]}
              total={['Pay ratio', r.payRatio === null ? 'founder' : pct(r.payRatio)]}
            />
          }
        >
          <span>{r.payRatio === null ? '-' : pct(r.payRatio)}</span>
        </Tooltip>
      ),
    },
    morale: { id: 'morale', header: 'Morale', width: '66px', align: 'right', sortValue: (r) => r.morale, headerTip: 'Morale 0-100. Low morale cuts output and raises quit risk.',
      cell: (r) => <Tooltip content={moodTip(r, game)}><span>{Math.round(r.morale)}</span></Tooltip> },
    burnout: { id: 'burnout', header: 'Burnout', width: '70px', align: 'right', sortValue: (r) => r.burnout, headerTip: `Burnout 0-100. Forced leave starts near ${String(E.burnoutQuitThreshold)}.`,
      cell: (r) => <Tooltip content={moodTip(r, game)}><span>{Math.round(r.burnout)}</span></Tooltip> },
    loyalty: { id: 'loyalty', header: 'Loyalty', width: '70px', align: 'right', sortValue: (r) => r.loyalty, headerTip: 'Loyalty 0-100. Full loyalty halves the quit chance.',
      cell: (r) => <Tooltip content={moodTip(r, game)}><span>{Math.round(r.loyalty)}</span></Tooltip> },
    risk: { id: 'risk', header: 'Quit risk', width: '76px', align: 'right', sortValue: (r) => r.quitRisk, headerTip: 'Chance this person quits in any given week.',
      cell: (r) => (
        <Tooltip content={moodTip(r, game)}>
          <span className={r.quitRisk > 0 ? 'is-bad' : undefined}>{r.quitRisk > 0 ? pct(r.quitRisk, 1) : '0%'}</span>
        </Tooltip>
      ) },
    tenure: { id: 'tenure', header: 'Tenure', width: '70px', align: 'right', sortValue: (r) => r.tenureWeeks, headerTip: 'Weeks since hired.',
      cell: (r) => <Tooltip content={`${pluralize(r.tenureWeeks, 'week')} (${(r.tenureWeeks / 52).toFixed(1)} years)`}><span>{r.tenureWeeks} wk</span></Tooltip> },
    ramp: { id: 'ramp', header: 'Ramp', width: '64px', align: 'right', sortValue: (r) => r.rampWeeksLeft, headerTip: `Weeks left at ${pct(E.rampMult)} output after a new hire or a refocus.`,
      cell: (r) => (r.rampWeeksLeft > 0
        ? <Tooltip content={<Breakdown rows={[['Ramp weeks left', String(r.rampWeeksLeft)], ['Output while ramping', `x${String(E.rampMult)}`]]} />}><span className="tag">{r.rampWeeksLeft} wk</span></Tooltip>
        : '-') },
    crunch: {
      id: 'crunch', header: 'Crunch', width: '80px', align: 'center', sortValue: (r) => r.crunch,
      cell: (r) => (
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Output while on', `x${String(E.crunchOutput)}`],
                ['Burnout gain / week', `+${String(E.crunchBurnout)}`],
                ['Morale penalty', `-${String(E.crunchMorale)}`],
                ['Burnout now', r.burnout.toFixed(0)],
              ]}
              total={['Crunch', r.crunch ? 'on' : 'off']}
            />
          }
        >
          <button type="button" aria-pressed={r.crunch} aria-label={`Crunch ${r.name}`} disabled={r.leaveWeeksLeft > 0} onClick={() => dispatchCrunch(r.id, !r.crunch)}>
            {r.crunch ? 'On' : 'Off'}
          </button>
        </Tooltip>
      ),
    },
    rp: {
      id: 'rp', header: 'RP /wk', width: '70px', align: 'right', sortValue: (r) => r.rpPerWeek, headerTip: 'Research points per week this person adds right now.',
      cell: (r) => (
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Discipline', r.rpDiscipline ? cap(r.rpDiscipline) : 'none'],
                ['Individual output', r.output.toFixed(2)],
                ['Team coordination', `x${r.coordination.toFixed(2)}`],
              ]}
              total={['RP per week', r.rpPerWeek.toFixed(2)]}
            />
          }
        >
          <span>{r.rpPerWeek > 0 ? r.rpPerWeek.toFixed(1) : '-'}</span>
        </Tooltip>
      ),
    },
  };
  const order: readonly StaffColumnId[] = only ?? ['name', 'role', 'specialty', 'assignment', 'skill', 'salary', 'pay', 'morale', 'burnout', 'loyalty', 'risk', 'tenure', 'ramp', 'crunch', 'rp'];
  return order.map((id) => all[id]);
}

/** Row lookup for the cells that need the full Employee (salary and assignment editing). */
export function useColumnCtx(game: GameState): ColumnCtx {
  return useMemo(() => ({ game, byId: new Map(game.company.staff.map((e) => [e.id, e])) }), [game]);
}

