import { useState } from 'react';
import { useReplaceSaveGuard } from '../../components/useReplaceSaveGuard';
import { BALANCE } from '../../../data/balance';
import { weeklyChallenge } from '../../../sim';
import type { WeeklyChallenge, WeeklyRecord } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { scenarioById, scenarioUnlocked } from '../../profile/metaFormat';
import { useProfileStore } from '../../profile/profileStore';
import { useGameStore } from '../../store';
import { useTutorialStore } from '../../tutorial/tutorialStore';
import { useNow } from '../../useNow';
import { bestText, formatCountdown, launchDateText, sprintCardText, sprintOfChallenge, sprintStartChanges, twistsOf, weekClock, weeklyNumber } from '../../weekly';

/** Presentational card: everything comes in as props so tests can drive it with a fixed clock. */
export function WeeklyCardView({
  w,
  challenge,
  record,
  untilMs,
  readOnly,
  locked = false,
  error,
  onPlay,
}: {
  w: number;
  challenge: WeeklyChallenge | null;
  record: WeeklyRecord | undefined;
  untilMs: number;
  readOnly: boolean;
  /** The scenario is not unlocked in the profile (it still plays this week). */
  locked?: boolean;
  error: string | null;
  onPlay: () => void;
}) {
  const countdown = formatCountdown(untilMs);
  if (w < 0 || challenge === null) {
    return (
      <section className="panel weekly-card" aria-label="This week">
        <h3 className="panel-title">This week</h3>
        <p className="muted">Weekly challenges start {launchDateText()}.</p>
        <p className="hint">First one in <span className="num">{countdown}</span>.</p>
      </section>
    );
  }
  const scenario = scenarioById(challenge.scenarioId);
  const twists = twistsOf(challenge.mutatorIds);
  const bonus = BALANCE.weekly.bonusLp;
  const bonusLine = record?.bonusPaid === true ? 'Legacy bonus claimed' : `+${String(bonus)} LP on first finish`;
  // M39 G: a sprint week names its deadline and target (null = an M36 weekly, to 2045).
  const sprint = sprintOfChallenge(challenge);
  const startChanges = sprintStartChanges(challenge.scenarioId, sprint);
  const pts = BALANCE.victory.score.sprint.pts.toLocaleString('en-US');
  const bonusWhy = sprint
    ? 'A one-time Legacy point bonus for playing the sprint to its deadline. It only speeds up unlocks; weekly runs always play with neutral founder bonuses.'
    : 'A one-time Legacy point bonus for winning or surviving 10 years. It only speeds up unlocks; weekly runs always play with neutral founder bonuses.';
  return (
    <section className="panel weekly-card" aria-label="This week">
      <header className="weekly-head">
        <h3 className="panel-title">This week <span className="num muted">#{weeklyNumber(w)}</span></h3>
        <Tooltip content="The next challenge goes live Monday 00:00 UTC. A run you start now keeps this week's challenge even after it rolls over.">
          <span className="weekly-next hint" tabIndex={0}>Next in <span className="num" data-testid="weekly-countdown">{countdown}</span></span>
        </Tooltip>
      </header>
      <div className="weekly-scn">
        <strong>{scenario?.name ?? challenge.scenarioId}</strong>
        {locked && <Tooltip content="This scenario plays in the weekly even though you haven't unlocked it. It stays locked for normal runs."><span className="tag">Weekly only</span></Tooltip>}
      </div>
      <p className="weekly-tags">
        <Tooltip content={<Breakdown rows={[['Seed', 'fixed for the week: everyone plays the same world'], ['Founder loadout', 'standard (no bonuses)']]} />}><span className="tag">{challenge.difficulty.charAt(0).toUpperCase() + challenge.difficulty.slice(1)}</span></Tooltip>{' '}
        <Tooltip content="One autosave slot, no manual saves. Loading an older save breaks the run: no personal best and no bonus."><span className="tag ironman-badge">Ironman</span></Tooltip>{' '}
        <span className="tag">Standard loadout</span>
      </p>
      {sprint && scenario && (
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Score', `${pts} x log2(1 + founder value / target): the target scores ${pts}, three times it double that`],
                ['Founder value', 'your equity x the company value at calm markets on the deadline'],
                ['Off in a sprint', 'victory paths, selling the company and retiring'],
                ['Ends early', 'bankrupt scores 0; fired scores half'],
              ]}
            />
          }
        >
          <p className="weekly-sprint" tabIndex={0} data-testid="weekly-sprint">{sprintCardText(sprint, scenario.startTick)}</p>
        </Tooltip>
      )}
      {startChanges.length > 0 && (
        <div className="weekly-start" role="group" aria-label="Sprint start changes" data-testid="weekly-start">
          <strong>Sprint start</strong>
          <ul>
            {startChanges.map((c) => (
              <li key={c.id}>
                <Tooltip content={<Breakdown rows={c.rows} {...(c.total ? { total: c.total } : {})} />}>
                  <span className="hint" tabIndex={0}>{c.text}</span>
                </Tooltip>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul className="weekly-twists" aria-label="Twists">
        {twists.map((t) => (
          <li key={t.id}><strong>{t.name}</strong><span className="hint"> {t.text}</span></li>
        ))}
      </ul>
      <dl className="weekly-stats">
        <div>
          <dt>Best</dt>
          <dd className="num" data-testid="weekly-best">
            <Tooltip content={<Breakdown rows={[['Attempts', String(record?.attempts ?? 0)], ['Finished', String(record?.finished ?? 0)]]} total={['Best of the week', bestText(record)]} />}><span>{bestText(record)}</span></Tooltip>
          </dd>
        </div>
        <div>
          <dt>Bonus</dt>
          <dd><Tooltip content={bonusWhy}><span className="num">{bonusLine}</span></Tooltip></dd>
        </div>
      </dl>
      {readOnly && <p className="hint is-warn">Read-only profile: this run will not be credited.</p>}
      {error && <p role="alert" className="alert alert-bad">{error}</p>}
      <button type="button" className="primary" data-testid="weekly-play" onClick={onPlay}>Play this week</button>
    </section>
  );
}

export function WeeklyCard() {
  const now = useNow();
  const { w, untilMs } = weekClock(now);
  const profile = useProfileStore((s) => s.profile);
  const readOnly = useProfileStore((s) => s.readOnly);
  const startRun = useProfileStore((s) => s.startRun);
  const newGame = useGameStore((s) => s.newGame);
  const [error, setError] = useState<string | null>(null);
  const challenge = w >= 0 ? weeklyChallenge(w) : null;
  const scn = challenge ? scenarioById(challenge.scenarioId) : undefined;
  const guard = useReplaceSaveGuard();
  const play = (): void => guard.request(doPlay);
  const doPlay = (): void => {
    // Read the clock again: the card may have sat open across the rollover.
    const wk = weekClock(Date.now()).w;
    if (wk < 0) return;
    const c = weeklyChallenge(wk);
    const err = startRun(
      c.difficulty,
      ({ runId, profileId }) => newGame({ seed: c.seed, difficulty: c.difficulty, scenarioId: c.scenarioId, weekly: c.weekIndex, runId, profileId }),
      false,
      c,
    );
    setError(err);
    if (err === null) useTutorialStore.getState().detach();
  };
  return (
    <>
      {guard.dialog}
      <WeeklyCardView w={w} challenge={challenge} record={profile.weekly[String(w)]} untilMs={untilMs} readOnly={readOnly} locked={scn !== undefined && !scenarioUnlocked(profile, scn)} error={error} onPlay={play} />
    </>
  );
}
