import { useState } from 'react';
import { fmtMoney, fmtMoneyExact } from '../format';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { useGameStore } from '../store';
import { hireQuote, marketSalaryFor, officeInfo, payRatio, quitRisk } from '../../sim';
import type { Candidate, Employee, GameState } from '../../sim';
import { BALANCE } from '../../data/balance';
import { OfficePanel } from './people/OfficePanel';
import { focusOffice } from './people/focusOffice';
import { assignOptions, decodeAssignment, encodeAssignment } from './people/assignment';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const E = BALANCE.economy;

function CandidateRow({ c }: { c: Candidate }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const game = useGameStore((st) => st.game);
  const quote = game ? hireQuote(game, c, c.askSalary) : null;
  const fee = quote?.fee ?? BALANCE.economy.hireFeeWeeks * c.askSalary;
  return (
    <tr>
      <td>{c.name}</td>
      <td>{cap(c.role)}</td>
      <td>{c.specialty ? cap(c.specialty) : '-'}</td>
      <td className="num" data-plain="">{Math.round(c.skill)}</td>
      <td className="num">
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Asking salary / week', fmtMoneyExact(c.askSalary)],
                [`Hiring fee (${String(BALANCE.economy.hireFeeWeeks)} weeks)`, fmtMoneyExact(fee)],
              ]}
            />
          }
        >
          <span>{fmtMoney(c.askSalary)}/wk</span>
        </Tooltip>
      </td>
      <td className="num">
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Offer', `${fmtMoneyExact(c.askSalary)}/wk`],
                ['Lowest they would consider', fmtMoneyExact(quote?.minOffer ?? 0)],
              ]}
              total={['Acceptance chance', quote ? `${Math.round(quote.acceptChance * 100)}%` : '-']}
            />
          }
        >
          <span>{quote ? `${Math.round(quote.acceptChance * 100)}%` : '-'}</span>
        </Tooltip>
      </td>
      <td>
        <button type="button" onClick={() => dispatch({ type: 'hire', candidateId: c.id, salary: c.askSalary })}>
          Hire
        </button>
      </td>
    </tr>
  );
}

