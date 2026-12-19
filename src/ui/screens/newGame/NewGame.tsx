import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { gameData } from '../../../data';
import { BALANCE, DIFFICULTY } from '../../../data/balance';
import { DIFFICULTY_LEVELS, resolveStartBonuses, sanitizeLoadout, validateLoadout } from '../../../sim';
import type { Difficulty, Loadout } from '../../../sim';
import { Breakdown, Hint, Tooltip } from '../../components/Tooltip';
import { leaderboardConfigured } from '../../leaderboard/config';
import { startRankedRun } from '../../leaderboard/startRanked';
import { NODE_INDEX, pct, scenarioById, scenarioYear } from '../../profile/metaFormat';
import { useProfileStore } from '../../profile/profileStore';
import { useGameStore } from '../../store';
import { useNewGameChoice } from '../../tutorial/newGameChoice';
import { useReplaceSaveGuard } from '../../components/useReplaceSaveGuard';
import { useTutorialStore } from '../../tutorial/tutorialStore';
import { LoadoutPicker } from './LoadoutPicker';
import { ScenarioPicker } from './ScenarioPicker';
import { WeeklyCard } from './WeeklyCard';
import { StartBests } from '../../hooks/Bests';

const DIFF_BLURB: Record<Difficulty, string> = {
  story: 'Forgiving: extra cash, gentle rivals. Only milestone achievements count.',
  normal: 'The intended experience.',
  hard: 'Thin margins, aggressive rivals.',
  brutal: 'A gentle opening, then over twenty years rivals get smarter and markets harsher. Ironman: one autosave, no manual saves.',
};

type TutorialDifficulty = 'story' | 'normal';
const TUTORIAL_DIFFICULTIES: readonly { id: TutorialDifficulty; blurb: string }[] = [
  { id: 'story', blurb: 'Forgiving: extra cash, gentle rivals' },
  { id: 'normal', blurb: 'The real game' },
];

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

