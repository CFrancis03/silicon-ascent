import { Tooltip } from '../../components/Tooltip';
import { useProfileStore } from '../../profile/profileStore';
import { pastWeekRows, weekClock } from '../../weekly';
import { useNow } from '../../useNow';

/** Past weekly challenges, newest first: your best per week, and "not played" for the last few weeks you skipped. */
export function PastWeeks() {
  const profile = useProfileStore((s) => s.profile);
  const now = useNow();
  const rows = pastWeekRows(profile, weekClock(now).w);
  return (
    <section className="panel" aria-label="Past weeks">
      <h3 className="panel-title">Past weeks</h3>
      {rows.length === 0 ? (
        <p className="muted">No past weekly challenges yet.</p>
      ) : (
        <div className="pr-table-wrap">
          <table className="data-table" aria-label="Past weekly challenges">
            <thead>
              <tr><th>Week</th><th>Dates (UTC)</th><th>Scenario</th><th>Twists</th><th>Difficulty</th><th>Best</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.w} className={r.played ? '' : 'muted'}>
                  <td className="num">{r.w}</td>
                  <td>{r.range}</td>
                  <td>
                    {r.scenario}
                    {r.sprint && <span className="hint"> · {r.sprint}</span>}
                  </td>
                  <td>{r.twists.join(', ')}</td>
                  <td>{r.difficulty}</td>
                  <td className="num">
                    {r.played ? (
                      <Tooltip content={`${String(r.attempts)} attempt${r.attempts === 1 ? '' : 's'}`}><span>{r.best}</span></Tooltip>
                    ) : (
                      r.best
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