function AssignSelect({ game, e }: { game: GameState; e: Employee }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const options = assignOptions(game, e);
  const value = encodeAssignment(e.assignment);
  const groups = ['Company', 'Research', 'Product'] as const;
  const single = options.length <= 1;
  return (
    <Tooltip
      content={
        <Breakdown
          rows={[
            ['Role', cap(e.role)],
            ['Specialty', e.specialty ? cap(e.specialty) : 'none'],
            ['Refocus ramp after a change', `${String(E.refocusRampWeeks)} wk at reduced output`],
            ['Ramp left now', `${String(e.rampWeeksLeft)} wk`],
          ]}
          total={['Engineers research at', `${Math.round(E.engineerResearchEff * 100)}% efficiency`]}
        />
      }
    >
      <select
        aria-label={`Assignment for ${e.name}`}
        value={value}
        disabled={single}
        onChange={(ev) => dispatch({ type: 'assign', employeeId: e.id, assignment: decodeAssignment(ev.target.value) })}
      >
        {groups.map((g) => {
          const opts = options.filter((o) => o.group === g);
          if (opts.length === 0) return null;
          return (
            <optgroup key={g} label={g === 'Company' ? 'Company / bench' : g}>
              {opts.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </Tooltip>
  );
}

function SalaryCell({ game, e }: { game: GameState; e: Employee }) {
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
  const market = marketSalaryFor(game, e);
  const ratio = payRatio(game, e);
  const n = Number(text);
  const valid = text.trim() !== '' && Number.isFinite(n) && n > 0 && Math.round(n) !== Math.round(e.salary);
  const cooldownLeft = e.lastSalaryChangeTick === null ? 0 : Math.max(0, E.salaryChangeCooldown - (game.tick - e.lastSalaryChangeTick));
  const raise = valid && n > e.salary;
  const severance = E.severanceWeeks * e.salary;
  return (
    <span className="salary-cell">
      <Tooltip
        content={
          <Breakdown
            rows={[
              ['Salary per week', fmtMoneyExact(e.salary)],
              ['Per year (52 weeks)', fmtMoneyExact(e.salary * 52)],
              ['Market rate for this skill', fmtMoneyExact(market)],
              ['Paid vs market', `${Math.round(ratio * 100)}%`],
              ['Severance if fired', fmtMoneyExact(severance)],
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
          style={{ width: 84 }}
          onChange={(ev) => setText(ev.target.value)}
        />
      </Tooltip>
      <Tooltip
        variant="control"
        focusable={!valid || cooldownLeft > 0}
        content={
          cooldownLeft > 0
            ? `Salary can change again in ${String(cooldownLeft)} weeks`
            : raise
              ? 'A raise adds loyalty'
              : 'A cut lowers morale and loyalty'
        }
      >
        <button
          type="button"
          disabled={!valid || cooldownLeft > 0}
          onClick={() => dispatch({ type: 'setSalary', employeeId: e.id, salary: Math.round(n) })}
        >
          Set
        </button>
      </Tooltip>
    </span>
  );
}

function StaffRow({ game, e, risk }: { game: GameState; e: Employee; risk: number | undefined }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const [confirm, setConfirm] = useState(false);
  const severance = BALANCE.economy.severanceWeeks * e.salary;
  const onLeave = e.leaveWeeksLeft > 0;
  return (
    <tr>
      <td>
        {e.isFounder ? `${e.name.replace(/\s*\(founder\)\s*$/i, '')} (founder)` : e.name}
        {onLeave && <span className="tag is-bad"> burnout leave {e.leaveWeeksLeft} wk</span>}
      </td>
      <td>{cap(e.role)}</td>
      <td>{e.specialty ? cap(e.specialty) : '-'}</td>
      <td><AssignSelect game={game} e={e} /></td>
      <td className="num" data-plain="">{Math.round(e.skill)}</td>
      <td className="num"><SalaryCell game={game} e={e} /></td>
      <td className="num">
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Morale (0-100)', e.morale.toFixed(1)],
                ['Burnout (0-100)', e.burnout.toFixed(1)],
                ['Loyalty (0-100)', e.loyalty.toFixed(1)],
                ['Crunch mode', e.crunch ? 'on' : 'off'],
                ...(risk !== undefined ? ([['Chance to quit this week', `${(risk * 100).toFixed(1)}%`]] as [string, string][]) : []),
              ]}
              total={['Output and quit risk', 'follow morale, burnout and loyalty']}
            />
          }
        >
          <span>{Math.round(e.morale)}</span>
        </Tooltip>
      </td>
      <td>
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Output while on', `x${E.crunchOutput}`],
                ['Burnout gain / week', `+${String(E.crunchBurnout)}`],
                ['Morale penalty', `-${String(E.crunchMorale)}`],
                ['Burnout now', e.burnout.toFixed(0)],
                ['Burnout leave starts at', String(E.burnoutQuitThreshold)],
              ]}
              total={['Crunch', e.crunch ? 'on' : 'off']}
            />
          }
        >
          <button
            type="button"
            aria-pressed={e.crunch}
            aria-label={`Crunch ${e.name}`}
            disabled={onLeave}
            onClick={() => dispatch({ type: 'setCrunch', employeeIds: [e.id], on: !e.crunch })}
          >
            Crunch
          </button>
        </Tooltip>
      </td>
      <td>
        {e.isFounder ? null : confirm ? (
          <>
            <Tooltip content={<Breakdown rows={[[`Severance (${String(BALANCE.economy.severanceWeeks)} weeks)`, fmtMoneyExact(severance)]]} />}>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  dispatch({ type: 'fire', employeeId: e.id });
                  setConfirm(false);
                }}
              >
                Confirm fire
              </button>
            </Tooltip>{' '}
            <button type="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirm(true)}>
            Fire
          </button>
        )}
      </td>
    </tr>
  );
}

