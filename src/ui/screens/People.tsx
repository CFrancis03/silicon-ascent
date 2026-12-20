import { Portrait } from '../art/Portrait';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fmtMoney, fmtMoneyExact, fmtRunway } from '../format';
import { Breakdown, Hint, Tooltip } from '../components/Tooltip';
import { useGameStore } from '../store';
import { stagedPeople, useAdvisorStage } from '../advisor/stage';
import { DISCIPLINES, hireQuote, hireResearchFocus, moneyView, officeInfo, researchFocusText, staffRows } from '../../sim';
import type { Candidate, Discipline, GameState, StaffRow } from '../../sim';
import { BALANCE } from '../../data/balance';
import { OfficePanel } from './people/OfficePanel';
import { PolicyPanel } from './people/PolicyPanel';
import { RecruitingDrive } from './people/RecruitingDrive';
import { focusOffice } from './people/focusOffice';
import { BulkBar } from './people/BulkBar';
import { PushPanel } from './people/PushPanel';
import { StaffTable } from './people/StaffTable';
import { SummaryStrip } from './people/SummaryStrip';
import { tourSignal } from '../tutorial/signals';
import { usePeopleUi } from './people/peopleStore';
import { cap, staffChips, summarize } from './people/staffLogic';
import { More } from '../view';
import { useView, useViewUi } from '../viewState';
import { Collapsible } from '../components/Collapsible';
import type { StaffColumnId } from './people/staffColumns';
import { fmtMoney as money } from '../format';

const E = BALANCE.economy;

function CandidateRow({ c, fullReason }: { c: Candidate; fullReason: string | null }) {
  const tick = useGameStore((st) => st.game?.tick ?? 0);
  const leavesIn = Math.max(0, c.expiresTick - tick);
  const dispatch = useGameStore((s) => s.dispatch);
  const game = useGameStore((st) => st.game);
  const quote = game ? hireQuote(game, c, c.askSalary) : null;
  // M28 A3: a researcher joins the discipline with the most queued work unless you pick another (M4).
  const focus = game && c.role === 'researcher' ? hireResearchFocus(game) : null;
  const [pick, setPick] = useState<Discipline | null>(null);
  const discipline = pick ?? focus?.discipline ?? null;
  const fee = quote?.fee ?? BALANCE.economy.hireFeeWeeks * c.askSalary;
  // What hiring would do to the committed pace: fee now, weekly cost (salary and per-head overhead), runway after.
  const now = game ? moneyView(game).committed : null;
  const after = game ? moneyView(game, BALANCE, { addSalary: c.askSalary, addHeads: 1, cashDelta: -fee }).committed : null;
  const hireRows: [string, string][] =
    now && after
      ? [
          ['Fee, paid now', fmtMoneyExact(fee)],
          ['Weekly cost (salary and overhead)', `+${fmtMoneyExact(now.net - after.net)}/wk`],
          ['Runway now', now.runway === null ? 'Profitable' : fmtRunway(now.runway)],
        ]
      : [];
  return (
    <tr>
      <td><span className="staff-name"><Portrait id={c.id} size={26} />{c.name}</span></td>
      <td>
        {cap(c.role)}
        {focus && (
          <div className="hint" data-testid={`hire-focus-${c.id}`}>
            <select
              aria-label={`Research focus for ${c.name}`}
              value={discipline ?? focus.discipline}
              onChange={(ev) => setPick(ev.target.value === focus.discipline ? null : (ev.target.value as Discipline))}
            >
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {cap(d)}
                </option>
              ))}
            </select>{' '}
            <span className="detail-only">{pick === null ? researchFocusText(focus, cap) : `→ ${cap(pick)} (your pick)`}</span>
          </div>
        )}
      </td>
      <td className="detail-only">{c.specialty ? cap(c.specialty) : '-'}</td>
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
      <td className="num detail-only">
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
          <span>{quote ? (quote.minOffer >= c.askSalary * 0.995 ? 'asks the minimum' : `${fmtMoney(quote.minOffer)}/wk`) : '-'}</span>
        </Tooltip>
      </td>
      <td className="num detail-only" data-plain="">{leavesIn} wk</td>
      <td>
        {fullReason !== null ? (
          <Hint reason={fullReason} disabled>
            <button type="button" disabled>
              Hire
            </button>
          </Hint>
        ) : (
          <Tooltip variant="control" content={<Breakdown rows={hireRows} total={['Runway after hiring', !after || after.runway === null ? 'Profitable' : fmtRunway(after.runway)]} />}>
            <button
              type="button"
              onClick={() =>
                dispatch({ type: 'hire', candidateId: c.id, salary: c.askSalary, ...(pick !== null ? { assignment: { kind: 'research' as const, discipline: pick } } : {}) })
              }
            >
              Hire
            </button>
          </Tooltip>
        )}
      </td>
    </tr>
  );
}

