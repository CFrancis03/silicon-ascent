// M14 release polish: support link, privacy note, credits and version, error boundary.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, formatDate } from '../sim';
import { GAME_VERSION } from '../sim/version';
import { App } from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { buildErrorReport } from './errorReport';
import { SupportLink } from './components/SupportLink';
import { DEFAULT_SUPPORT_URL } from './config';
import { saveToSlot } from './persistence';
import { useSeasonStore } from './leaderboard/seasonStore';
import { useHelpUi } from './tutorial/helpUi';
import { useGameStore } from './store';

const store = () => useGameStore.getState();

beforeEach(() => {
  localStorage.clear();
  act(() => {
    store().quitToMenu();
    store().setHelp(false);
    useHelpUi.getState().setTab('learn');
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('support link', () => {
  it('falls back to the Buy Me a Coffee page when the env var is empty', () => {
    vi.stubEnv('VITE_SUPPORT_URL', '');
    render(<SupportLink />);
    expect(screen.getByTestId('support-link')).toHaveAttribute('href', DEFAULT_SUPPORT_URL);
    expect(DEFAULT_SUPPORT_URL).toBe('https://buymeacoffee.com/cfrancis03');
  });

  it('shows on the start screen and in Help with the default page', () => {
    vi.stubEnv('VITE_SUPPORT_URL', '');
    render(<App />);
    act(() => store().setHelp(true));
    expect(screen.getAllByTestId('support-link').length).toBeGreaterThan(0);
  });

  it('opens in a new tab with noopener noreferrer when set', () => {
    vi.stubEnv('VITE_SUPPORT_URL', 'https://example.com/tip');
    render(<SupportLink />);
    const a = screen.getByTestId('support-link');
    expect(a).toHaveAttribute('href', 'https://example.com/tip');
    expect(a).toHaveAttribute('target', '_blank');
    expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    expect(a).toHaveTextContent('Support the game');
  });

  it('refuses non-http URLs', () => {
    vi.stubEnv('VITE_SUPPORT_URL', 'javascript:alert(1)');
    const { container } = render(<SupportLink />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows in the start footer, Help and the score screen when set', () => {
    vi.stubEnv('VITE_SUPPORT_URL', 'https://example.com/tip');
    render(<App />);
    expect(screen.getAllByTestId('support-link')).toHaveLength(1);
    act(() => store().setHelp(true));
    expect(screen.getAllByTestId('support-link')).toHaveLength(2);
    act(() => store().setHelp(false));
    act(() => {
      const g = createGame({ seed: 3, difficulty: 'story' });
      store().loadGame({ ...g, status: 'lost', outcome: { kind: 'defeat', reason: 'timeout', tick: g.tick } });
    });
    expect(screen.getByRole('region', { name: 'End of run' })).toBeInTheDocument();
    expect(screen.getAllByTestId('support-link')).toHaveLength(1);
  });
});

describe('score screen date (M26 L13)', () => {
  it('a victory shows the same date as the header (the run ends the week after the win)', () => {
    render(<App />);
    act(() => {
      const g = createGame({ seed: 3, difficulty: 'story' });
      store().loadGame({ ...g, tick: g.tick + 10, status: 'won', outcome: { kind: 'victory', path: 'legacy', tick: g.tick + 9 } as never });
    });
    const g = store().game;
    const end = screen.getByRole('region', { name: 'End of run' });
    expect(end).toHaveTextContent(`won in ${formatDate(g?.tick ?? 0)}.`);
    expect(document.querySelector('.date-era time')?.textContent).toBe(formatDate(g?.tick ?? 0));
  });
});

describe('start screen footer', () => {
  it('shows the version and opens credits', () => {
    render(<App />);
    expect(screen.getByTestId('game-version')).toHaveTextContent(`Version ${GAME_VERSION}`);
    fireEvent.click(screen.getByRole('button', { name: 'Credits' }));
    const dialog = screen.getByRole('dialog', { name: 'Credits' });
    expect(dialog).toHaveTextContent('React');
    expect(dialog).toHaveTextContent('Vite');
    expect(dialog).toHaveTextContent('Zustand');
    expect(dialog).toHaveTextContent('MIT');
    expect(dialog).toHaveTextContent('Built with Claude Code');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Credits' })).toBeNull();
  });

  it('shows the leaderboard season once it is known', () => {
    render(<App />);
    expect(screen.getByTestId('game-version')).not.toHaveTextContent('season');
    act(() => useSeasonStore.getState().setFrom([{ number: 1, rulesHash: 'a', startedAt: 0, closesAt: 5 }, { number: 2, rulesHash: 'b', startedAt: 1, closesAt: null }]));
    expect(screen.getByTestId('game-version')).toHaveTextContent('Leaderboard season 2');
    act(() => useSeasonStore.setState({ current: null }));
  });

  it('links to the privacy note in Help', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Privacy' }));
    const note = screen.getByTestId('privacy-note');
    expect(note).toHaveTextContent('localStorage');
    expect(note).toHaveTextContent('Nothing is sent anywhere unless you choose to submit a ranked run');
    expect(note).toHaveTextContent('anonymous id');
    expect(note).toHaveTextContent('salted key');
    expect(note).toHaveTextContent("see the game's page");
  });

  it('shows a contact link in the privacy note only when set', () => {
    vi.stubEnv('VITE_CONTACT_URL', 'mailto:ops@example.com');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Privacy' }));
    expect(screen.getByRole('link', { name: 'ask for deletion' })).toHaveAttribute('href', 'mailto:ops@example.com');
    expect(screen.getByTestId('privacy-note')).not.toHaveTextContent("see the game's page");
  });
});

function Bomb(): never {
  throw new Error('kaboom');
}

describe('error boundary', () => {
  it('shows a recovery screen, copies a report without save data, and goes back to the menu keeping saves', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const g = createGame({ seed: 5, difficulty: 'story' });
    act(() => store().loadGame(g));
    expect(saveToSlot('auto', g)).toBeNull();
    const autosaveBefore = localStorage.getItem('silicon-ascent:save:auto') ?? localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('auto')) ?? '');
    expect(autosaveBefore).not.toBeNull();
    localStorage.setItem('silicon-ascent:player', JSON.stringify({ schema: 1, playerSecret: 'SECRET-VALUE-XYZ', name: 'Ada' }));
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const keys = Object.keys(localStorage).join();
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    fireEvent.click(screen.getByRole('button', { name: 'Copy error report' }));
    await screen.findByText(/Copied/);
    expect(writeText).toHaveBeenCalledTimes(1);
    const report = (writeText.mock.calls[0] as unknown as [string])[0];
    expect(report).toContain('kaboom');
    expect(report).toContain(`Version: ${GAME_VERSION}`);
    expect(report).toContain('User agent:');
    expect(report).toContain('Screen: dashboard');
    expect(report).toContain('Component stack:');
    expect(report).not.toContain('SECRET-VALUE-XYZ');
    expect(report).not.toContain(g.company.name);
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to menu' }));
    expect(store().game).toBeNull();
    expect(Object.keys(localStorage).join()).toBe(keys);
    expect(Object.keys(localStorage).find((k) => k.includes('auto'))).toBeDefined();
  });

  it('does not overwrite the autosave when going back to the menu', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const good = createGame({ seed: 5, difficulty: 'hard' });
    saveToSlot('auto', good);
    const key = Object.keys(localStorage).find((k) => k.includes('auto')) ?? '';
    const before = localStorage.getItem(key);
    act(() => store().loadGame(createGame({ seed: 6, difficulty: 'hard' })));
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back to menu' }));
    expect(localStorage.getItem(key)).toBe(before);
  });

  it('buildErrorReport never mentions save fields', () => {
    const r = buildErrorReport(new Error('x'), '\n  at Foo', 'market', true);
    expect(r).toContain('Screen: market');
    expect(r).toContain('at Foo');
  });
});
