// Inline editors for the staff grid: assignment select and salary input.
import { useState } from 'react';
import { BALANCE } from '../../../data/balance';
import type { Employee, GameState, StaffRow } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoneyExact, pluralize } from '../../format';
import { useGameStore } from '../../store';
import { assignOptions, decodeAssignment, encodeAssignment } from './assignment';
import { cap } from './staffLogic';

const E = BALANCE.economy;
const pct = (f: number, d = 0): string => `${(f * 100).toFixed(d)}%`;

export function AssignSelect({ game, e, row }: { game: GameState; e: Employee; row: StaffRow }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const options = assignOptions(game, e);
  const groups = ['Company', 'Research', 'Product'] as const;
  return (
    <Tooltip
      content={
        <Breakdown
          rows={[
            ['Role', cap(e.role)],
            ['Specialty', e.specialty ? cap(e.specialty) : 'none'],
            ['Refocus ramp after a change', `${String(E.refocusRampWeeks)} wk at ${pct(E.rampMult)} output`],
            ['Ramp left now', `${String(e.rampWeeksLeft)} wk`],
            ['RP per week now', row.rpPerWeek.toFixed(2)],
          ]}
          total={['Engineers research at', pct(E.engineerResearchEff) + ' efficiency']}
        />
      }
    >
      <select
        aria-label={`Assignment for ${e.name}`}
        value={encodeAssignment(e.assignment)}
        disabled={options.length <= 1}
        onChange={(ev) => dispatch({ type: 'assign', employeeId: e.id, assignment: decodeAssignment(ev.target.value) })}
      >
        {groups.map((g) => {
          const opts = options.filter((o) => o.group === g);
          if (opts.length === 0) return null;
          return (
            <optgroup key={g} label={g === 'Company' ? 'Company / bench' : g}>
              {opts.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.value === encodeAssignment(e.assignment) || o.group === 'Company' ? o.label : `${o.label} (${String(E.refocusRampWeeks)} wk at ${pct(E.rampMult)} output)`}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </Tooltip>
  );
}

export function SalaryCell({ game, e, r }: { game: GameState; e: Employee; r: StaffRow }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const [text, setText] = useState(String(Math.round(e.salary)));
  const [seen, setSeen] = useState(e.salary);
  if (seen !== e.salary) {
    setSeen(e.salary);
    setText(String(Math.round(e.salary)));
  }
  if (e.isFounder) {
    return <Tooltip content="Founders draw no salary and cannot be fired, poached or quit."><span>-</span></Tooltip>;
  }
  const n = Number(text);
  const valid = text.trim() !== '' && Number.isFinite(n) && n > 0 && Math.round(n) !== Math.round(e.salary);
  const cooldownLeft = e.lastSalaryChangeTick === null ? 0 : Math.max(0, E.salaryChangeCooldown - (game.tick - e.lastSalaryChangeTick));
  return (
    <span className="salary-cell">
      <Tooltip
        content={
          <Breakdown
            rows={[
              ['Salary per week', fmtMoneyExact(e.salary)],
              ['Per year (52 weeks)', fmtMoneyExact(e.salary * 52)],
              ['Market rate for this skill', fmtMoneyExact(r.marketSalary)],
              ['Paid vs market', r.payRatio === null ? '-' : pct(r.payRatio)],
              ['Severance if fired', fmtMoneyExact(E.severanceWeeks * e.salary)],
              ['Can change again in', cooldownLeft > 0 ? `${String(cooldownLeft)} wk` : 'now'],
            ]}
            total={['Pay moves morale', 'below market lowers it, a raise adds loyalty, a cut costs both']}
          />
        }
      >
        <input
          type="number"
          min={1}
          step={10}
          value={text}
          aria-label={`Salary for ${e.name}`}
          style={{ width: 76 }}
          onChange={(ev) => setText(ev.target.value)}
        />
      </Tooltip>
      <Tooltip
        variant="control"
        focusable={!valid || cooldownLeft > 0}
        content={cooldownLeft > 0 ? `Salary can change again in ${pluralize(cooldownLeft, 'week')}` : n > e.salary ? 'A raise adds loyalty' : 'A cut lowers morale and loyalty'}
      >
        <button
          type="button"
          aria-label={`Set salary for ${e.name}`}
          disabled={!valid || cooldownLeft > 0}
          onClick={() => dispatch({ type: 'setSalary', employeeId: e.id, salary: Math.round(n) })}
        >
          Set
        </button>
      </Tooltip>
    </span>
  );
}

