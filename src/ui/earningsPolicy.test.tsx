// M18 / L4: the earnings-call penalty is shown in the choice, and an opted-in standing answer skips the routine call.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { createGame, pendingEvent, queueEvent } from '../sim';
import type { GameState } from '../sim';
import { App } from './App';
import { guidanceNote } from './earningsCall';
import { standingAnswerFor, surprisePct, useEarningsPolicy } from './earningsPolicy';
import { useGameStore } from './store';

function publicGame(amount: number): GameState {
  const g = createGame({ seed: 5, difficulty: 'normal' });
  const pub = { ipoTick: 0, shares: 1e6, marketCap: 1e10, sentiment: 1, trendRevenue: 2_000_000, trendMargin: 0.1, expectedRevenue: 2_100_000, expectedNetIncome: 200_000, buybackThisQuarter: 0, splits: 0 };
  const s: GameState = {
    ...g,
    finance: { ...g.finance, stage: 'public' as const, public: pub, quarters: [{ endTick: 12, weeks: 13, revenue: 2_113_000, cogs: 0, opex: 0, interest: 0, netIncome: 100_000, surprise: -0.004 }] },
  };
  return queueEvent(s, 'earnings_call', { amount }, { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal });
}

beforeEach(() => {
  localStorage.clear();
  act(() => {
    useGameStore.getState().quitToMenu();
    useEarningsPolicy.getState().set(null);
  });
});

describe('earnings call (M18, L4)', () => {
  it('Hype shows its penalty: the sentiment and market-cap move if next quarter lands on trend', () => {
    const g = publicGame(5);
    const hype = guidanceNote(g, 'earnings_call', 1) ?? '';
    expect(hype).toMatch(/lands exactly on trend, the surprise is -\d+%/);
    expect(hype).toMatch(/about x0\.\d+ in all/);
    expect(hype).toMatch(/To break even you need revenue about 10% above trend/);
    const calm = guidanceNote(g, 'earnings_call', 0) ?? '';
    expect(calm).toMatch(/surprise is \+\d+%/);
    expect(calm).not.toMatch(/break even/);
  });

  it('parses the surprise from the event text', () => {
    expect(surprisePct('Results are in (-20% versus expectations).')).toBe(-20);
    expect(surprisePct('nothing')).toBeNull();
  });

  it('a standing answer takes a routine call without stopping the game, and a big miss still asks', () => {
    render(<App />);
    act(() => useEarningsPolicy.getState().set(0));
    expect(standingAnswerFor(publicGame(4), 0)).toBeNull(); // queued, not yet pending: nothing to answer
    act(() => useGameStore.getState().loadGame(publicGame(4)));
    act(() => useGameStore.getState().tick());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(pendingEvent(useGameStore.getState().game as GameState)).toBeNull();
    expect(useGameStore.getState().toasts.some((t) => /standing choice: Guide conservatively/.test(t.text))).toBe(true);
    // A -20% call stops and asks.
    act(() => useGameStore.getState().loadGame(publicGame(-20)));
    act(() => useGameStore.getState().tick());
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('ticking "Answer the same way" makes the next choice the standing answer', () => {
    render(<App />);
    act(() => useGameStore.getState().loadGame(publicGame(4)));
    act(() => useGameStore.getState().tick());
    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('checkbox'));
    fireEvent.click(within(dialog).getByRole('button', { name: /Talk long-term/ }));
    expect(useEarningsPolicy.getState().choice).toBe(2);
  });
});