function Step({ n, title, hint, children }: { n: number; title: string; hint: string; children: ReactNode }) {
  return (
    <section className="panel ng-step" aria-labelledby={`ng-step-${String(n)}`}>
      <header className="ng-step-head">
        <span className="ng-step-n num" aria-hidden="true">{n}</span>
        <div>
          <h3 id={`ng-step-${String(n)}`}>{title}</h3>
          <p className="hint">{hint}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

const RANKED_LOCK = 'Ranked runs use the garage start and no founder bonuses';
const DEFAULT_LOADOUT: Loadout = { traitId: BALANCE.meta.defaultTraitId, passiveIds: [] };

export function IronmanWarning({ ranked = false }: { ranked?: boolean }) {
  return (
    <div className="alert alert-warn ng-ironman" role="note">
      <strong>Ironman rules{ranked ? ' (ranked)' : ' (Brutal)'}.</strong> The game keeps one autosave slot, written every quarter and when you quit;
      manual save slots are disabled. Loading anything older than your last autosave counts as a rollback: the run stays playable
      but is marked as broken, earning LP at Hard's rate and no Brutal-only achievements.
    </div>
  );
}

export function NewGame({ extra }: { extra?: ReactNode }) {
  const newGame = useGameStore((s) => s.newGame);
  const profile = useProfileStore((s) => s.profile);
  const readOnly = useProfileStore((s) => s.readOnly);
  const startRun = useProfileStore((s) => s.startRun);
  const saveLoadout = useProfileStore((s) => s.saveLoadout);
  const [seed, setSeed] = useState(() => String(randomSeed()));
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [scenarioId, setScenarioId] = useState<string>(BALANCE.meta.defaultScenarioId);
  const [loadout, setLoadout] = useState<Loadout>(() => sanitizeLoadout(profile, gameData, BALANCE));
  const [error, setError] = useState<string | null>(null);
  const [ranked, setRanked] = useState(false);
  // "New game with tutorial" opens an inline choice (Story or Normal, in the default garage start).
  const choiceOpen = useNewGameChoice((s) => s.open);
  const setChoiceOpen = useNewGameChoice((s) => s.setOpen);
  // E11: the chooser starts on the difficulty already picked (Story stays Story; Normal, Hard and Brutal give Normal) until the player chooses.
  const [tutPick, setTutPick] = useState<TutorialDifficulty | null>(null);
  const tutDifficulty: TutorialDifficulty = tutPick ?? (difficulty === 'story' ? 'story' : 'normal');
  const setTutDifficulty = setTutPick;
  const choiceRef = useRef<HTMLFieldSetElement>(null);
  // On a laptop screen the choice opens below the fold; bring it into view so the click visibly does something.
  useEffect(() => {
    if (choiceOpen) (choiceRef.current as { scrollIntoView?: (o: ScrollIntoViewOptions) => void } | null)?.scrollIntoView?.({ block: 'nearest' });
  }, [choiceOpen]);

  const rankedOn = ranked && !choiceOpen;
  const shownDifficulty: Difficulty = choiceOpen ? tutDifficulty : difficulty;
  const shownScenarioId = choiceOpen || rankedOn ? BALANCE.meta.defaultScenarioId : scenarioId;
  const scenario = scenarioById(shownScenarioId);
  const effLoadout = rankedOn ? DEFAULT_LOADOUT : loadout;
  const loadoutError = rankedOn ? null : validateLoadout(profile, loadout, gameData, BALANCE);
  const diff = DIFFICULTY[shownDifficulty];
  const lpMult = diff.scoreMult * (scenario?.lpMult ?? 1);
  const finishedRuns = profile.totals.finished;
  const rankedAvailable = leaderboardConfigured();
  const rankedBlock: string | null = readOnly
    ? 'Ranked runs need a writable profile: this one is read-only (saved by a newer version).'
    : difficulty === 'story'
      ? 'Story is not ranked. Pick Normal, Hard or Brutal first.'
      : null;
  const bonuses = resolveStartBonuses(effLoadout, gameData, BALANCE);

  const guard = useReplaceSaveGuard();
  const start = (withTutorial: boolean): void => guard.request(() => doStart(withTutorial));
  const doStart = (withTutorial: boolean): void => {
    if (ranked && !withTutorial) {
      // Ranked: random hidden seed, default start and loadout, bound to the player's leaderboard id (async).
      void startRankedRun(difficulty).then((err) => {
        setError(err);
        if (err === null) setChoiceOpen(false);
      });
      return;
    }
    const n = Number(seed);
    if (!Number.isSafeInteger(n)) {
      setError('Seed must be a whole number.');
      return;
    }
    if (loadoutError !== null) {
      setError(loadoutError);
      return;
    }
    // The guided first years run in the default garage start, on Story or Normal.
    const d: Difficulty = withTutorial ? tutDifficulty : difficulty;
    const sid = withTutorial ? BALANCE.meta.defaultScenarioId : scenarioId;
    const err = startRun(d, ({ runId, profileId }) => newGame({ seed: n, difficulty: d, scenarioId: sid, loadout, runId, profileId }));
    setError(err);
    if (err !== null) return;
    saveLoadout(loadout);
    const tut = useTutorialStore.getState();
    setChoiceOpen(false);
    // A plain new game ends any tutorial state from before; the tutorial run starts fresh in this game.
    tut.detach();
    if (withTutorial) tut.begin(1);
  };

  return (
    <form
      className="ng"
      onSubmit={(e) => {
        e.preventDefault();
        start(false);
      }}
    >
      <div className="ng-steps">
        <Step n={1} title="Difficulty" hint="Harder runs earn more legacy points (LP).">
          <div className="diff-grid" role="radiogroup" aria-label="Difficulty">
            {DIFFICULTY_LEVELS.map((d) => {
              const blocked = rankedOn && !BALANCE.replay.rankedDifficulties.includes(d);
              return (
                <Hint key={d} reason={blocked ? 'Story is not ranked. Pick Normal, Hard or Brutal, or turn Ranked off.' : undefined} disabled={blocked}>
                  <label className={`diff-card ${difficulty === d ? 'is-selected' : ''}${blocked ? ' ng-locked' : ''}`}>
                    <input type="radio" name="difficulty" aria-label={`${d} difficulty, LP x${DIFFICULTY[d].scoreMult.toFixed(1)}`} checked={difficulty === d} disabled={blocked} onChange={() => setDifficulty(d)} />
                    <span className="diff-name">{d}</span>
                    <span className="tag num">LP x{DIFFICULTY[d].scoreMult.toFixed(1)}</span>
                    <span className="hint diff-blurb">{DIFF_BLURB[d]}</span>
                  </label>
                </Hint>
              );
            })}
          </div>
          {rankedAvailable && (
            <div className="ng-ranked">
              <Hint reason={rankedBlock} disabled={rankedBlock !== null}>
                <label className="check-row">
                  <input type="checkbox" checked={ranked} disabled={rankedBlock !== null} onChange={(e) => setRanked(e.target.checked)} /> <strong>Ranked</strong>
                </label>
              </Hint>{' '}
              <span className="hint">
                Compete on the verified leaderboard.{' '}
                <Hint reason="Normal, Hard or Brutal only. Story is never ranked."><span className="tag">Normal+</span></Hint>{' '}
                <Hint reason={RANKED_LOCK + ': the scenario is locked to the garage in 1978.'}><span className="tag">Garage start</span></Hint>{' '}
                <Hint reason="The default founder trait, no passives and neutral meta: no bonus from the Founder tree. LP is still earned."><span className="tag">Default trait</span></Hint>{' '}
                <Hint reason="Ironman is forced on every difficulty: one autosave, no manual saves. Loading an older save breaks the run, and a broken run cannot be submitted."><span className="tag">Ironman</span></Hint>{' '}
                <Hint reason="The seed is random and hidden. Use the Daily seed on the Leaderboard screen to play a shared seed."><span className="tag">Random seed</span></Hint>
              </span>
            </div>
          )}
          {(difficulty === 'brutal' || rankedOn) && <IronmanWarning ranked={rankedOn} />}
        </Step>
        <Step n={2} title="Scenario" hint="Where in history the company starts. Later starts earn fewer LP.">
          <Hint reason={rankedOn ? RANKED_LOCK : undefined} disabled={rankedOn}>
            <fieldset className={`ng-lockset${rankedOn ? ' ng-locked' : ''}`} disabled={rankedOn}>
              <ScenarioPicker profile={profile} selectedId={rankedOn ? BALANCE.meta.defaultScenarioId : scenarioId} onSelect={setScenarioId} />
            </fieldset>
          </Hint>
          <StartBests difficulty={shownDifficulty} scenarioId={shownScenarioId} />
        </Step>
        <Step n={3} title="Founder loadout" hint="One trait and your owned passive slots. Buy more in the Founder tree.">
          <Hint reason={rankedOn ? RANKED_LOCK : undefined} disabled={rankedOn}>
            <fieldset className={`ng-lockset${rankedOn ? ' ng-locked' : ''}`} disabled={rankedOn}>
              <LoadoutPicker profile={profile} loadout={effLoadout} onChange={setLoadout} />
            </fieldset>
          </Hint>
        </Step>
      </div>
      <div className="ng-right">
      <WeeklyCard />
      <aside className="ng-side panel" aria-label="Run summary">
        <h3 className="panel-title">Your run</h3>
        <dl className="ng-sum">
          <div><dt>Difficulty</dt><dd className="num">{shownDifficulty}</dd></div>
          {rankedOn && <div><dt>Mode</dt><dd>Ranked (Ironman)</dd></div>}
          <div><dt>Scenario</dt><dd>{scenario ? `${scenario.name}` : shownScenarioId}</dd></div>
          <div><dt>Start</dt><dd className="num">{scenario ? `${String(scenarioYear(scenario))}, era ${String(scenario.era)}` : '-'}</dd></div>
          <div><dt>Trait</dt><dd>{NODE_INDEX.get(effLoadout.traitId)?.name ?? effLoadout.traitId}</dd></div>
          <div>
            <dt>Passives</dt>
            <dd>{effLoadout.passiveIds.length === 0 ? 'None' : effLoadout.passiveIds.map((id) => NODE_INDEX.get(id)?.name ?? id).join(', ')}</dd>
          </div>
          <div>
            <dt>Founder bonus</dt>
            <dd>
              <Tooltip content={<Breakdown rows={[['Beneficial effects, after the cap', pct(bonuses.impact.total)], ['Cap', pct(BALANCE.meta.totalCap, 0)]]} />}>
                <span className="num">{pct(bonuses.impact.total)}</span>
              </Tooltip>
              <span className="muted"> of {pct(BALANCE.meta.totalCap, 0)}</span>
            </dd>
          </div>
        </dl>
        <div className="ng-lp">
          <span className="stat-label">LP multiplier</span>
          <Tooltip
            content={
              <Breakdown
                rows={[['Difficulty score multiplier', `x${diff.scoreMult.toFixed(2)}`], ['Scenario multiplier', `x${(scenario?.lpMult ?? 1).toFixed(2)}`]]}
                total={['Legacy points per score point, relative', `x${lpMult.toFixed(2)}`]}
              />
            }
          >
            <strong className="num ng-lp-value">x{lpMult.toFixed(2)}</strong>
          </Tooltip>
        </div>
        {rankedOn ? (
          <p className="hint">Ranked: the seed is random.</p>
        ) : (
        <label className="field">
          <span>Seed</span>
          <span className="seed-row">
            <input value={seed} onChange={(e) => setSeed(e.target.value)} inputMode="numeric" aria-label="Seed" />
            <button type="button" onClick={() => setSeed(String(randomSeed()))}>Random seed</button>
          </span>
        </label>
        )}
        {readOnly && <p className="hint is-warn">Read-only profile: this run will not be credited.</p>}
        {error && <p role="alert" className="alert alert-bad">{error}</p>}
        {guard.dialog}
        <div className="action-row ng-actions">
          <button type="submit" className="primary" disabled={loadoutError !== null}>Start company</button>
          <Tooltip content="Guided first weeks in the garage, on Story or Normal. You can skip it any time." variant="control">
            <button type="button" aria-expanded={choiceOpen} onClick={() => setChoiceOpen(!choiceOpen)}>
              New game with tutorial
            </button>
          </Tooltip>
        </div>
        {choiceOpen && (
          <fieldset className="ng-tutorial-choice" ref={choiceRef}>
            <legend>Tutorial difficulty</legend>
            {TUTORIAL_DIFFICULTIES.map((t) => (
              <label key={t.id} className="check-row">
                <input type="radio" name="tutorial-difficulty" checked={tutDifficulty === t.id} onChange={() => setTutDifficulty(t.id)} />{' '}
                <strong>{t.id === 'story' ? 'Story' : 'Normal'}</strong>: {t.blurb}
              </label>
            ))}
            <p className="hint">The tutorial uses the default garage start. Your founder loadout and seed are kept.</p>
            <button type="button" className="primary" onClick={() => start(true)} disabled={loadoutError !== null}>
              Start with tutorial
            </button>
          </fieldset>
        )}
        {finishedRuns === 0 && !choiceOpen && <p className="hint">New here? Try New game with tutorial.</p>}
      </aside>
      {extra}
      </div>
    </form>
  );
}
