import './styles.css';
import { OfferBanner } from './components/OfferBanner';
import { Toasts } from './components/Toasts';
import { TopBar } from './components/TopBar';
import { eraClass } from './era';
import { useGameLoop, useHotkeys } from './hooks';
import { Dashboard } from './screens/Dashboard';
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

function GameOver() {
  const outcome = useGameStore((s) => s.game?.outcome);
  if (!outcome) return null;
  const text =
    outcome.kind === 'victory' ? `Victory (${outcome.path})!` : `Game over: ${outcome.reason}.`;
  return <div role="alert" className="alert alert-bad game-over">{text}</div>;
}

export function App() {
  useGameLoop();
  useHotkeys();
  const inGame = useGameStore((s) => s.game !== null);
  const era = useGameStore((s) => s.game?.world.era ?? 1);
  const screen = useGameStore((s) => s.screen);
  return (
    <div className={`app ${eraClass(era)}`}>
      <a className="skip-link" href="#main">Skip to content</a>
      {inGame ? (
        <>
          <TopBar />
          <div className="app-body">
            <Nav />
            <main id="main" className="main">
              <GameOver />
              <ScreenView screen={screen} />
              <OfferBanner />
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
