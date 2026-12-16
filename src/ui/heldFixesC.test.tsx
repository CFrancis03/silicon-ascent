// M28 C14–C15 display: the split-adjusted share price on Finance and the market mood chip (header and Finance).
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { TopBar } from './components/TopBar';
import { Finance } from './screens/Finance';
import { useGameStore } from './store';

function load(g: GameState) {
  act(() => useGameStore.getState().loadGame(g));
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

const base = createGame({ seed: 7, difficulty: 'normal' });
const dotcom: GameState = { ...base, world: { ...base.world, macro: { ...base.world.macro, phase: 'bubble', episodeId: 'dotcom', valuation: 1.9, weeksLeft: 30 } } };

describe('market mood chip (C15)', () => {
  it('shows x1.9 in the header at the dot-com peak and the full sentence on Finance', () => {
    load(dotcom);
    render(<TopBar />);
    expect(screen.getByTestId('mood-chip')).toHaveTextContent('Boom ×1.9');
    render(<Finance />);
    expect(screen.getByTestId('mood-chip-full')).toHaveTextContent('Boom: valuations ×1.9. Rounds, IPOs and acquisitions price higher');
  });

  it('is hidden in calm markets', () => {
    load(base);
    render(<TopBar />);
    expect(screen.queryByTestId('mood-chip')).toBeNull();
  });
});

describe('stock splits (C14)', () => {
  it('Finance shows the split-adjusted share price', () => {
    const pub = { ipoTick: 0, shares: 1e6, marketCap: 1.24e9, sentiment: 1, trendRevenue: 0, trendMargin: 0, expectedRevenue: 0, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 1 };
    load({ ...base, world: { ...base.world, era: 2 }, finance: { ...base.finance, stage: 'public', public: pub, valuation: 1.24e9 } });
    render(<Finance />);
    expect(screen.getByText('$124.00')).toBeInTheDocument();
  });
});
