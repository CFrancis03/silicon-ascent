// Board warning in the UI (finance.md §3 7g′): the Dashboard alert list and the Finance screen's equity panel.
import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { App } from './App';
import { useGameStore } from './store';

function publicGame(equity: number, pressure: number): GameState {
  const g = createGame({ seed: 7, difficulty: 'normal' });
  return {
    ...g,
    finance: {
      ...g.finance,
      founderEquity: equity,
      boardPressure: pressure,
      stage: 'public',
      public: { ipoTick: 0, shares: 1e6, marketCap: 1e8, sentiment: 1, trendRevenue: 0, trendMargin: 0, expectedRevenue: 0, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 0 },
    },
  };
}

function load(g: GameState, screenId: 'dashboard' | 'finance'): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    useGameStore.getState().setScreen(screenId);
  });
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('board warning', () => {
  it('shows on the Dashboard alerts when a public founder is under the control line (playtest O10: 46.2%)', () => {
    render(<App />);
    load(publicGame(0.462, 10), 'dashboard');
    const panel = screen.getByRole('region', { name: 'Needs you now' });
    const item = within(panel).getByText(/The board can fire you: you own 46\.2%, under the 50% control line/);
    expect(item.closest('li')).toHaveClass('alert-warn');
    expect(item.textContent).toMatch(/buy back shares/);
  });

  it('turns into a red alert at high pressure and is absent when in control', () => {
    render(<App />);
    load(publicGame(0.462, 70), 'dashboard');
    expect(within(screen.getByRole('region', { name: 'Needs you now' })).getByRole('alert')).toHaveTextContent(/close to firing you/);
    load(publicGame(0.8, 70), 'dashboard');
    expect(within(screen.getByRole('region', { name: 'Needs you now' })).queryByText(/control line/)).toBeNull();
  });

  it('shows next to the cap table on the Finance screen', () => {
    render(<App />);
    load(publicGame(0.52, 0), 'finance');
    const panel = screen.getByLabelText('Equity and valuation');
    expect(within(panel).getByRole('note', { name: 'Board warning' })).toHaveTextContent(/you own 52%, close to the 50% control line/);
    load(createGame({ seed: 7, difficulty: 'normal' }), 'finance');
    expect(screen.queryByRole('note', { name: 'Board warning' })).toBeNull();
  });
});
