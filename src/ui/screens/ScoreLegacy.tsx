import { gameData } from '../../data';
import { buyNodeError, lpBreakdownOf } from '../../sim';
import type { GameState } from '../../sim';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { useMenuStore } from '../menuStore';
import { achievementById, scenarioById } from '../profile/metaFormat';
import { useProfileStore } from '../profile/profileStore';
import { useGameStore } from '../store';
import { fmtScore, weeklyNumber, weeklyVerdict } from '../weekly';

const x = (n: number): string => `x${n.toFixed(2)}`;

/** The legacy-points part of the end screen: how the LP were computed, what was earned and unlocked. */
export function ScoreLegacy({ g }: { g: GameState }) {
  const profile = useProfileStore((s) => s.profile);
  const readOnly = useProfileStore((s) => s.readOnly);
  const quitToMenu = useGameStore((s) => s.quitToMenu);
  const setTab = useMenuStore((s) => s.setTab);
  const lpb = lpBreakdownOf(g);
  if (!lpb) return null;
  const m = g.meta;
  const { subtotal, difficultyMult: diffMult, ironmanBroken: broken, brokenAs, total, lpMult, scorePerLegacyPoint, raw, lp: lpScore } = lpb;
  const mine = m.profileId === profile.id && m.runId !== null;
  const summary = mine ? profile.history.find((h) => h.runId === m.runId) : undefined;
  const credited = summary !== undefined;
  const newAch = (summary?.newAchievements ?? []).map(achievementById).filter((a) => a !== undefined);
  const lpAch = summary?.lpFromAchievements ?? 0;
  const lpWeekly = summary?.lpFromWeekly ?? 0;
  const lpTotal = lpScore + lpAch + lpWeekly;
  const wk = m.weekly;
  const verdict = wk && credited ? weeklyVerdict(profile.weekly[String(wk.weekIndex)], m.runId, summary.score) : null;
  const before = profile.lp - lpTotal;
  const scenarios = newAch.flatMap((a) => (a.unlocksScenario === null ? [] : [scenarioById(a.unlocksScenario)])).filter((s) => s !== undefined);
  const nodes = credited
    ? gameData.founderTree.filter((n) => n.cost > before && n.cost <= profile.lp && buyNodeError(profile, n.id, gameData) === null)
    : [];
  const why = !mine
    ? 'This run is not linked to your profile (a harness run, an imported save, or another profile), so it earns no legacy points.'
    : readOnly
      ? 'Your profile is read-only (newer version), so nothing was credited.'
      : 'This run was already credited, or was not started from this profile.';
  return (
    <section className="panel score-legacy" aria-label="Legacy points">
      <h3 className="panel-title">Legacy points</h3>
      <div className="sl-hero">
        <Tooltip
          content={
            <Breakdown
              rows={[['LP from score', String(lpScore)], ['LP from new achievements', String(lpAch)], ...(wk ? [['LP from the weekly bonus', String(lpWeekly)] as [string, string]] : [])]}
              total={['LP earned this run', String(lpTotal)]}
            />
          }
        >
          <strong className="stat-value num" data-testid="lp-earned">{credited ? `+${String(lpTotal)}` : String(lpScore)}</strong>
        </Tooltip>
        <span className="muted">{credited ? `LP earned. Balance ${String(profile.lp)} (was ${String(before)}).` : 'LP the score would earn.'}</span>
      </div>
      <div className="lp-calc" aria-label="LP breakdown">
        <div className="lp-step"><span className="lp-step-label">Score before difficulty</span><Tooltip content={<Breakdown rows={[['Outcome + wealth + tech + market + speed', subtotal.toLocaleString('en-US')]]} />}><span className="num">{Math.round(subtotal).toLocaleString('en-US')}</span></Tooltip></div>
        <span className="lp-op" aria-hidden="true">x</span>
        <div className="lp-step"><span className="lp-step-label">{brokenAs !== null ? `${brokenAs} rate (ironman broken)` : `Difficulty (${g.difficulty})`}</span><Tooltip content={<Breakdown rows={[['Score multiplier', x(diffMult)]]} />}><span className="num">{x(diffMult)}</span></Tooltip></div>
        <span className="lp-op" aria-hidden="true">=</span>
        <div className="lp-step"><span className="lp-step-label">Total score</span><Tooltip content={<Breakdown rows={[['Subtotal', subtotal.toLocaleString('en-US')], ['Difficulty', x(diffMult)]]} total={['Total', total.toLocaleString('en-US')]} />}><span className="num">{total.toLocaleString('en-US')}</span></Tooltip></div>
        <span className="lp-op" aria-hidden="true">x</span>
        <div className="lp-step"><span className="lp-step-label">Scenario</span><Tooltip content={<Breakdown rows={[[scenarioById(m.scenarioId)?.name ?? m.scenarioId, x(lpMult)]]} />}><span className="num">{x(lpMult)}</span></Tooltip></div>
        <span className="lp-op" aria-hidden="true">/</span>
        <div className="lp-step"><span className="lp-step-label">Points per LP</span><Tooltip content={<Breakdown rows={[['Score points that buy one legacy point', String(scorePerLegacyPoint)]]} />}><span className="num">{scorePerLegacyPoint}</span></Tooltip></div>
        <span className="lp-op" aria-hidden="true">=</span>
        <div className="lp-step lp-result"><span className="lp-step-label">LP from score</span><Tooltip content={<Breakdown rows={[[`${total.toLocaleString('en-US')} x ${x(lpMult)} / ${String(scorePerLegacyPoint)}`, raw.toFixed(2)]]} total={['Rounded down', String(lpScore)]} />}><strong className="num" data-testid="lp-from-score">{lpScore}</strong></Tooltip></div>
      </div>
      {wk && (
        <div className="wk-verdict" aria-label="Weekly result" data-testid="weekly-result">
          <strong>Weekly challenge, week {weeklyNumber(wk.weekIndex)}</strong>
          {verdict?.kind === 'new-best' && <span className="wk-new-best" data-testid="weekly-new-best">New best! {fmtScore(verdict.best)} this week.</span>}
          {verdict?.kind === 'below' && <span>Score {fmtScore(verdict.score)}. This week's best is {fmtScore(verdict.best)}.</span>}
          {(verdict === null || verdict.kind === 'none') && <span className="hint">{broken ? 'Ironman was broken, so this run sets no weekly best.' : 'This run set no weekly best.'}</span>}
          {lpWeekly > 0 && (
            <Tooltip content="One-time Legacy point bonus for the first qualifying finish of this week: a win, or ten years played.">
              <span data-testid="weekly-bonus">Weekly bonus: <strong className="num">+{lpWeekly} LP</strong></span>
            </Tooltip>
          )}
        </div>
      )}
      {broken && <p className="hint is-warn">Ironman was broken by a rollback: LP is computed at the {brokenAs ?? 'hard'} multiplier and Brutal-only achievements were dropped.</p>}
      {!credited && <p className="hint is-warn" role="status">{why}</p>}
      {credited && (
        <div className="sl-cols">
          <div>
            <h4 className="panel-sub">Achievements earned this run</h4>
            {newAch.length === 0 ? <p className="hint">No new achievements.</p> : (
              <ul className="sl-list" data-testid="run-achievements">
                {newAch.map((a) => (
                  <li key={a.id}><strong>{a.hidden ? `${a.name} (hidden)` : a.name}</strong> <span className="tag num">+{a.lpReward} LP</span><div className="hint">{a.description}</div></li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4 className="panel-sub">Newly unlocked</h4>
            <ul className="sl-list" data-testid="run-unlocks">
              {scenarios.map((s) => <li key={s.id}>Scenario: <strong>{s.name}</strong></li>)}
              {nodes.map((n) => <li key={n.id}>Now affordable: <strong>{n.name}</strong> <span className="muted num">{n.cost} LP</span></li>)}
              {scenarios.length === 0 && nodes.length === 0 && <li className="hint">Nothing new this run.</li>}
            </ul>
          </div>
        </div>
      )}
      <div className="action-row">
        <button
          type="button"
          className="primary"
          onClick={() => {
            setTab('founder');
            quitToMenu();
          }}
        >
          Open the Founder tree
        </button>
      </div>
    </section>
  );
}
