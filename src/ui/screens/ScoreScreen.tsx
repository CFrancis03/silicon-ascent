import { BALANCE } from '../../data/balance';
import { SubmitPanel } from '../leaderboard/SubmitPanel';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { exitPointsText, postMortem } from '../../sim';
import { fmtMoney, fmtMoneyExact, fmtNum, formatDate } from '../format';
import { nearMissView } from '../nearMiss';
import { PATH_LABEL } from '../pathLabels';
import { useGameStore } from '../store';
import { SupportLink } from '../components/SupportLink';
import { ShareCardPanel } from '../feel/ShareCardPanel';
import { EndHero } from '../feel/EndHero';
import { FeedbackLink } from '../components/FeedbackLink';
import { CopyRunSummary } from '../components/CopyRunSummary';
import { ScoreBuild } from './ScoreBuild';
import { EndBests } from '../hooks/Bests';
import { ScoreLegacy } from './ScoreLegacy';
import { PostMortem } from './PostMortem';
import { SprintResult } from './SprintResult';
import { moonshotVictoryName, winFigures, winRule } from '../winSummary';

const SC = BALANCE.victory.score;
const pts = (n: number): string => Math.round(n).toLocaleString('en-US');

const REASON: Record<string, string> = {
  bankruptcy: 'Bankruptcy: cash stayed at or below zero too long.',
  fired: 'Fired: the board ousted you.',
  timeout: 'Time ran out: you reached the end of the game without winning.',
  sold: 'You sold the company.',
  retired: 'You retired: no victory was left within reach, so the run ended early at calm-market value.',
};

/** End-of-run screen: outcome, score breakdown, key stats, New game. */
export function ScoreScreen() {
  const g = useGameStore((s) => s.game);
  const quitToMenu = useGameStore((s) => s.quitToMenu);
  if (!g?.outcome) return null;
  const o = g.outcome;
  const score = g.victory.score;
  const won = o.kind === 'victory';
  const sprint = score?.sprint !== undefined;
  const st = g.victory.stats;
  // M28 C11: a loss counts wealth, tech and market at score.weight and is capped (older breakdowns: weight 1, no cap).
  const weight = score?.weight ?? 1;
  const half = weight !== 1 ? ` Counted at ${fmtNum(weight * 100, 0)}% for a loss.` : '';
  // M39 A: a sale's or firing's outcome points scale with the company's real growth since the start.
  const exitLine = score && o.kind === 'defeat' ? exitPointsText(score, o.reason, BALANCE) : null;
  const rows: [string, number, string][] = score
    ? [
        ['Outcome', score.outcome, won ? 'Base points for the victory.' : (exitLine ?? 'Base points for this ending.')],
        ['Wealth', score.wealth * weight, `1000 x log10(1 + founder wealth / $1M); founder wealth ${fmtMoneyExact(score.founderWealth)}.${half}`],
        ['Technology', score.tech * weight, `10 per tech bought (${String(g.research.purchasedCount)}) + 400 per moonshot (${String(st.moonshotsCompleted)}).${half}`],
        ['Market', score.market * weight, `Weeks leading segments: ${String(st.segmentWeeksLed)}; peak platform share ${fmtNum(st.peakLegacyShare * 100, 0)}%.${half}`],
        ['Speed', score.speed, won ? `Bonus for finishing before 2045: ${fmtNum(SC.perYearEarly, 0)} a year early.` : 'Only victories earn a speed bonus.'],
        ...(!won && (score.nearMiss ?? 0) > 0
          ? ([['Near miss', score.nearMiss ?? 0, `Up to ${fmtNum(SC.nearMissPts, 0)} for the furthest you got toward a win (best victory bar ${fmtNum(st.peakProgress * 100, 0)}%; points start at ${fmtNum(SC.nearMissFrom * 100, 0)}%).`]] as [string, number, string][])
          : []),
        ...((score.capped ?? 0) > 0
          ? ([['Loss cap', -(score.capped ?? 0), `A loss scores at most ${fmtNum(SC.lossCap, 0)} before the difficulty multiplier, so any win beats any loss.`]] as [string, number, string][])
          : []),
      ]
    : [];
  return (
    <div className="dashboard score-screen" role="region" aria-label="End of run">
      <EndHero />
      {/* M39 G: a weekly sprint shows its target, founder value and result instead of the outcome and score panels. */}
      {sprint ? (
        <>
          <SprintResult g={g} />
          {o.kind === 'defeat' && o.reason === 'bankruptcy' && (
            <section className="panel" aria-label="What went wrong">
              <PostMortem g={g} />
            </section>
          )}
        </>
      ) : (
      <>
      <section className={`panel ${won ? 'tone-good' : 'tone-bad'}`}>
        <h2 className="panel-title">{won ? `Victory: ${PATH_LABEL[o.path]}${o.path === 'moonshot' && moonshotVictoryName(g) ? ` (${moonshotVictoryName(g)})` : ''}` : 'Defeat'}</h2>
        <p>{won ? `${g.company.name} won in ${formatDate(g.tick)}.` : (REASON[o.reason] ?? o.reason)}</p>
        {exitLine && (
          <p className="hint" data-testid="exit-points">
            {exitLine}
          </p>
        )}
        {!won && <p className="hint">The run ended on {formatDate(g.tick)}.</p>}
        {!won && (
          <p className="hint" data-testid="near-miss-score">
            {nearMissView(g, score?.nearMiss ?? 0).text}
          </p>
        )}
        {!won && o.reason === 'bankruptcy' && <PostMortem g={g} />}
        {!won && o.reason !== 'bankruptcy' && (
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
      </>
      )}
      <EndBests g={g} />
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
      <ShareCardPanel />
      <div className="action-row">
        <button type="button" className="primary" onClick={quitToMenu}>New game</button>
        <SupportLink />
        <FeedbackLink />
        <CopyRunSummary />
      </div>
    </div>
  );
}
