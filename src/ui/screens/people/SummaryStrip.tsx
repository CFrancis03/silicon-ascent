// Summary strip: headcount by role and assignment, RP per week by discipline (same selector as the Research screen).
import { memo } from 'react';
import type { GameState, StaffRow } from '../../../sim';
import { ALERTS } from '../../../data/balance';
import { underpaidText } from '../../alerts';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtUnitSize } from '../../format';
import { cap, summarize } from './staffLogic';

function SummaryStripImpl({ game, rows }: { game: GameState; rows: readonly StaffRow[] }) {
  const s = summarize(game, rows);
  const underpaid = rows.filter((r) => r.payRatio !== null && r.payRatio < ALERTS.people.underpaidRatio).length;
  return (
    <section className="panel summary-strip" aria-label="Staff summary">
      <div className="summary-group">
        <h3 className="panel-title">Headcount by role</h3>
        <ul className="summary-list">
          {s.byRole.map((r) => (
            <li key={r.role}>
              <Tooltip content={`${String(r.count)} ${r.role} on the roster out of ${String(s.total)} (each represents about ${fmtUnitSize(game.company.unitSize)} people).`}>
                <span>
                  <span className="muted">{cap(r.role)}</span> <strong>{r.count}</strong>
                </span>
              </Tooltip>
            </li>
          ))}
        </ul>
      </div>
      <div className="summary-group">
        <h3 className="panel-title">By assignment</h3>
        <ul className="summary-list">
          {s.byAssignment.map((a) => (
            <li key={a.label}>
              <Tooltip content={a.label === 'Bench' ? 'Engineers, researchers and designers with no team: idle. Managers on the company team are not idle: they coordinate sales, marketing, support and ops.' : `${String(a.count)} of ${String(s.total)} staff.`}>
                <span>
                  <span className="muted">{a.label}</span> <strong className={a.label === 'Bench' && a.count > 0 ? 'is-warn' : undefined}>{a.count}</strong>
                </span>
              </Tooltip>
            </li>
          ))}
        </ul>
      </div>
      <div className="summary-group">
        <h3 className="panel-title">RP per week</h3>
        <ul className="summary-list" aria-label="RP per week by discipline">
          {s.rp.map((d) => (
            <li key={d.discipline}>
              <Tooltip
                content={
                  <Breakdown
                    rows={[['Produced last week', d.rate.toFixed(2)]]}
                    total={['Share of all RP', s.rpTotal > 0 ? `${((d.rate / s.rpTotal) * 100).toFixed(0)}%` : '-']}
                  />
                }
              >
                <span>
                  <span className="muted">{cap(d.discipline)}</span> <strong data-testid={`rp-${d.discipline}`}>{d.rate.toFixed(1)}</strong>
                </span>
              </Tooltip>
            </li>
          ))}
          <li>
            <span className="muted">Total</span> <strong>{s.rpTotal.toFixed(1)}</strong>
          </li>
        </ul>
      </div>
      {underpaid >= ALERTS.people.underpaidCount && (
        <p className="alert alert-warn" role="note">{underpaidText(underpaid)}</p>
      )}
    </section>
  );
}
export const SummaryStrip = memo(SummaryStripImpl);
