import { useEffect, useState } from 'react';
import { SCREENS, useGameStore } from '../store';
import { TUTORIAL_STEPS } from './steps';
import { tutorialMatches, useTutorialStore } from './tutorialStore';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const PAD = 5;

function findAnchor(names: string[]): HTMLElement | null {
  for (const n of names) {
    const el = document.querySelector<HTMLElement>(`[data-tour="${n}"]`);
    if (el) return el;
  }
  return null;
}

/** Tracks the on-screen box of the anchor element (resize, scroll, and layout changes after each tick). */
function useAnchorBox(names: string[], key: string): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    let scrolled = false;
    const measure = (): void => {
      const el = findAnchor(names);
      if (!el) {
        setBox((b) => (b === null ? b : null));
        return;
      }
      if (!scrolled) {
        scrolled = true;
        if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      const r = el.getBoundingClientRect();
      setBox((b) =>
        b && b.left === r.left && b.top === r.top && b.width === r.width && b.height === r.height
          ? b
          : { left: r.left, top: r.top, width: r.width, height: r.height },
      );
    };
    measure();
    const id = setInterval(measure, 300);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return box;
}

/** Optional guided tour: a highlight on the relevant UI element plus a card with the step text. */
export function TutorialOverlay() {
  const storedStatus = useTutorialStore((s) => s.status);
  const runKey = useTutorialStore((s) => s.runKey);
  const mine = useGameStore((s) => tutorialMatches(runKey, s.game));
  // Progress belongs to one game: another save shows no tutorial.
  const status = mine ? storedStatus : 'off';
  const stepIndex = useTutorialStore((s) => s.step);
  const advance = useTutorialStore((s) => s.advance);
  const skip = useTutorialStore((s) => s.skip);
  const screen = useGameStore((s) => s.screen);
  const blocked = useGameStore((s) => s.game === null || s.game.status !== 'running' || s.game.events.pending !== null);
  const step = TUTORIAL_STEPS[stepIndex];
  const wrongScreen = step !== undefined && screen !== step.screen;
  const names = step ? (wrongScreen ? [`nav-${step.screen}`] : step.anchors) : [];
  const box = useAnchorBox(names, `${String(stepIndex)}-${screen}-${status}`);
  if (status !== 'active' || !step || blocked) return null;

  const target = SCREENS.find((s) => s.id === step.screen);
  const auto = step.onAction !== undefined || step.check !== undefined;
  const last = stepIndex === TUTORIAL_STEPS.length - 1;
  const below = box ? box.top + box.height / 2 < window.innerHeight / 2 : true;
  const cardLeft = box ? Math.max(8, Math.min(box.left, window.innerWidth - 348)) : undefined;
  const cardStyle: React.CSSProperties = box
    ? below
      ? { left: cardLeft, top: Math.min(box.top + box.height + PAD + 10, window.innerHeight - 120) }
      : { left: cardLeft, bottom: Math.max(8, window.innerHeight - box.top + PAD + 10) }
    : { left: '50%', top: '30%', transform: 'translateX(-50%)' };

  return (
    <>
      {box && (
        <div
          className="tutorial-highlight"
          aria-hidden="true"
          style={{ left: box.left - PAD, top: box.top - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }}
        />
      )}
      <section className="tutorial-card panel" role="dialog" aria-label="Tutorial" aria-live="polite" style={cardStyle}>
        <p className="tutorial-progress muted">
          Step {stepIndex + 1} of {TUTORIAL_STEPS.length}
        </p>
        <h3>{step.title}</h3>
        {wrongScreen && target && (
          <p className="hint is-warn">
            Open the {target.label} screen ({target.key.toUpperCase()}).
          </p>
        )}
        <p>{step.body}</p>
        {auto && !wrongScreen && <p className="hint">This step completes when you do it.</p>}
        <div className="action-row">
          {auto ? (
            <button type="button" onClick={advance}>Skip step</button>
          ) : (
            <button type="button" className="primary" onClick={advance}>{last ? 'Finish' : 'Next'}</button>
          )}
          <button type="button" className="link" onClick={skip}>Skip tutorial</button>
        </div>
      </section>
    </>
  );
}
