import { memo, useState } from 'react';
import { gameData } from '../../../data';
import { achievementTiming } from '../../../sim';
import type { AchievementDef, MetaProfile } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { formatDate } from '../../format';
import { achievementProgress, achievementState, scenarioById } from '../../profile/metaFormat';
import type { AchState } from '../../profile/metaFormat';
import { useProfileStore } from '../../profile/profileStore';

const WHEN_LABEL = { tick: 'During a run', end: 'At the end of a run', profile: 'Across all your runs' } as const;

const Card = memo(function Card({ a, state, p }: { a: AchievementDef; state: AchState; p: MetaProfile }) {
  const hiddenLocked = state === 'hidden';
  const got = p.achievements[a.id];
  const unlock = a.unlocksScenario !== null && !hiddenLocked ? scenarioById(a.unlocksScenario) : undefined;
  const prog = state === 'earned' ? null : achievementProgress(p, a);
  const timing = achievementTiming(a.condition);
  return (
    <article className={`ach-card ach-${state}`} aria-label={hiddenLocked ? 'Hidden achievement' : `${a.name}, ${state}`} data-ach={a.id}>
      <header className="ach-head">
        <span className="ach-icon" aria-hidden="true">{state === 'earned' ? '✓' : hiddenLocked ? '?' : '○'}</span>
        <h4>{hiddenLocked ? '???' : a.name}</h4>
        <Tooltip content={<Breakdown rows={[['One-time reward, paid when a run ends', `${String(a.lpReward)} LP`], ['Counts on Story difficulty', a.storyOk ? 'yes' : 'no']]} />}>
          <span className="tag num ach-lp">+{a.lpReward} LP</span>
        </Tooltip>
      </header>
      <p className="ach-desc">{hiddenLocked ? 'Hidden. Keep playing to find out.' : a.description}</p>
      {prog && (
        <div className="ach-prog">
          <span className="meter" role="img" aria-label={`Progress ${String(prog.have)} of ${String(prog.need)} ${prog.what}`}>
            <span style={{ width: `${(prog.have / prog.need) * 100}%` }} />
          </span>
          <span className="num hint">{prog.have} / {prog.need} {prog.what}</span>
        </div>
      )}
      <footer className="ach-foot">
        {got ? (
          <span className="hint">Run #{got.runId}, {formatDate(got.tick)}, {got.difficulty}</span>
        ) : (
          !hiddenLocked && <span className="hint">{WHEN_LABEL[timing]}{a.storyOk ? '' : ', Normal or harder'}</span>
        )}
        {unlock && <span className="tag is-ok">Unlocks {unlock.name}</span>}
      </footer>
    </article>
  );
});

type Filter = 'all' | 'earned' | 'locked';

export function Achievements() {
  const profile = useProfileStore((s) => s.profile);
  const [filter, setFilter] = useState<Filter>('all');
  const all = gameData.achievements;
  const earned = all.filter((a) => profile.achievements[a.id] !== undefined);
  const lp = earned.reduce((n, a) => n + a.lpReward, 0);
  const shown = all.filter((a) => filter === 'all' || (filter === 'earned') === (profile.achievements[a.id] !== undefined));
  return (
    <div className="achievements">
      <section className="panel ach-summary">
        <div>
          <span className="stat-label">Earned</span>
          <Tooltip content={<Breakdown rows={[['Earned', String(earned.length)], ['Hidden still to find', String(all.filter((a) => a.hidden && profile.achievements[a.id] === undefined).length)]]} total={['Total achievements', String(all.length)]} />}>
            <strong className="stat-value num" data-testid="ach-count">{earned.length} / {all.length}</strong>
          </Tooltip>
        </div>
        <div>
          <span className="stat-label">LP from achievements</span>
          <Tooltip content={<Breakdown rows={earned.map((a): [string, string] => [a.name, `${String(a.lpReward)} LP`]).slice(0, 12)} total={['Total', `${String(lp)} LP`]} />}>
            <strong className="stat-value num">{lp}</strong>
          </Tooltip>
        </div>
        <div className="seg-btns" role="group" aria-label="Filter">
          {(['all', 'earned', 'locked'] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0]?.toUpperCase()}{f.slice(1)}</button>
          ))}
        </div>
      </section>
      <div className="ach-grid">
        {shown.map((a) => <Card key={a.id} a={a} state={achievementState(profile, a)} p={profile} />)}
      </div>
    </div>
  );
}
