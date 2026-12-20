// M37 next goal bar (hooks-m37.md §2): one compact line under the top bar, "Next: <goal> · <weeks to go> · Go".
import { BALANCE } from '../../data/balance';
import type { GoalSource, NextGoal } from '../../sim';
import { goScreen } from '../advisor/stage';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtPct } from '../format';
import { claimableGoal, etaText, stallLever } from './hooksText';
import { useMemo } from 'react';
import { ClaimButton } from '../components/MilestoneCards';
import { milestoneCards } from '../../sim';
import { usePrefs } from '../prefs';
import { useGameStore } from '../store';
import { useViewUi } from '../viewState';
import { useGoalPace } from './goalPace';
import './hooks.css';

const SOURCE_LABEL: Readonly<Record<GoalSource, string>> = {
  garage: 'Garage goal',
  sprint: 'Weekly sprint',
  milestone: 'Era milestone',
  victory: 'Victory path',
  era: 'Next era',
};

function etaWhy(g: NextGoal): string {
  if (g.eta === null) return 'Judging your pace…';
  if (g.exactEta !== null && typeof g.eta === 'number') return g.source === 'era' ? 'The tech target is met: the era starts when its window opens.' : "The hold's own clock.";
  if (g.eta === 'stalled') return g.stalled ? 'The hold clock is draining: get back over the bar.' : `No progress over the last weeks. Lever: ${stallLever(g)}.`;
  if (g.eta === 'too-slow') return g.source === 'sprint' ? 'At this pace founder value would not get there before the sprint deadline.' : 'At this pace it would not finish before the run ends.';
  if (g.source === 'sprint') return `Your founder value pace (calm markets) over the last 13 weeks; each step up is worth ${BALANCE.victory.score.sprint.pts.toLocaleString('en-US')} more points.`;
  return g.source === 'era' ? 'Your research pace, within the era window.' : 'Your pace over the last 13 weeks.';
}

/** Anchors inside the Dashboard's "More" box: open it in Simple so the Go lands on something. */
const IN_MORE = new Set(['next-goals', 'victory-guide']);

function go(screen: NextGoal['screen'], focus: string | null): void {
  if (screen === 'dashboard' && focus !== null && IN_MORE.has(focus)) useViewUi.getState().setOpen('dashboard', true);
  goScreen(screen, focus);
}

export function GoalBar() {
  const show = usePrefs((s) => s.showGoalBar);
  const running = useGameStore((s) => s.game?.status === 'running');
  const goal = useGoalPace((s) => s.goal);
  const game = useGameStore((s) => s.game);
  const claim = useMemo(() => (game && running ? claimableGoal(game) : null), [game?.victory.milestones, game?.world.era, running]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!show || !running) return null;
  if (claim && game) {
    const card = milestoneCards(game).find((c) => c.path === claim.path);
    return (
      <div className="goal-bar is-claim" data-testid="goal-bar" data-goal={`claim:${claim.path}:${String(claim.era)}`} aria-label="Next goal">
        <span className="goal-bar-kicker">Next</span>
        <span className="goal-bar-label" data-testid="goal-bar-label">{claim.label}: claim it</span>
        <span className="goal-bar-rest muted">banks progress toward victory</span>
        {card && <ClaimButton g={game} c={card} era={claim.era} />}
      </div>
    );
  }
  if (!goal) {
    return (
      <div className="goal-bar" data-testid="goal-bar" aria-label="Next goal">
        <span className="goal-bar-kicker">Next</span>
        <span className="goal-bar-label">Pick a path</span>
        <span className="goal-bar-rest muted">Nothing is in motion yet.</span>
        <button type="button" className="link goal-bar-go" onClick={() => go('dashboard', 'victory-guide')} aria-label="Go: open the Victory guide">
          Go
        </button>
      </div>
    );
  }
  const rows: [string, string][] = [
    ['Kind', SOURCE_LABEL[goal.source]],
    ['Progress', fmtPct(goal.meter)],
    ...(goal.holdLeft > 0 ? ([['Hold still needed after reaching', `${String(goal.holdLeft)} wk`]] as [string, string][]) : []),
    ['Weeks to go', etaText(goal.eta)],
  ];
  const lever = goal.eta === 'stalled' || goal.eta === 'too-slow' ? stallLever(goal) : null;
  return (
    <div className="goal-bar" data-testid="goal-bar" data-goal={goal.key} aria-label="Next goal">
      <span className="goal-bar-kicker">Next</span>
      <span className="goal-bar-label" data-testid="goal-bar-label">{goal.label}</span>
      <span className="goal-bar-meter" aria-hidden="true">
        <i style={{ width: `${String(Math.round(goal.meter * 100))}%` }} />
      </span>
      <Tooltip content={<Breakdown rows={rows} total={['Why', etaWhy(goal)]} />}>
        <span className={`goal-bar-eta num${typeof goal.eta === 'number' ? '' : ' is-muted'}`} data-testid="goal-bar-eta">
          {etaText(goal.eta)}
          {lever ? ` · ${lever}` : ''}
        </span>
      </Tooltip>
      <button type="button" className="link goal-bar-go" onClick={() => go(goal.screen, goal.focus)} aria-label={`Go: ${goal.label}`}>
        Go
      </button>
    </div>
  );
}
