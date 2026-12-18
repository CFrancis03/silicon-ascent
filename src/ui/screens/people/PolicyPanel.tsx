// M28 A5 (held-fixes.md): standing staff policies. A pay floor (raises only, at the salary cooldown) and auto-rehire
// of quits. Reads sim selectors and dispatches `setStaffPolicy` only. A one-line strip (the policies in force) that
// expands to the controls and cost previews, so the staff table stays above the fold.
import { useState } from 'react';
import { BALANCE } from '../../../data/balance';
import { departureHistory, payFloorPreview, rehirePreview } from '../../../sim';
import type { GameState } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact } from '../../format';
import { useGameStore } from '../../store';
import { cap } from './staffLogic';

const P = BALANCE.economy.policies;
/** Pay floor choices offered in the select, as % of market pay (within payFloorMin..payFloorMax). */
const FLOOR_STEPS: readonly number[] = (() => {
  const out: number[] = [];
  for (let pct = Math.round(P.payFloorMin * 100); pct <= Math.round(P.payFloorMax * 100); pct += 5) out.push(pct / 100);
  return out;
})();

export function PolicyPanel({ game }: { game: GameState }) {
  const current = game.company.policies;
  const [floor, setFloor] = useState<number | null>(current.payFloor);
  const [rehire, setRehire] = useState(current.rehire);
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setFloor(current.payFloor);
    setRehire(current.rehire);
  }
  const [open, setOpen] = useState(false);
  const vacancies = game.company.vacancies;
  const summary = `Pay floor ${current.payFloor === null ? 'off' : `${String(Math.round(current.payFloor * 100))}% of market`} · Auto-rehire ${current.rehire ? 'on' : 'off'}${vacancies.length > 0 ? ` · ${String(vacancies.length)} open` : ''}`;
  return (
    <section className={`panel policy-panel${open ? ' is-open' : ''}`} aria-label="Standing policies" data-testid="policy-panel">
      <div className="policy-strip">
        <h3 className="panel-title">Standing policies</h3>
        <span className="hint" data-testid="policy-summary">{summary}</span>
        <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Hide' : 'Change policies'}
        </button>
      </div>
      {open && <PolicyControls game={game} floor={floor} setFloor={setFloor} rehire={rehire} setRehire={setRehire} />}
    </section>
  );
}

function PolicyControls({
  game,
  floor,
  setFloor,
  rehire,
  setRehire,
}: {
  game: GameState;
  floor: number | null;
  setFloor: (f: number | null) => void;
  rehire: boolean;
  setRehire: (r: boolean) => void;
}) {
  const dispatch = useGameStore((s) => s.dispatch);
  const current = game.company.policies;
  const preview = payFloorPreview(game, floor);
  const refill = rehirePreview(game);
  const hist = departureHistory(game);
  const changed = floor !== current.payFloor || rehire !== current.rehire;
  const vacancies = game.company.vacancies;
  const tick = game.tick;
  return (
    <>
      <div className="action-row">
        <label>
          Pay floor{' '}
          <select
            aria-label="Pay floor"
            value={floor === null ? 'off' : String(floor)}
            onChange={(ev) => setFloor(ev.target.value === 'off' ? null : Number(ev.target.value))}
          >
            <option value="off">Off</option>
            {FLOOR_STEPS.map((f) => (
              <option key={f} value={String(f)}>
                {Math.round(f * 100)}% of market pay
              </option>
            ))}
          </select>
        </label>
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Who', 'the best candidate of the same role'],
                ['Pay', `their ask, at most ${String(Math.round(P.rehireMaxPayRatio * 100))}% of market pay`],
                ['Only while', `the office has room and you stay profitable or keep ${String(P.rehireRunwayWeeks)} weeks of runway`],
                ['Unfilled for', `${String(P.rehireWaitWeeks)} weeks: the job is dropped`],
                ['Expected quits now', `${(refill.refillsPerWeek * 52).toFixed(1)} a year`],
                ['Hiring fees', `about +${fmtMoneyExact(refill.feesPerWeek)}/wk`],
              ]}
              total={['Firings and layoffs', 'never refilled']}
            />
          }
        >
          <label>
            <input type="checkbox" checked={rehire} aria-label="Auto-rehire quits" onChange={(ev) => setRehire(ev.target.checked)} /> Auto-rehire quits
          </label>
        </Tooltip>
        <Tooltip
          variant="control"
          content={
            <Breakdown
              rows={[
                ['People raised now', String(preview.people)],
                ['Added salary', `+${fmtMoneyExact(preview.addedPerWeek)}/wk`],
                ['Raise lands at', `floor + ${String(Math.round(P.payHeadroom * 100))}%`],
                ['Auto-rehire fees', rehire ? `about +${fmtMoneyExact(refill.feesPerWeek)}/wk` : 'off'],
              ]}
              total={['Fee', 'none']}
            />
          }
        >
          <button type="button" disabled={!changed} onClick={() => dispatch({ type: 'setStaffPolicy', payFloor: floor, rehire })}>
            Apply policies
          </button>
        </Tooltip>
      </div>
      <p className="hint" data-testid="policy-preview">
        {floor === null
          ? 'No pay floor: salaries change only when you set them.'
          : `Raises now: ${String(preview.people)} ${preview.people === 1 ? 'person' : 'people'}, +${fmtMoney(preview.addedPerWeek)}/wk (anyone below ${String(Math.round(floor * 100))}% of market pay, once their salary can change; never a cut).`}
      </p>
      <p className="hint" data-testid="rehire-preview">
        {rehire
          ? `Auto-rehire: about ${(refill.refillsPerWeek * 52).toFixed(1)} quits a year at today's morale, about +${fmtMoney(refill.feesPerWeek)}/wk in hiring fees; a replacement asks at most ${String(Math.round(refill.maxPayRatio * 100))}% of market pay.`
          : 'Auto-rehire off: quits leave their seat empty until you hire.'}
      </p>
      <p className="hint" data-testid="departure-history">
        <Tooltip
          content={
            <Breakdown
              rows={[
                [`Left in the last ${String(hist.windowWeeks)} weeks (quits and event departures)`, String(hist.leftRecent)],
                ['As a yearly pace', hist.perYear.toFixed(1)],
                ['Hiring fees at that pace (average salary)', `about +${fmtMoneyExact(hist.feesPerWeekAtRecentPace)}/wk`],
              ]}
              total={['The model above counts morale quits only', `${(refill.refillsPerWeek * 52).toFixed(1)} a year`]}
            />
          }
        >
          <span>
            Recent history: {String(hist.leftRecent)} left in the last {String(hist.windowWeeks)} weeks, counting quits and event or rival-offer departures (about {hist.perYear.toFixed(1)} a year, about +{fmtMoney(hist.feesPerWeekAtRecentPace)}/wk in fees if all were refilled).
          </span>
        </Tooltip>
      </p>
      {vacancies.length > 0 && (
        <p className="hint" data-testid="policy-vacancies">
          Open vacancies: {vacancies.map((v) => `${cap(v.role)} (${String(Math.max(0, tick - v.tick))} wk)`).join(', ')}.
        </p>
      )}
    </>
  );
}