/** Company-wide people controls: name and crunch for everyone. */
/** Simple: the four numbers that drive hiring, in one row. Idle opens the table filtered to the bench. */
function PeopleGlance({ game, rows }: { game: GameState; rows: readonly StaffRow[] }) {
  const setFilters = usePeopleUi((s) => s.setFilters);
  const setOpen = useViewUi((s) => s.setOpen);
  const office = officeInfo(game);
  const full = office.headcount >= office.cap;
  const idle = summarize(game, rows).byAssignment.find((a) => a.label === 'Bench')?.count ?? 0;
  const burn = game.company.burn;
  return (
    <section className="panel people-glance" aria-label="People at a glance">
      <div className="kpi">
        <span className="kpi-label">Headcount / cap</span>
        <Tooltip content={<Breakdown rows={[['Staff (founder included)', String(office.headcount)], ['Office cap', String(office.cap)]]} total={['Free desks', String(Math.max(0, office.cap - office.headcount))]} />}>
          <span className={`kpi-value num ${full ? 'is-warn' : ''}`}>{office.headcount} / {office.cap}</span>
        </Tooltip>
        {full && office.up && (
          <button type="button" className="link" onClick={() => focusOffice()}>
            Move office
          </button>
        )}
      </div>
      <div className="kpi">
        <span className="kpi-label">Payroll / wk</span>
        <Tooltip content={<Breakdown rows={[['Salaries, all staff', fmtMoneyExact(burn.salaries)]]} total={['Per week', fmtMoneyExact(burn.salaries)]} />}>
          <span className="kpi-value num">{money(burn.salaries)}</span>
        </Tooltip>
      </div>
      <div className="kpi">
        <span className="kpi-label">Avg morale</span>
        <Tooltip content={<Breakdown rows={[['Average', game.company.morale.avg.toFixed(1)], ['Lowest', game.company.morale.min.toFixed(1)], ['Quits, last 13 weeks', String(game.company.morale.quitsLast13w)]]} />}>
          <span className="kpi-value num">{Math.round(game.company.morale.avg)}</span>
        </Tooltip>
      </div>
      <div className="kpi">
        <span className="kpi-label">Idle staff</span>
        <button type="button" className={`kpi-value num link${idle > 0 ? ' is-warn' : ''}`} onClick={() => {
            setFilters(['as:bench']);
            setOpen('people-staff', true);
          }} aria-label={`Idle staff ${String(idle)}, show the bench`}>
          {idle}
        </button>
      </div>
    </section>
  );
}

function CompanyPanel({ game, crunch = true }: { game: GameState; crunch?: boolean }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const [name, setName] = useState(game.company.name);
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
      {crunch && <CrunchRow game={game} />}
    </section>
  );
}

