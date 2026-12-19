import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { buildErrorReport } from './errorReport';
import { useGameStore } from './store';
import { FeedbackLink } from './components/FeedbackLink';

interface State {
  error: Error | null;
  componentStack: string | null;
  screen: string;
  inGame: boolean;
  copied: 'idle' | 'ok' | 'fail';
}

const INITIAL: State = { error: null, componentStack: null, screen: 'unknown', inGame: false, copied: 'idle' };

/** Catches render errors anywhere below it and shows a recovery screen. Saves are never written or removed here. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = INITIAL;

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    const s = useGameStore.getState();
    this.setState({ componentStack: info.componentStack ?? null, screen: s.screen, inGame: s.game !== null });
    console.error(error, info.componentStack);
  }

  private copy = (): void => {
    const { error, componentStack, screen, inGame } = this.state;
    if (!error) return;
    const text = buildErrorReport(error, componentStack, screen, inGame);
    const clip = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
    if (!clip) {
      this.setState({ copied: 'fail' });
      return;
    }
    clip.writeText(text).then(
      () => this.setState({ copied: 'ok' }),
      () => this.setState({ copied: 'fail' }),
    );
  };

  /**
   * Leaves the broken run WITHOUT writing an autosave: the in-memory state may be what broke, and the last good
   * autosave (written every quarter) must not be overwritten by it. Saves stay exactly as they were.
   */
  private toMenu = (): void => {
    useGameStore.setState({ game: null, speed: 0 });
    this.setState(INITIAL);
  };

  override render(): ReactNode {
    const { error, copied } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="app error-screen" role="alert">
        <main className="main">
          <div className="panel error-panel">
            <h1>Something went wrong</h1>
            <p>
              Sorry, the game hit an unexpected error. Your saves are safe: the game does not write a save while recovering, and your last
              autosave is untouched.
            </p>
            <p className="hint is-bad">{error.message}</p>
            <div className="action-row">
              <button type="button" className="primary" onClick={this.copy}>Copy error report</button>
              <button type="button" onClick={() => window.location.reload()}>Reload</button>
              <button type="button" onClick={this.toMenu}>Back to menu</button>
              <FeedbackLink withSummary={false} />
            </div>
            <p className="hint" role="status">
              {copied === 'ok' && 'Copied. It contains no save data.'}
              {copied === 'fail' && 'Could not copy. Select the message above and copy it by hand.'}
            </p>
          </div>
        </main>
      </div>
    );
  }
}
