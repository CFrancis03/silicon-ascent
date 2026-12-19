import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../../sim';
import type { GameState } from '../../sim';
import { ScoreScreen } from '../screens/ScoreScreen';
import { useGameStore } from '../store';
import { shareCardFields, shareFileName } from './shareCard';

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

describe('share card fields', () => {
  it('lists the win fields and the seed in the file name', () => {
    const g = ended('victory');
    const f = shareCardFields(g, { showName: true });
    expect(f.outcome).toBe('Victory: Market cap');
    expect(f.company).toBe('Zqx Unique Co');
    expect(f.score).toBe('12,345');
    expect(f.difficulty).toBe('hard');
    expect(f.stats.map((s) => s[0])).toEqual(['Peak valuation', 'Techs researched', 'Final era']);
    expect(f.footer).toMatch(/^Play seed 4242 · rules [0-9a-f]{8}$/);
    expect(f.years).toMatch(/^\d{4}\u2013\d{4}, \d+ years$/);
    expect(shareFileName(g)).toBe('silicon-ascent-4242.png');
  });
  it('shows best progress on a loss and omits the name when hidden', () => {
    const f = shareCardFields(ended('defeat'), { showName: false });
    expect(f.company).toBeNull();
    expect(f.outcome).toBe('Defeat: bankruptcy');
    expect(f.stats[0]).toEqual(['Best victory progress', '42%']);
    expect(JSON.stringify(f)).not.toContain('Zqx');
  });
});

describe('end screen hero', () => {
  it('renders a win hero with the company and score', () => {
    act(() => useGameStore.getState().loadGame(ended('victory')));
    render(<ScoreScreen />);
    const hero = screen.getByTestId('end-hero');
    expect(hero.className).toContain('is-win');
    expect(hero.textContent).toContain('Market cap victory');
    expect(hero.textContent).toContain('Zqx Unique Co');
    expect(screen.getByTestId('share-panel')).toBeTruthy();
  });
  it('renders a loss hero with the reason and smoke', () => {
    act(() => useGameStore.getState().loadGame(ended('defeat')));
    const { container } = render(<ScoreScreen />);
    expect(screen.getByTestId('end-hero').textContent).toContain('went under');
    expect(container.querySelectorAll('.end-hero-smoke i')).toHaveLength(3);
    expect(container.querySelector('.end-hero-rays')).toBeNull();
  });
});
