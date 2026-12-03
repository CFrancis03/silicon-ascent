import { useRef, useState } from 'react';
import { DIFFICULTY_LEVELS } from '../../sim';
import type { Difficulty } from '../../sim';
import { listSlots, loadFromSlot, parseSave } from '../persistence';
import type { SlotId } from '../persistence';
import { useGameStore } from '../store';
import { useTutorialStore } from '../tutorial/tutorialStore';
import { formatDate } from '../format';
import { ModeToggle } from '../components/ModeToggle';
import { ThemePicker } from '../components/ThemePicker';

const DIFF_BLURB: Record<Difficulty, string> = {
  story: 'Forgiving: extra cash, gentle rivals.',
  normal: 'The intended experience.',
  hard: 'Thin margins, aggressive rivals.',
  brutal: 'Expect a smoking crater.',
};

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

export function SeedAndDifficulty() {
  const newGame = useGameStore((s) => s.newGame);
  const [seed, setSeed] = useState(() => String(randomSeed()));
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [error, setError] = useState<string | null>(null);
  const start = (withTutorial: boolean): void => {
    const n = Number(seed);
    if (!Number.isSafeInteger(n)) {
      setError('Seed must be a whole number.');
      return;
    }
    // The guided first years run on Story difficulty.
    const err = newGame({ seed: n, difficulty: withTutorial ? 'story' : difficulty });
    setError(err);
    if (err !== null) return;
    const tut = useTutorialStore.getState();
    if (withTutorial) tut.begin();
    else if (tut.status === 'active') tut.skip();
  };
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        start(false);
      }}
    >
      <h2>New game</h2>
      <label className="field">
        Seed
        <input value={seed} onChange={(e) => setSeed(e.target.value)} inputMode="numeric" />
      </label>
      <button type="button" onClick={() => setSeed(String(randomSeed()))}>Random seed</button>
      <fieldset className="field">
        <legend>Difficulty</legend>
        {DIFFICULTY_LEVELS.map((d) => (
          <label key={d} className="radio">
            <input type="radio" name="difficulty" checked={difficulty === d} onChange={() => setDifficulty(d)} />
            <span>{d}</span> <span className="muted">{DIFF_BLURB[d]}</span>
          </label>
        ))}
      </fieldset>
      {error && <p role="alert" className="alert alert-bad">{error}</p>}
      <div className="action-row">
        <button type="submit" className="primary">Start company</button>
        <button type="button" onClick={() => start(true)} title="Guided first weeks on Story difficulty; you can skip it any time">
          New game with tutorial
        </button>
      </div>
    </form>
  );
}

export function LoadPanel() {
  const loadGame = useGameStore((s) => s.loadGame);
  const pushToast = useGameStore((s) => s.pushToast);
  const fileRef = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(0);
  void version;
  const slots = listSlots().filter((s) => s.meta);
  const load = (slot: SlotId) => {
    const r = loadFromSlot(slot);
    if (r.state) loadGame(r.state);
    else pushToast('error', r.error);
    setVersion((v) => v + 1);
  };
  return (
    <section className="panel">
      <h2>Continue</h2>
      {slots.length === 0 && <p className="muted">No saves yet.</p>}
      <ul className="slot-list">
        {slots.map(({ slot, meta }) =>
          meta ? (
            <li key={String(slot)}>
              <button type="button" onClick={() => load(slot)}>
                Load {slot === 'auto' ? 'autosave' : `slot ${String(slot)}`}
              </button>{' '}
              {meta.companyName}, {formatDate(meta.tick)}, {meta.difficulty}
            </li>
          ) : null,
        )}
      </ul>
      <button type="button" onClick={() => fileRef.current?.click()}>Import JSON...</button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Import save file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          void file.text().then((text) => {
            const r = parseSave(text);
            if (r.state) loadGame(r.state);
            else pushToast('error', r.error);
          });
        }}
      />
    </section>
  );
}

export function StartScreen() {
  return (
    <div className="start-screen">
      <h1>Silicon Ascent</h1>
      <p className="muted">From a garage in 1978 to a global giant, or a smoking crater.</p>
      <div className="start-theme">
        <ThemePicker />
        <ModeToggle />
      </div>
      <div className="start-cols">
        <SeedAndDifficulty />
        <LoadPanel />
      </div>
    </div>
  );
}
