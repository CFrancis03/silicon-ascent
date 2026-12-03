import { useState } from 'react';
import { fmtMoney, fmtMoneyExact } from '../format';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { useGameStore } from '../store';
import { hireQuote } from '../../sim';
import type { Candidate, Employee } from '../../sim';
import { BALANCE } from '../../data/balance';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

function CandidateRow({ c }: { c: Candidate }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const game = useGameStore((st) => st.game);
  const quote = game ? hireQuote(game, c, c.askSalary) : null;
  const fee = quote?.fee ?? BALANCE.economy.hireFeeWeeks * c.askSalary;
  return (
    <tr>
      <td>{c.name}</td>
      <td>{cap(c.role)}{c.specialty ? ` (${c.specialty})` : ''}</td>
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

function StaffRow({ e }: { e: Employee }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const [confirm, setConfirm] = useState(false);
  const severance = BALANCE.economy.severanceWeeks * e.salary;
  return (
    <tr>
      <td>
        {e.isFounder ? `${e.name.replace(/\s*\(founder\)\s*$/i, '')} (founder)` : e.name}
      </td>
      <td>{cap(e.role)}</td>
      <td className="num" data-plain="">{Math.round(e.skill)}</td>
      <td className="num">
        {e.isFounder ? (
          <Tooltip content="Founders draw no salary and cannot be fired, poached or quit."><span>-</span></Tooltip>
        ) : (
          <Tooltip content={<Breakdown rows={[['Per week', fmtMoneyExact(e.salary)], ['Per year (52 weeks)', fmtMoneyExact(e.salary * 52)]]} total={['Severance if fired', fmtMoneyExact(severance)]} />}>
            <span>{fmtMoney(e.salary)}/wk</span>
          </Tooltip>
        )}
      </td>
      <td className="num">
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Morale (0-100)', e.morale.toFixed(1)],
                ['Burnout (0-100)', e.burnout.toFixed(1)],
                ['Loyalty (0-100)', e.loyalty.toFixed(1)],
                ['Crunch mode', e.crunch ? 'on' : 'off'],
              ]}
              total={['Output and quit risk', 'follow morale, burnout and loyalty']}
            />
          }
        >
          <span>{Math.round(e.morale)}</span>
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

export function People() {
  const staff = useGameStore((s) => s.game?.company.staff);
  const candidates = useGameStore((s) => s.game?.company.candidates);
  return (
    <div className="people">
      <section className="panel" data-tour="candidates">
        <h3 className="panel-title">Candidates ({candidates?.length ?? 0})</h3>
        {candidates && candidates.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr><th>Name</th><th>Role</th><th>Skill</th><th>Ask</th><th>Accepts</th><th /></tr>
            </thead>
            <tbody>{candidates.map((c) => <CandidateRow key={c.id} c={c} />)}</tbody>
          </table>
        ) : (
          <p className="muted">No candidates right now. The pool refreshes periodically.</p>
        )}
      </section>
      <section className="panel">
        <h3 className="panel-title">Staff ({staff?.length ?? 0})</h3>
        <table className="data-table">
          <thead>
            <tr><th>Name</th><th>Role</th><th>Skill</th><th>Salary</th><th>Morale</th><th /></tr>
          </thead>
          <tbody>{staff?.map((e) => <StaffRow key={e.id} e={e} />)}</tbody>
        </table>
      </section>
    </div>
  );
}