/** Company-wide people controls: name and crunch for everyone. */
function CompanyPanel({ game }: { game: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const [name, setName] = useState(game.company.name);
  const crunching = game.company.staff.filter((e) => e.crunch).length;
  const eligible = game.company.staff.filter((e) => e.leaveWeeksLeft === 0);
  const allOn = eligible.length > 0 && eligible.every((e) => e.crunch);
  const avgBurnout = game.company.staff.length > 0 ? game.company.staff.reduce((a, e) => a + e.burnout, 0) / game.company.staff.length : 0;
  return (
    <section className="panel" aria-label="Company controls">
      <h3 className="panel-title">Company</h3>
      <div className="action-row">
        <label>
          Company name{' '}
          <input type="text" value={name} maxLength={40} onChange={(ev) => setName(ev.target.value)} aria-label="Company name" />
        </label>
        <button
          type="button"
          disabled={name.trim() === '' || name.trim() === game.company.name}
          onClick={() => dispatch({ type: 'setCompanyName', name: name.trim() })}
        >
          Rename
        </button>
      </div>
      <div className="action-row" style={{ marginTop: 10 }}>
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Output of crunching staff', `x${E.crunchOutput}`],
                ['Burnout gain / week each', `+${String(E.crunchBurnout)}`],
                ['Morale penalty each', `-${String(E.crunchMorale)}`],
                ['Staff crunching now', `${String(crunching)} of ${String(game.company.staff.length)}`],
                ['Average burnout now', avgBurnout.toFixed(0)],
              ]}
              total={['Burnout leave', `forced near ${String(E.burnoutQuitThreshold)}, ${String(E.burnoutLeaveWeeks)} wk`]}
            />
          }
        >
          <button type="button" aria-pressed={allOn} onClick={() => dispatch({ type: 'setCrunch', employeeIds: null, on: !allOn })}>
            Crunch everyone
          </button>
        </Tooltip>
        <span className="hint">
          {crunching} crunching: +{Math.round((E.crunchOutput - 1) * 100)}% output, but burnout and morale suffer. Staff on leave are skipped.
        </span>
      </div>
    </section>
  );
}

export function People() {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  const staff = game.company.staff;
  const candidates = game.company.candidates;
  const office = officeInfo(game);
  const full = office.headcount >= office.cap;
  const risk = new Map(quitRisk(game).employees.map((r) => [r.employeeId, r.pQuit]));
  return (
    <div className="people">
      <OfficePanel />
      <CompanyPanel game={game} />
      <section className="panel" data-tour="candidates">
        <h3 className="panel-title">Candidates ({candidates.length})</h3>
        {full && (
          <p className="hint is-warn" role="status">
            The {office.name} is full ({office.cap} staff).{' '}
            <button type="button" className="link" onClick={() => focusOffice()}>
              Move to a bigger office
            </button>{' '}
            to keep hiring.
          </p>
        )}
        {candidates.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr><th>Name</th><th>Role</th><th>Specialty</th><th>Skill</th><th>Ask</th><th>Accepts</th><th /></tr>
            </thead>
            <tbody>{candidates.map((c) => <CandidateRow key={c.id} c={c} />)}</tbody>
          </table>
        ) : (
          <p className="muted">No candidates right now. The pool refreshes periodically.</p>
        )}
      </section>
      <section className="panel" data-tour="staff">
        <h3 className="panel-title">Staff ({staff.length})</h3>
        <table className="data-table">
          <thead>
            <tr><th>Name</th><th>Role</th><th>Specialty</th><th>Assignment</th><th>Skill</th><th>Salary</th><th>Morale</th><th>Crunch</th><th /></tr>
          </thead>
          <tbody>{staff.map((e) => <StaffRow key={e.id} game={game} e={e} risk={risk.get(e.id)} />)}</tbody>
        </table>
      </section>
    </div>
  );
}
