// M29 L14 / E9: the mood chip tooltip lists the macro effects and does not repeat the label; the header chip keeps a direction mark when the word folds away.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { TopBar } from './components/TopBar';
import { useGameStore } from './store';

const base = createGame({ seed: 7, difficulty: 'normal' });
const bust: GameState = {
  ...base,
  world: { ...base.world, macro: { ...base.world.macro, phase: 'recession', episodeId: 'aiBoom', valuation: 0.61, demand: 0.8, rateAdd: 0.04, credit: 0.35, weeksLeft: 53 } },
};

describe('mood chip (M29)', () => {
  it('tooltip: episode phase, weeks left and all four macro effects, with no repeated label', async () => {
    act(() => useGameStore.getState().loadGame(bust));
    render(<TopBar />);
    const chip = screen.getByTestId('mood-chip');
    expect(chip).toHaveTextContent('Bust ×0.61');
    fireEvent.focus(chip);
    const tip = await screen.findByRole('tooltip');
    expect(tip).toHaveTextContent('Crash after The Intelligence Boom (crash under way)');
    expect(tip).toHaveTextContent('Weeks left');
    expect(tip).toHaveTextContent('Sales demand');
    expect(tip).toHaveTextContent('Loan rates+4 pts');
    expect(tip).toHaveTextContent('Credit limit×0.35');
    expect(tip).toHaveTextContent('Company values');
    expect(tip.textContent ?? '').not.toMatch(/Bust/);
    expect(tip.textContent ?? '').not.toMatch(/Boom ×/);
  });

  it('the header chip keeps a direction mark for narrow screens', () => {
    act(() => useGameStore.getState().loadGame(bust));
    render(<TopBar />);
    expect(screen.getByTestId('mood-chip').querySelector('.mood-arrow')?.getAttribute('data-arrow')).toBe('\u25BC');
  });
});
