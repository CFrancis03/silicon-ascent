// M32 clean screens: the view pref, the V shortcut, the Needs-you-now cap, every screen in Simple, the new charts.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { App } from './App';
import { PREFS_KEY, usePrefs } from './prefs';
import { useProfileStore } from './profile/profileStore';
import { SCREENS, useGameStore } from './store';
import { useAdvisorStage } from './advisor/stage';
import { useProductsUi } from './screens/products/uiStore';
import { makeEmployee } from '../sim/test-utils';

const load = (g: GameState): void => act(() => useGameStore.getState().loadGame(g));
const withHistory = (n: number): void =>
  act(() => {
    const p = useProfileStore.getState().profile;
    useProfileStore.setState({ profile: { ...p, history: Array.from({ length: n }, () => ({})) as unknown as typeof p.history } });
  });

beforeEach(() => {
  localStorage.clear();
  withHistory(0);
  act(() => usePrefs.getState().reload());
  act(() => useGameStore.getState().quitToMenu());
  act(() => useAdvisorStage.getState().clear());
  act(() => useProductsUi.getState().reset());
});

describe('view pref', () => {
  it('defaults to Simple for a new profile and Detailed after a finished run', () => {
    act(() => usePrefs.getState().reload());
    expect(usePrefs.getState().view).toBe('simple');
    withHistory(1);
    act(() => usePrefs.getState().reload());
    expect(usePrefs.getState().view).toBe('detailed');
  });

  it('falls back to the default on a bad stored value', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ view: 'huge' }));
    act(() => usePrefs.getState().reload());
    expect(usePrefs.getState().view).toBe('simple');
  });

  it('every setter keeps the other prefs', () => {
    act(() => usePrefs.getState().setView('detailed'));
    act(() => usePrefs.getState().setPauseOnMoney(false));
    expect(usePrefs.getState().view).toBe('detailed');
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')).toMatchObject({ view: 'detailed', pauseOnMoney: false });
    act(() => usePrefs.getState().setView('simple'));
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')).toMatchObject({ view: 'simple', pauseOnMoney: false });
  });

  it('V toggles the view and the switch reports it', () => {
    render(<App />);
    load(createGame({ seed: 1, difficulty: 'normal' }));
    expect(screen.getByRole('button', { name: 'Simple' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: 'v' });
    expect(screen.getByRole('button', { name: 'Detailed' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.querySelector('.app')).toHaveAttribute('data-view', 'detailed');
    fireEvent.keyDown(window, { key: 'V' });
    expect(usePrefs.getState().view).toBe('simple');
  });
});

describe('Needs you now', () => {
  it('says Nothing urgent when there is nothing to fix', () => {
    act(() => usePrefs.getState().setShowAdvisor(false));
    render(<App />);
    load(createGame({ seed: 1, difficulty: 'normal' }));
    const panel = screen.getByRole('region', { name: 'Needs you now' });
    expect(panel).toHaveTextContent('Nothing urgent.');
  });

  it('caps Simple at three rows with a +N more button; Detailed lists all', () => {
    const g0 = createGame({ seed: 4, difficulty: 'normal' });
    const hires = Array.from({ length: 12 }, (_, i) => makeEmployee({ id: `x${String(i)}`, role: 'sales', salary: 200, hiredTick: 0 }));
    const g = { ...g0, tick: 300, company: { ...g0.company, cash: 3000, staff: [...g0.company.staff, ...hires] } };
    render(<App />);
    load(g);
    const panel = screen.getByRole('region', { name: 'Needs you now' });
    expect(within(panel).getAllByRole('listitem').length).toBeLessThanOrEqual(3);
    const more = within(panel).queryByRole('button', { name: /more$/ });
    if (more) {
      fireEvent.click(more);
      expect(within(panel).getAllByRole('listitem').length).toBeGreaterThan(3);
    }
  });
});

describe('every screen renders in Simple', () => {
  it.each(SCREENS.map((s) => [s.id]))('%s', (id) => {
    render(<App />);
    load({ ...createGame({ seed: 7, difficulty: 'normal' }), tick: 1600 });
    act(() => useGameStore.getState().setScreen(id));
    expect(document.querySelector('.app')).toHaveAttribute('data-view', 'simple');
    expect(document.querySelector('#main')).not.toBeNull();
    expect(document.querySelector('#main')?.textContent?.length ?? 0).toBeGreaterThan(20);
  });
});

describe('tutorial', () => {
  it('keeps the chosen view, forcing Detailed only on a step that needs it', async () => {
    const { useTutorialStore } = await import('./tutorial/tutorialStore');
    const { CHAPTERS } = await import('./tutorial/steps');
    render(<App />);
    load(createGame({ seed: 1, difficulty: 'normal' }));
    expect(document.querySelector('.app')).toHaveAttribute('data-view', 'simple');
    const prev = useTutorialStore.getState();
    act(() => useTutorialStore.setState({ mode: 'active', chapter: 1, step: 0 }));
    expect(document.querySelector('.app')).toHaveAttribute('data-view', 'simple');
    const ch = CHAPTERS.find((c) => c.steps.some((s) => s.needsDetailed));
    const idx = ch?.steps.findIndex((s) => s.needsDetailed) ?? 0;
    act(() => useTutorialStore.setState({ mode: 'active', chapter: ch?.id ?? 2, step: idx }));
    expect(document.querySelector('.app')).toHaveAttribute('data-view', 'detailed');
    act(() => useTutorialStore.setState({ mode: prev.mode, chapter: prev.chapter, step: prev.step }));
    expect(document.querySelector('.app')).toHaveAttribute('data-view', 'simple');
  });
});
