// The tutorial layer: the step card with its highlight, the chapter offer, and the tip card (docs/specs/tutorial.md).
// All three hide while an event is pending, the run is over, Help or any modal is open, or (for the step card and
// the offer) the stored progress belongs to another run.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SCREENS, useGameStore } from '../store';
import { TipCard } from './TipCard';
import { offerFor, useCovered } from './coach';
import { placeCard } from './placeCard';
import { useCoachCorner } from './useCoachCorner';
import { useTipsStore } from './tipsStore';
import { chapterOf, stepOf } from './steps';
import type { ChapterId } from './steps';
import { tutorialMatches, useTutorialStore } from './tutorialStore';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const PAD = 5;
const MISSING_MS = 2000;
const POLL_MS = 300;

function findAnchor(names: string[]): HTMLElement | null {
  for (const n of names) {
    const el = document.querySelector<HTMLElement>(`[data-tour="${n}"]`);
    if (el) return el;
  }
  return null;
}

/** Tracks the on-screen box of the anchor (resize, scroll, layout changes after each tick) and whether it has been missing for 2 s. */
function useAnchor(names: string[], key: string): { box: Box | null; missing: boolean } {
  const [state, setState] = useState<{ key: string; box: Box | null; missing: boolean }>({ key, box: null, missing: false });
  useEffect(() => {
    let scrolled = false;
    let lostAt: number | null = null;
    const measure = (): void => {
      const el = findAnchor(names);
      if (!el) {
        lostAt ??= Date.now();
        const missing = Date.now() - lostAt >= MISSING_MS;
        setState((s) => (s.key === key && s.box === null && s.missing === missing ? s : { key, box: null, missing }));
        return;
      }
      lostAt = null;
      if (!scrolled) {
        scrolled = true;
        if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      const r = el.getBoundingClientRect();
      setState((s) =>
        s.key === key && !s.missing && s.box && s.box.left === r.left && s.box.top === r.top && s.box.width === r.width && s.box.height === r.height
          ? s
          : { key, box: { left: r.left, top: r.top, width: r.width, height: r.height }, missing: false },
      );
    };
    measure();
    const id = setInterval(measure, POLL_MS);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // A result measured for another step or screen is stale: show nothing until this one is measured.
  return state.key === key ? state : { box: null, missing: false };
}

/** True while the viewport is narrower than 1024 px (the card docks at the bottom). */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => window.innerWidth < 1024);
  useEffect(() => {
    const on = (): void => setNarrow(window.innerWidth < 1024);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return narrow;
}

function ChapterOffer({ chapter }: { chapter: ChapterId }) {
  const accept = useTutorialStore((s) => s.acceptOffer);
  const dismiss = useTutorialStore((s) => s.dismissOffer);
  const pushToast = useGameStore((s) => s.pushToast);
  const ch = chapterOf(chapter);
  return (
    <section className="coach-card panel" role="region" aria-label={`Chapter ${String(chapter)} offer`}>
      <p className="tutorial-progress muted">Tutorial</p>
      <p>
        Ready for Chapter {chapter}: {ch.name}? About {ch.minutes} minutes.
      </p>
      <div className="action-row">
        <button type="button" className="primary" onClick={() => accept(chapter)}>Start</button>
        <button
          type="button"
          onClick={() => {
            dismiss(chapter);
            pushToast('info', 'You can start it any time from Help, Tutorial.');
          }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}

function StepCard() {
  const t = useTutorialStore();
  const game = useGameStore((s) => s.game);
  const screen = useGameStore((s) => s.screen);
  const covered = useCovered();
  const narrow = useNarrow();
  const mine = tutorialMatches(t.runKey, game);
  const step = t.mode === 'active' && mine ? stepOf(t.chapter, t.step) : undefined;
  const wrongScreen = step !== undefined && screen !== step.screen;
  const names = step ? (wrongScreen ? [`nav-${step.screen}`] : step.anchors) : [];
  const avoidNames = step && !wrongScreen ? (step.avoid ?? []) : [];
  const cardRef = useRef<HTMLElement>(null);
  const [cardH, setCardH] = useState(230);
  const { box, missing } = useAnchor(names, `${t.chapter ?? 0}-${String(t.step)}-${screen}-${String(step !== undefined && !covered)}`);
  const stepKey = `${t.chapter ?? 0}-${String(t.step)}-${screen}-${String(step !== undefined && !covered)}`;
  const { box: avoidBox } = useAnchor(avoidNames, `avoid-${stepKey}`);
  // The header (company name, date, cash) is never worth covering, unless the step is about the header itself.
  const aboutHeader = step !== undefined && !wrongScreen && step.anchors.some((a) => a === 'topbar' || a === 'speed');
  const { box: headerBox } = useAnchor(step && !aboutHeader ? ['topbar'] : [], `header-${stepKey}`);
  useLayoutEffect(() => {
    const h = cardRef.current?.getBoundingClientRect().height;
    if (h && Math.abs(h - cardH) > 1) setCardH(h);
  }, [cardH, step, box, missing, wrongScreen, covered]);
  if (!step || !game || covered || t.chapter === null) return null;

  const ch = chapterOf(t.chapter);
  const target = SCREENS.find((s) => s.id === step.screen);
  const unmet = step.requires && !step.requires.test(game) ? step.requires.missing : null;
  const auto = (step.onAction !== undefined || step.check !== undefined || step.signal !== undefined) && unmet === null;
  const last = t.step === ch.steps.length - 1;
  const width = narrow ? undefined : window.innerWidth < 1280 ? 340 : 350;
  const spot = box && !narrow ? placeCard(box, { width: width ?? 350, height: cardH }, { width: window.innerWidth, height: window.innerHeight }, PAD + 10, [avoidBox, headerBox].filter((b): b is Box => b !== null), wrongScreen) : null;
  const cardStyle: React.CSSProperties = narrow ? {} : spot ? { left: spot.left, top: spot.top, width } : { left: '50%', top: '30%', transform: 'translateX(-50%)', width };

  return (
    <>
      {box && (
        <div
          className="tutorial-highlight"
          aria-hidden="true"
          style={{ left: box.left - PAD, top: box.top - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }}
        />
      )}
      <section
        ref={cardRef}
        className={`tutorial-card panel${narrow ? ' is-docked' : ''}`}
        role="region"
        aria-label="Tutorial"
        data-tutorial-card=""
        tabIndex={-1}
        style={cardStyle}
      >
        <p className="tutorial-progress muted">
          Chapter {t.chapter} · Step {t.step + 1} of {ch.steps.length}
        </p>
        <div aria-live="polite" aria-atomic="true">
          <h3>{step.title}</h3>
          <p>{step.body}</p>
        </div>
        {wrongScreen && target && (
          <p className="hint is-warn">
            Open the {target.label} screen ({target.key.toUpperCase()}).
          </p>
        )}
        {unmet !== null && !wrongScreen && <p className="hint is-warn">{unmet}</p>}
        {missing && !wrongScreen && <p className="hint is-warn">This part isn&apos;t on screen right now.</p>}
        {auto && !wrongScreen && <p className="hint">This step completes when you do it.</p>}
        <div className="action-row">
          {auto ? (
            <button type="button" onClick={t.advance}>Skip step</button>
          ) : (
            <button type="button" className="primary" onClick={t.advance}>{last ? 'Finish' : 'Next'}</button>
          )}
          <button type="button" onClick={t.skipChapter}>Skip chapter</button>
          <button type="button" className="link" onClick={t.end}>End tutorial</button>
        </div>
      </section>
    </>
  );
}

/** Step card, chapter offer and tips. Mounted once while a game is open. */
export function TutorialOverlay() {
  const t = useTutorialStore();
  const offer = useGameStore((s) => offerFor(s.game, t));
  const matches = useGameStore((s) => tutorialMatches(t.runKey, s.game));
  const covered = useCovered();
  const running = t.mode === 'active' && t.chapter !== null && matches;
  const stackRef = useRef<HTMLDivElement>(null);
  const hasTip = useTipsStore((s) => s.queue.length > 0);
  useCoachCorner(stackRef, !covered && (offer !== null || (!running && hasTip)));
  return (
    <>
      <StepCard />
      {!covered && (
        <div className="coach-stack" ref={stackRef}>
          {offer !== null && <ChapterOffer chapter={offer} />}
          {!running && <TipCard />}
        </div>
      )}
    </>
  );
}
