import './styles.css';
import { EventModal } from './components/EventModal';
import { OfferBanner } from './components/OfferBanner';
import { Toasts } from './components/Toasts';
import { TopBar } from './components/TopBar';
import { eraClass } from './era';
import { useGameLoop, useHotkeys } from './hooks';
import { Dashboard } from './screens/Dashboard';
import { Events } from './screens/Events';
import { ScoreScreen } from './screens/ScoreScreen';
import { Finance } from './screens/Finance';
import { Market } from './screens/Market';
import { People } from './screens/People';
import { Placeholder } from './screens/Placeholder';
import { Rivals } from './screens/Rivals';
import { StartScreen } from './screens/StartScreen';
import { Products } from './screens/products/Products';
import { TechTree } from './screens/techTree/TechTree';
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
  return (
    <nav className="left-nav" aria-label="Screens">
      {SCREENS.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-current={screen === s.id ? 'page' : undefined}
          onClick={() => setScreen(s.id)}
          title={`${s.label} (${s.key.toUpperCase()})`}
        >
          {s.label} <kbd>{s.key.toUpperCase()}</kbd>
        </button>
      ))}
    </nav>
  );
}

export function App() {
  useGameLoop();
  useHotkeys();
  const inGame = useGameStore((s) => s.game !== null);
  const era = useGameStore((s) => s.game?.world.era ?? 1);
  const screen = useGameStore((s) => s.screen);
  const over = useGameStore((s) => s.game !== null && s.game.status !== 'running');
  return (
    <div className={`app ${eraClass(era)}`}>
      <a className="skip-link" href="#main">Skip to content</a>
      {inGame ? (
        <>
          <TopBar />
          <div className="app-body">
            <Nav />
            <main id="main" className="main">
              {over ? <ScoreScreen /> : <ScreenView screen={screen} />}
              {!over && <EventModal />}
              {!over && <OfferBanner />}
            </main>
          </div>
        </>
      ) : (
        <main id="main" className="main">
          <StartScreen />
        </main>
      )}
      <Toasts />
    </div>
  );
}
