import { SubmitPanel } from '../leaderboard/SubmitPanel';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { postMortem } from '../../sim';
import { fmtMoney, fmtMoneyExact, fmtNum, formatDate } from '../format';
import { PATH_LABEL } from '../pathLabels';
import { useGameStore } from '../store';
import { SupportLink } from '../components/SupportLink';
import { ScoreBuild } from './ScoreBuild';
import { ScoreLegacy } from './ScoreLegacy';
import { moonshotVictoryName, winFigures, winRule } from '../winSummary';

const pts = (n: number): string => Math.round(n).toLocaleString('en-US');

const REASON: Record<string, string> = {
  bankruptcy: 'Bankruptcy: cash stayed at or below zero too long.',
  fired: 'Fired: the board ousted you.',
  timeout: 'Time ran out: you reached the end of the game without winning.',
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
        <h2 className="panel-title">{won ? `Victory: ${PATH_LABEL[o.path]}${o.path === 'moonshot' && moonshotVictoryName(g) ? ` (${moonshotVictoryName(g)})` : ''}` : 'Defeat'}</h2>
        <p>{won ? `${g.company.name} won in ${formatDate(g.tick)}.` : (REASON[o.reason] ?? o.reason)}</p>
        {!won && <p className="hint">The run ended on {formatDate(g.tick)}.</p>}
        {!won && (
          <ul className="post-mortem" aria-label="What went wrong">
            {postMortem(g, fmtMoney).lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        {o.kind === 'victory' && (
          <div aria-label="How you won">
            <p>{winRule(o.path, g)}</p>
            {winFigures(g, o.path).map(([label, v, why]) => (
              <div className="kv" key={label}>
                <span>{label}</span>
                <Tooltip content={<Breakdown rows={[[why, v]]} />}>
                  <span className="num">{v}</span>
                </Tooltip>
              </div>
            ))}
          </div>
        )}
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
              <Tooltip content={<Breakdown rows={[['Difficulty', g.difficulty]]} total={['Score multiplier', `x${score.difficultyMult.toFixed(2)}`]} />}>
                <span className="num">x{score.difficultyMult.toFixed(2)}</span>
              </Tooltip>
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
      <ScoreBuild g={g} />
      <SubmitPanel g={g} />
      <ScoreLegacy g={g} />
      <section className="panel" aria-label="Key stats">
        <h3 className="panel-title">Key stats</h3>
        {(
          [
            ['Peak valuation', fmtMoney(st.peakValuation), fmtMoneyExact(st.peakValuation), 'Highest company valuation reached during the run.'],
            ['Peak annual revenue', fmtMoney(st.peakAnnualRevenue), fmtMoneyExact(st.peakAnnualRevenue), 'Highest annualised revenue reached during the run.'],
            ['Founder wealth', fmtMoney(score?.founderWealth ?? 0), fmtMoneyExact(score?.founderWealth ?? 0), 'Your equity share of the final valuation (or sale price).'],
            ['Techs researched', String(g.research.purchasedCount), String(g.research.purchasedCount), 'Techs bought, including those gained through acquisitions.'],
            ['Peak segments dominated', String(st.peakDominated), String(st.peakDominated), 'Most market segments you led at once.'],
          ] as const
        ).map(([label, shown, exact, why]) => (
          <div className="kv" key={label}>
            <span>{label}</span>
            <Tooltip content={<Breakdown rows={[[why, exact]]} />}>
              <span className="num">{shown}</span>
            </Tooltip>
          </div>
        ))}
      </section>
      <div className="action-row">
        <button type="button" className="primary" onClick={quitToMenu}>New game</button>
        <SupportLink />
      </div>
    </div>
  );
}
