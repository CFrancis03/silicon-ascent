import { Breakdown, Tooltip } from '../components/Tooltip';
import { scoreExplain } from '../scoreExplain';
import type { GameState } from '../../sim';
import { fmtPct } from '../format';

const pts = (n: number): string => Math.round(n).toLocaleString('en-US');

/** L14: how the score was built, part by part, with this run's inputs. */
export function ScoreBuild({ g }: { g: GameState }) {
  const e = scoreExplain(g);
  if (!e) return null;
  return (
    <section className="panel" aria-label="How the score was built">
      <h3 className="panel-title">How the score was built</h3>
      <p className="hint">{e.summary}</p>
      <table className="fin-table" aria-label="Score parts">
        <thead>
          <tr><th>Part</th><th>Points</th><th>Share</th><th>How it was worked out</th></tr>
        </thead>
        <tbody>
          {e.lines.map((l) => (
            <tr key={l.key} data-part={l.key}>
              <td>{l.label}{e.biggest?.key === l.key && l.points > 0 ? <span className="tag"> biggest</span> : null}</td>
              <td className="num">
                <Tooltip content={<Breakdown rows={[['Points', pts(l.points)], ['Share of the subtotal', fmtPct(l.share, 1)]]} />}>
                  <span>{pts(l.points)}</span>
                </Tooltip>
              </td>
              <td className="num" data-plain="">{fmtPct(l.share, 0)}</td>
              <td>{l.how}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
