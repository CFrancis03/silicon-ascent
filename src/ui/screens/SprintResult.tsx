// M39 G weekly sprint end screen (docs/specs/m39-living-market.md §G): the target, how far founder value got and the
// result. Replaces the normal outcome and score panels for a sprint. No green: accent and neutral colours only.
import { BALANCE } from '../../data/balance';
import type { GameState } from '../../sim';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct, formatDate } from '../format';
import { fmtScore, sprintResult } from '../weekly';

export function SprintResult({ g }: { g: GameState }) {
  const r = sprintResult(g.victory.score, g.outcome);
  if (!r) return null;
  const pts = BALANCE.victory.score.sprint.pts;
  const meter = Math.min(1, r.progress);
  return (
    <section className="panel sprint-result" aria-label="Sprint result" data-testid="sprint-result">
      <h2 className="panel-title">Weekly sprint</h2>
      <p className={`sprint-headline${r.beaten ? ' is-beaten' : ''}`} data-testid="sprint-headline">{r.headline}</p>
      <p>{r.text}</p>
      <div className="kv">
        <span>Target</span>
        <Tooltip content={<Breakdown rows={[['Founder value that scores ' + fmtScore(pts), fmtMoneyExact(r.target)]]} />}>
          <span className="num" data-testid="sprint-target">{fmtMoney(r.target)}</span>
        </Tooltip>
      </div>
      <div className="kv">
        <span>Founder value</span>
        <Tooltip content={<Breakdown rows={[['Your equity x the company value at calm markets', fmtMoneyExact(r.wealth)]]} />}>
          <span className="num" data-testid="sprint-wealth">{fmtMoney(r.wealth)}</span>
        </Tooltip>
      </div>
      <div className="kv">
        <span>Progress</span>
        <span className="num" data-testid="sprint-progress">{fmtPct(r.progress)} of the target</span>
      </div>
      <div className="sprint-meter" aria-hidden="true">
        <i style={{ width: `${String(Math.round(meter * 100))}%` }} />
      </div>
      <div className="kv">
        <strong>Score</strong>
        <Tooltip content={<Breakdown rows={[['Formula', `${fmtScore(pts)} x log2(1 + founder value / target)`], ['Legacy points from score', 'none: the weekly bonus pays on finishing']]} total={['Score', fmtScore(r.score)]} />}>
          <strong className="stat-value num" aria-label="Total score">{fmtScore(r.score)}</strong>
        </Tooltip>
      </div>
      <p className="hint">The sprint ended on {formatDate(g.tick)}.</p>
    </section>
  );
}