function CrunchRow({ game }: { game: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const crunching = game.company.staff.filter((e) => e.crunch).length;
  const eligible = game.company.staff.filter((e) => e.leaveWeeksLeft === 0);
  const allOn = eligible.length > 0 && eligible.every((e) => e.crunch);
  const avgBurnout = game.company.staff.length > 0 ? game.company.staff.reduce((a, e) => a + e.burnout, 0) / game.company.staff.length : 0;
  return (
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
        <span className="hint detail-only">
          {crunching} crunching: +{Math.round((E.crunchOutput - 1) * 100)}% output, but burnout and morale suffer. Staff on leave are skipped.
        </span>
      </div>
  );
}

const SIMPLE_COLUMNS: readonly StaffColumnId[] = ['name', 'role', 'skill', 'assignment', 'morale', 'salary'];
const DEFAULT_SORT = [{ id: 'name', dir: 'asc' as const }];

export function People() {
  const game = useGameStore((s) => s.game);
  const simple = useView() === 'simple';
  const allCands = useViewUi((st) => st.open['people-cands'] ?? false);
  const staffOpen = useViewUi((st) => st.open['people-staff'] ?? false);
  const setOpen = useViewUi((st) => st.setOpen);
  const stagedSeq = useAdvisorStage((st) => st.seq);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(stagedPeople(useAdvisorStage.getState().staged)));
  // M31: Go from an advisor item pre-selects the people its fix would act on (nothing is applied).
  const [seenSeq, setSeenSeq] = useState(stagedSeq);
  if (seenSeq !== stagedSeq) {
    setSeenSeq(stagedSeq);
    const ids = stagedPeople(useAdvisorStage.getState().staged);
    if (ids.length > 0) setSelected(new Set(ids));
  }
  const message = usePeopleUi((s) => s.message);
  const filters = usePeopleUi((s) => s.filters);
  const setFilters = usePeopleUi((s) => s.setFilters);
  const chips = useMemo(() => staffChips(), []);
  const benchChip = useMemo(() => chips.filter((c) => c.id === 'as:bench'), [chips]);
  const rows = useMemo(() => (game ? staffRows(game) : []), [game]);
  const rowMap = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  // Rows passing the active filter chips (reported by the table); null until it reports.
  const [visibleKeys, setVisibleKeys] = useState<ReadonlySet<string> | null>(null);
  const onVisibleKeys = useCallback((keys: readonly string[]) => {
    setVisibleKeys((prev) => (prev && prev.size === keys.length && keys.every((k) => prev.has(k)) ? prev : new Set(keys)));
  }, []);
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => () => usePeopleUi.getState().setMessage(null), []);
  const existing = useMemo(() => [...selected].filter((id) => rowMap.has(id)), [selected, rowMap]);
  // Bulk actions act only on selected rows that are currently visible.
  const selectedIds = useMemo(() => existing.filter((id) => !visibleKeys || visibleKeys.has(id)), [existing, visibleKeys]);
  const hiddenCount = existing.length - selectedIds.length;
  const afterFire = useCallback(() => {
    setSelected(new Set());
    panelRef.current?.querySelector<HTMLElement>('[role="grid"]')?.focus();
  }, []);
  if (!game) return null;
  const staff = game.company.staff;
  const candidates = game.company.candidates;
  const office = officeInfo(game);
  const full = office.headcount >= office.cap;
  return (
    <div className="people">
      {simple && <PeopleGlance game={game} rows={rows} />}
      <div className="people-top">
      {!simple && (
      <div className="people-top-col">
        <OfficePanel />
        <CompanyPanel game={game} />
      </div>
      )}
      <div className="people-top-col">
      <section className="panel candidates-panel" data-tour="candidates">
        <div className="policy-strip cand-head">
          <h3 className="panel-title">Candidates ({candidates.length})</h3>
          <RecruitingDrive game={game} />
        </div>
        {full && (
          <p className="hint is-warn" role="status">
            The {office.name} is full ({office.cap} staff).{' '}
            {office.up ? (
              <>
                <button type="button" className="link" onClick={() => focusOffice()}>
                  Move to a bigger office
                </button>{' '}
                to keep hiring.
              </>
            ) : (
              'It is the biggest office, so to hire more you must let someone go (select staff below and fire them).'
            )}
          </p>
        )}
        {candidates.length > 0 ? (
          <div className="candidates-scroll">
          <table className="data-table">
            <thead>
              <tr><th>Name</th><th>Role</th><th className="detail-only">Specialty</th><th>Skill</th><th>Ask</th><th className="detail-only">Lowest offer</th><th className="detail-only">Leaves in</th><th /></tr>
            </thead>
            <tbody>{(simple && !allCands ? candidates.slice(0, 4) : candidates).map((c) => <CandidateRow key={c.id} c={c} fullReason={full ? `The ${office.name} is full (${String(office.cap)} staff). Move to a bigger office or let someone go first.` : null} />)}</tbody>
          </table>
          {simple && !allCands && candidates.length > 4 && (
            <button type="button" className="link" onClick={() => setOpen('people-cands', true)}>
              +{candidates.length - 4} more
            </button>
          )}
          </div>
        ) : (
          <p className="muted">No candidates right now. The pool refreshes periodically.</p>
        )}
      </section>
      {!simple && <PolicyPanel game={game} />}
      </div>
      </div>
      {!simple && <SummaryStrip game={game} rows={rows} />}
      {!simple && <PushPanel game={game} ids={selectedIds} hidden={hiddenCount} />}
      {simple ? (
        <Collapsible title={`Staff (${String(staff.length)})`} open={staffOpen} onOpenChange={(o) => setOpen('people-staff', o)} className="more-box">
      <section className="panel staff-panel" ref={panelRef}>
        <h3 className="panel-title detail-only">Staff ({staff.length})</h3>
        {message && (
          <p className={`hint ${message.kind === 'warn' ? 'is-warn' : ''}`} role="status" data-testid="bulk-result">
            {message.text}
          </p>
        )}
        <p className="sr-only" role="status" aria-live="polite" data-testid="selection-live">
          {existing.length > 0 ? `${String(existing.length)} ${existing.length === 1 ? 'person' : 'people'} selected${hiddenCount > 0 ? `, ${String(hiddenCount)} hidden by filters` : ''}` : ''}
        </p>
        {existing.length > 0 && <BulkBar game={game} ids={selectedIds} hidden={hiddenCount} rows={rowMap} onFired={afterFire} />}
        <StaffTable
          game={game}
          rows={rows}
          label="Staff"
          tour="staff-table"
          tourFilters="staff-filters"
          tourHead="staff-table-head"
          onSortChange={() => tourSignal('staff.sorted')}
          activeFilters={filters}
          onFiltersChange={(ids) => {
            setFilters(ids);
            if (ids.length > 0) tourSignal('staff.filtered');
          }}
          selectable
          selected={selected}
          onSelectionChange={setSelected}
          onVisibleKeysChange={onVisibleKeys}
          filters={simple ? benchChip : chips}
          defaultSort={DEFAULT_SORT}
          columnIds={simple ? SIMPLE_COLUMNS : undefined}
          style={{ height: 460 }}
          empty="Nobody matches these filters."
        />
      </section>
        </Collapsible>
      ) : (
      <section className="panel staff-panel" ref={panelRef}>
        <h3 className="panel-title detail-only">Staff ({staff.length})</h3>
        {message && (
          <p className={`hint ${message.kind === 'warn' ? 'is-warn' : ''}`} role="status" data-testid="bulk-result">
            {message.text}
          </p>
        )}
        <p className="sr-only" role="status" aria-live="polite" data-testid="selection-live">
          {existing.length > 0 ? `${String(existing.length)} ${existing.length === 1 ? 'person' : 'people'} selected${hiddenCount > 0 ? `, ${String(hiddenCount)} hidden by filters` : ''}` : ''}
        </p>
        {existing.length > 0 && <BulkBar game={game} ids={selectedIds} hidden={hiddenCount} rows={rowMap} onFired={afterFire} />}
        <StaffTable
          game={game}
          rows={rows}
          label="Staff"
          tour="staff-table"
          tourFilters="staff-filters"
          tourHead="staff-table-head"
          onSortChange={() => tourSignal('staff.sorted')}
          activeFilters={filters}
          onFiltersChange={(ids) => {
            setFilters(ids);
            if (ids.length > 0) tourSignal('staff.filtered');
          }}
          selectable
          selected={selected}
          onSelectionChange={setSelected}
          onVisibleKeysChange={onVisibleKeys}
          filters={simple ? benchChip : chips}
          defaultSort={DEFAULT_SORT}
          columnIds={simple ? SIMPLE_COLUMNS : undefined}
          style={{ height: 460 }}
          empty="Nobody matches these filters."
        />
      </section>
      )}
      {simple && <CrunchRow game={game} />}
      {simple && (
      <More id="people">
        <div className="people-top">
          <div className="people-top-col">
            <OfficePanel />
            <CompanyPanel game={game} crunch={false} />
          </div>
          <div className="people-top-col">
            <PolicyPanel game={game} />
          </div>
        </div>
        <SummaryStrip game={game} rows={rows} />
        <PushPanel game={game} ids={selectedIds} hidden={hiddenCount} />
      </More>
      )}
    </div>
  );
}
