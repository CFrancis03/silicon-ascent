import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, formatDate } from '../format';
import { PATH_LABEL } from '../pathLabels';
import { useGameStore } from '../store';

const pts = (n: number): string => Math.round(n).toLocaleString('en-US');

const REASON: Record<string, string> = {
  bankruptcy: 'Bankruptcy: cash stayed at or below zero too long.',
  fired: 'Fired: the board ousted you.',
  timeout: 'Time ran out: the run reached 2045.',
  sold: 'You sold the company.',
};

/** End-of-run screen: outcome, score breakdown, key stats, New game. */
export function ScoreScreen() {
  const g = useGameStore((s) => s.game);
  const quitToMenu = useGameStore((s) => s.quitToMenu);
  if (!g?.outcome) return null;
  const o = g.outcome;
  const score = g.victory.score;
  const won = o.kind === 'victory';
  const st = g.victory.stats;
  const rows: [string, number, string][] = score
    ? [
        ['Outcome', score.outcome, won ? 'Base points for the victory.' : 'Base points for this ending.'],
        ['Wealth', score.wealth, `1000 x log10(1 + founder wealth / $1M); founder wealth ${fmtMoneyExact(score.founderWealth)}`],
        ['Technology', score.tech, `10 per tech bought (${String(g.research.purchasedCount)}) + 400 per moonshot (${String(st.moonshotsCompleted)})`],
        ['Market', score.market, `Weeks leading segments: ${String(st.segmentWeeksLed)}; peak platform share ${fmtNum(st.peakLegacyShare * 100, 0)}%`],
        ['Speed', score.speed, won ? 'Bonus for finishing before 2045.' : 'Only victories earn a speed bonus.'],
      ]
    : [];
  return (
    <div className="dashboard score-screen" role="region" aria-label="End of run">
      <section className={`panel ${won ? 'tone-good' : 'tone-bad'}`}>
        <h2 className="panel-title">{won ? `Victory: ${PATH_LABEL[o.path]}` : 'Defeat'}</h2>
        <p>{won ? `${g.company.name} won in ${formatDate(o.tick)}.` : `${REASON[o.reason] ?? o.reason} (${formatDate(o.tick)})`}</p>
      </section>
      <section className="panel" aria-label="Score">
        <h3 className="panel-title">Score</h3>
        {rows.map(([label, v, why]) => (
          <div className="kv" key={label}>
            <span>{label}</span>
            <Tooltip content={<Breakdown rows={[[why, pts(v)]]} />}>
              <span className="num">{pts(v)}</span>
            </Tooltip>
          </div>
        ))}
        {score && (
          <>
            <div className="kv">
              <span>Difficulty multiplier</span>
              <span className="num">x{score.difficultyMult.toFixed(2)}</span>
            </div>
            <div className="kv">
              <strong>Total</strong>
              <Tooltip content={<Breakdown rows={[['Subtotal', pts(score.subtotal)], ['Difficulty', `x${score.difficultyMult.toFixed(2)}`]]} total={['Total', pts(score.total)]} />}>
                <strong className="stat-value num" aria-label="Total score">{pts(score.total)}</strong>
              </Tooltip>
            </div>
            <div className="kv">
              <span>Legacy points</span>
              <Tooltip content={<Breakdown rows={[['Total score / 500, rounded down', String(score.legacyPoints)]]} />}>
                <span className="num">{score.legacyPoints}</span>
              </Tooltip>
            </div>
          </>
        )}
      </section>
      <section className="panel" aria-label="Key stats">
        <h3 className="panel-title">Key stats</h3>
        <div className="kv"><span>Peak valuation</span><span className="num">{fmtMoney(st.peakValuation)}</span></div>
        <div className="kv"><span>Peak annual revenue</span><span className="num">{fmtMoney(st.peakAnnualRevenue)}</span></div>
        <div className="kv"><span>Founder wealth</span><span className="num">{fmtMoney(score?.founderWealth ?? 0)}</span></div>
        <div className="kv"><span>Techs researched</span><span className="num">{g.research.purchasedCount}</span></div>
        <div className="kv"><span>Peak segments dominated</span><span className="num">{st.peakDominated}</span></div>
      </section>
      <div className="action-row">
        <button type="button" className="primary" onClick={quitToMenu}>New game</button>
      </div>
    </div>
  );
}
