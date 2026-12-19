import { useView } from './viewState';
import './styles.css';
import './responsive.css';
import './progression.css';
import './feel/motion.css';
import './art/art.css';
import { Help } from './components/Help';
import { EventModal } from './components/EventModal';
import { MoonshotFailDialog } from './components/MoonshotFailDialog';
import { OfferBanner } from './components/OfferBanner';
import { Toasts } from './components/Toasts';
import { TutorialOverlay } from './tutorial/TutorialOverlay';
import { TopBar } from './components/TopBar';
import { achievementById } from './profile/metaFormat';
import { useProfileStore } from './profile/profileStore';
import { themeClass, useThemeStore } from './theme';
import { useEffect, useRef, useState } from 'react';
import { useGameLoop, useHotkeys } from './hooks';
import { EraCard } from './feel/EraCard';
import { useFeelUi } from './feel/feelStore';
import { LaunchCard } from './feel/LaunchCard';
import { useFeelCues } from './feel/useFeelCues';
import { GoalBar } from './hooks/GoalBar';
import { useGoalPaceSampler } from './hooks/goalPace';
import { YearCard } from './hooks/YearCard';
import { useReducedMotion } from './feel/useReducedMotion';
import { Dashboard } from './screens/Dashboard';
import { Events } from './screens/Events';
import { ScoreScreen } from './screens/ScoreScreen';
import { Finance } from './screens/Finance';
import { Market } from './screens/market/Market';
import { People } from './screens/People';
import { Placeholder } from './screens/Placeholder';
import { Rivals } from './screens/Rivals';
import { StartScreen } from './screens/StartScreen';
import { Products } from './screens/products/Products';
import { TechTree } from './screens/techTree/TechTree';
import { NavIcon } from './components/NavIcon';
import { Tooltip } from './components/Tooltip';
import { SCREENS, useGameStore } from './store';
import type { ScreenId } from './store';

function ScreenView({ screen }: { screen: ScreenId }) {
  switch (screen) {
    case 'dashboard':
      return <Dashboard />;
    case 'people':
      return <People />;
    case 'products':
      return <Products />;
    case 'market':
      return <Market />;
    case 'finance':
      return <Finance />;
    case 'rivals':
      return <Rivals />;
    case 'tech':
      return <TechTree />;
    case 'events':
      return <Events />;
    default:
      return <Placeholder title={SCREENS.find((s) => s.id === screen)?.label ?? screen} />;
  }
}

function Nav() {
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);
  const over = useGameStore((s) => s.game !== null && s.game.status !== 'running');
  const endReview = useGameStore((s) => s.endReview);
  return (
    <nav className="left-nav" aria-label="Screens">
      {SCREENS.map((s) => (
        <Tooltip key={s.id} variant="control" className="nav-tip" content={`${s.label} (${s.key.toUpperCase()})`}>
          <button
            type="button"
            data-tour={`nav-${s.id}`}
            aria-current={screen === s.id && (!over || endReview) ? 'page' : undefined}
            onClick={() => setScreen(s.id)}
            aria-label={s.label}
            aria-keyshortcuts={s.key.toUpperCase()}
          >
            <NavIcon id={s.id} />
            <span className="nav-label">{s.label}</span> <kbd>{s.key.toUpperCase()}</kbd>
          </button>
        </Tooltip>
      ))}
    </nav>
  );
}

export function App() {
  useGameLoop();
  useHotkeys();
  useFeelCues();
  useGoalPaceSampler();
  const reduced = useReducedMotion();
  const eraCard = useFeelUi((s) => s.eraCard !== null || s.yearCard !== null);
  const inGame = useGameStore((s) => s.game !== null);
  const era = useGameStore((s) => s.game?.world.era ?? 1);
  const screen = useGameStore((s) => s.screen);
  const override = useThemeStore((s) => s.override);
  const mode = useThemeStore((s) => s.mode);
  const pushToast = useGameStore((s) => s.pushToast);
  const tick = useGameStore((s) => s.game?.tick ?? 0);
  // Achievements earned by playing (one tick at a time), not by loading a save.
  const earned = useGameStore((s) => s.game?.meta.earned.length ?? 0);
  const lastEarned = useRef({ earned, tick });
  useEffect(() => {
    const prev = lastEarned.current;
    const g = useGameStore.getState().game;
    if (inGame && g && earned > prev.earned && tick - prev.tick <= 1) {
      const profile = useProfileStore.getState().profile;
      for (const e of g.meta.earned.slice(prev.earned)) {
        const a = achievementById(e.id);
        if (!a) continue;
        const reward = profile.achievements[a.id] === undefined && a.lpReward > 0 ? ` (+${String(a.lpReward)} LP at run end)` : '';
        pushToast('achievement', `Achievement: ${a.name}${reward}`);
      }
    }
    lastEarned.current = { earned, tick };
  }, [earned, tick, inGame, pushToast]);
  useEffect(() => {
    document.documentElement.style.colorScheme = mode;
    document.documentElement.dataset['mode'] = mode;
  }, [mode]);
  const over = useGameStore((s) => s.game !== null && s.game.status !== 'running');
  const [noteDismissed, setNoteDismissed] = useState(false);
  const view = useView();
  const endReview = useGameStore((s) => s.endReview);
  const backToPostMortem = useGameStore((s) => s.backToPostMortem);
  const reviewing = over && endReview;
  const fill = inGame && !over && (screen === 'tech' || screen === 'market');
  // The end screen (and the way back to it) always opens at the top: #main keeps the last screen's scroll offset.
  useEffect(() => {
    if (over) {
      const m = document.getElementById('main');
      if (m) m.scrollTop = 0;
    }
  }, [over, endReview]);
  return (
    <div className={`app ${themeClass(era, override, mode)}`} data-motion={reduced ? 'reduced' : 'full'} data-view={view}>
      <a className="skip-link" href="#main">Skip to content</a>
      <p className={`small-screen-note${noteDismissed ? ' is-dismissed' : ''}`}>
        <span>Silicon Ascent is best on a screen at least 1280×720. Everything still works here.</span>
        <button type="button" className="link" onClick={() => setNoteDismissed(true)}>Dismiss</button>
      </p>
      {inGame ? (
        <>
          <TopBar />
          {!over && <GoalBar />}
          <div className="app-body">
            <Nav />
            <main id="main" className={`main${fill ? ' is-fill' : ''}`}>
              {over && !endReview && <ScoreScreen />}
              {reviewing && (
                <>
                  <div className="end-review-bar panel" role="status" data-testid="end-review-bar">
                    <span>The run is over. You are looking at the final state; nothing here can be changed.</span>{' '}
                    <button type="button" className="primary" onClick={backToPostMortem}>Back to the post-mortem</button>
                  </div>
                  <fieldset disabled className="end-review" data-readonly="">
                    <ScreenView screen={screen} />
                  </fieldset>
                </>
              )}
              {!over && <ScreenView screen={screen} />}
              {!over && !eraCard && <EventModal />}
              {!over && <OfferBanner />}
              {!over && <MoonshotFailDialog />}
            </main>
          </div>
        </>
      ) : (
        <main id="main" className="main">
          <StartScreen />
        </main>
      )}
      {inGame && <TutorialOverlay />}
      <Help />
      <LaunchCard />
      <EraCard />
      <YearCard />
      <Toasts />
    </div>
  );
}
