import { pluralize } from '../../format';
import { useEffect, useMemo, useState } from 'react';
import { BALANCE } from '../../../data/balance';
import { staffRows } from '../../../sim';
import type { Assignment, GameState, StaffRow } from '../../../sim';
import type { FilterChip } from '../../components/DataTable';
import { Tooltip } from '../../components/Tooltip';
import { runAssignMany } from '../people/bulkActions';
import { usePeopleUi } from '../people/peopleStore';
import { PRODUCT_ROLES } from '../people/assignment';
import { StaffTable } from '../people/StaffTable';
import type { StaffColumnId } from '../people/staffColumns';

const E = BALANCE.economy;
const COLUMNS: readonly StaffColumnId[] = ['name', 'role', 'specialty', 'assignment', 'skill', 'morale', 'ramp', 'rp'];
const COMPANY: Assignment = { kind: 'company' };

/** Who works on this product, in the same table as the People screen. Engineers do the work, designers raise quality, managers cut coordination loss. */
export function ProductTeam({ game, productId, building }: { game: GameState; productId: string; building: boolean }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const message = usePeopleUi((s) => s.message);
  // A bulk-action result describes the moment it happened: don't show it again after leaving and coming back (M25).
  useEffect(() => () => usePeopleUi.getState().setMessage(null), []);
  const all = useMemo(() => staffRows(game).filter((r) => PRODUCT_ROLES.includes(r.role)), [game]);
  const onTeam = (r: StaffRow): boolean => r.assignment.kind === 'product' && r.assignment.productId === productId;
  const team = all.filter(onTeam);
  const chips = useMemo<FilterChip<StaffRow>[]>(
    () => [
      { id: 'team', label: 'On this product', group: 'where', test: (r) => r.assignment.kind === 'product' && r.assignment.productId === productId },
      { id: 'elsewhere', label: 'Elsewhere / bench', group: 'where', test: (r) => !(r.assignment.kind === 'product' && r.assignment.productId === productId) },
      { id: 'engineer', label: 'Engineers', group: 'role', test: (r) => r.role === 'engineer' },
      { id: 'designer', label: 'Designers', group: 'role', test: (r) => r.role === 'designer' },
      { id: 'manager', label: 'Managers', group: 'role', test: (r) => r.role === 'manager' },
    ],
    [productId],
  );
  const ids = [...selected].filter((id) => all.some((r) => r.id === id));
  const engineers = team.filter((r) => r.role === 'engineer').length;
  const stalled = building && engineers === 0;
  return (
    <section aria-label="Product team" id={`product-team-${productId}`} data-tour="product-team">
      <h4 className="panel-title">Team ({team.length})</h4>
      <p className="hint" data-testid="team-mix">
        {pluralize(engineers, 'engineer')}, {pluralize(team.filter((r) => r.role === 'designer').length, 'designer')}, {pluralize(team.filter((r) => r.role === 'manager').length, 'manager')}. Filter by role, then tick &quot;Select all visible rows&quot; to move a whole group at once.
      </p>
      {stalled && (
        <p className="hint is-bad" role="alert">
          No engineers on this build: nothing gets done. Select engineers below and add them.
        </p>
      )}
      {message && <p className={`hint ${message.kind === 'warn' ? 'is-warn' : ''}`} role="status">{message.text}</p>}
      <div className="action-row" style={{ marginBottom: 6 }}>
        <Tooltip
          variant="control"
          focusable={ids.length === 0}
          content={ids.length === 0 ? 'Select people in the table first.' : `Moves them onto this product (${String(E.refocusRampWeeks)} wk ramp at reduced output). Roles that cannot build products are skipped.`}
        >
          <button type="button" disabled={ids.length === 0} onClick={() => runAssignMany(ids, { kind: 'product', productId })}>
            Add selected to product
          </button>
        </Tooltip>
        <Tooltip
          variant="control"
          focusable={ids.length === 0}
          content={ids.length === 0 ? 'Select people in the table first.' : 'Moves them to the bench. They ramp again when assigned later.'}
        >
          <button type="button" disabled={ids.length === 0} onClick={() => runAssignMany(ids, COMPANY)}>
            Move selected to bench
          </button>
        </Tooltip>
      </div>
      <StaffTable
        game={game}
        rows={all}
        label="Product team"
        columnIds={COLUMNS}
        selectable
        selected={selected}
        onSelectionChange={setSelected}
        filters={chips}
        defaultActiveFilters={['team']}
        defaultSort={[{ id: 'role', dir: 'asc' }, { id: 'skill', dir: 'desc' }]}
        style={{ height: 300 }}
        empty="Nobody matches. Clear the filter to see everyone who could join."
      />
    </section>
  );
}
