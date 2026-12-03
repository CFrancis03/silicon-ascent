import { BALANCE } from '../../../data/balance';
import type { Employee, GameState } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoneyExact } from '../../format';
import { useGameStore } from '../../store';
import { PRODUCT_ROLES, assignmentLabel } from '../people/assignment';
import { cap } from './labels';

const E = BALANCE.economy;

function Person({ e, game, action }: { e: Employee; game: GameState; action: React.ReactNode }) {
  return (
    <li className="team-row">
      <span>
        <strong>{e.name}</strong>{' '}
        <span className="muted">
          {cap(e.role)}
          {e.specialty ? ` (${e.specialty})` : ''}, skill {Math.round(e.skill)}
        </span>
        {e.leaveWeeksLeft > 0 && <span className="tag is-bad"> on leave {e.leaveWeeksLeft} wk</span>}
        {e.rampWeeksLeft > 0 && (
          <Tooltip content={<Breakdown rows={[['Ramp weeks left', String(e.rampWeeksLeft)], ['Output while ramping', `x${E.rampMult}`]]} />}>
            <span className="tag"> ramping {e.rampWeeksLeft} wk</span>
          </Tooltip>
        )}
        {e.assignment.kind !== 'product' && <span className="hint"> (now: {assignmentLabel(game, e.assignment, e.role)})</span>}
      </span>
      {action}
    </li>
  );
}

/** Who works on this product, with add/remove. Engineers do the work, designers raise quality, managers cut coordination loss. */
export function ProductTeam({ game, productId, building }: { game: GameState; productId: string; building: boolean }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const staff = game.company.staff.filter((e) => PRODUCT_ROLES.includes(e.role));
  const team = staff.filter((e) => e.assignment.kind === 'product' && e.assignment.productId === productId);
  const others = staff
    .filter((e) => !(e.assignment.kind === 'product' && e.assignment.productId === productId))
    .sort((a, b) => (a.role === 'engineer' ? 0 : 1) - (b.role === 'engineer' ? 0 : 1) || b.skill - a.skill);
  const engineers = team.filter((e) => e.role === 'engineer').length;
  const stalled = building && engineers === 0;
  return (
    <section aria-label="Product team" id={`product-team-${productId}`} data-tour="product-team">
      <h4 className="panel-title">Team ({team.length})</h4>
      {stalled && (
        <p className="hint is-bad" role="alert">
          No engineers on this build: nothing gets done. Assign an engineer below.
        </p>
      )}
      {team.length === 0 ? (
        <p className="hint">Nobody is assigned.</p>
      ) : (
        <ul className="team-list" aria-label="Assigned staff">
          {team.map((e) => (
            <Person
              key={e.id}
              e={e}
              game={game}
              action={
                <Tooltip content={`Moves ${e.name} to the bench (${String(E.refocusRampWeeks)} wk ramp when reassigned later).`}>
                  <button type="button" aria-label={`Remove ${e.name} from product`} onClick={() => dispatch({ type: 'assign', employeeId: e.id, assignment: { kind: 'company' } })}>
                    Remove
                  </button>
                </Tooltip>
              }
            />
          ))}
        </ul>
      )}
      <h4 className="panel-sub">Add staff</h4>
      {others.length === 0 ? (
        <p className="hint">No other engineers, designers or managers. Hire some on Company / People.</p>
      ) : (
        <ul className="team-list" aria-label="Available staff">
          {others.map((e) => (
            <Person
              key={e.id}
              e={e}
              game={game}
              action={
                <Tooltip
                  content={
                    <Breakdown
                      rows={[
                        ['Current assignment', assignmentLabel(game, e.assignment, e.role)],
                        ['Salary', `${fmtMoneyExact(e.salary)}/wk`],
                        ['Refocus ramp', `${String(E.refocusRampWeeks)} wk at reduced output`],
                      ]}
                      total={['Role on a product', e.role === 'engineer' ? 'builds (dev points)' : e.role === 'designer' ? 'raises quality' : 'reduces coordination loss']}
                    />
                  }
                >
                  <button type="button" aria-label={`Assign ${e.name} to product`} onClick={() => dispatch({ type: 'assign', employeeId: e.id, assignment: { kind: 'product', productId } })}>
                    {e.assignment.kind === 'product' ? 'Move here' : 'Assign'}
                  </button>
                </Tooltip>
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
