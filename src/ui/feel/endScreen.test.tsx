import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../../sim';
import type { GameState } from '../../sim';
import { ScoreScreen } from '../screens/ScoreScreen';
import { useGameStore } from '../store';

const SCORE = { outcome: 5000, wealth: 1, tech: 1, market: 1, speed: 1, subtotal: 5004, difficultyMult: 1, total: 12345, legacyPoints: 24, founderWealth: 1 };
function ended(kind: 'victory' | 'defeat'): GameState {
  const g = createGame({ seed: 4242, difficulty: 'hard' });
  return {
    ...g,
    tick: 1500,
    company: { ...g.company, name: 'Zqx Unique Co' },
    status: kind === 'victory' ? 'won' : 'lost',
    outcome: kind === 'victory' ? { kind: 'victory', path: 'marketCap', tick: 1500 } : { kind: 'defeat', reason: 'bankruptcy', tick: 1500 },
    victory: { ...g.victory, score: SCORE, stats: { ...g.victory.stats, peakProgress: 0.42, peakValuation: 3_400_000 } },
  };
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});


describe('end screen hero', () => {
  it('renders a win hero with the company and score', () => {
    act(() => useGameStore.getState().loadGame(ended('victory')));
    render(<ScoreScreen />);
    const hero = screen.getByTestId('end-hero');
    expect(hero.className).toContain('is-win');
    expect(hero.textContent).toContain('Market cap victory');
    expect(hero.textContent).toContain('Zqx Unique Co');
  });
  it('renders a loss hero with the reason and smoke', () => {
    act(() => useGameStore.getState().loadGame(ended('defeat')));
    const { container } = render(<ScoreScreen />);
    expect(screen.getByTestId('end-hero').textContent).toContain('went under');
    expect(container.querySelectorAll('.end-hero-smoke i')).toHaveLength(3);
    expect(container.querySelector('.end-hero-rays')).toBeNull();
  });
});
