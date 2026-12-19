import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { createGame, queueEvent } from '../../sim';
import { App } from '../App';
import { useGameStore } from '../store';
import { EraArt } from './eraArt';
import { eraCardText } from './eraCardText';
import { useFeelUi } from './feelStore';

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
  act(() => useFeelUi.setState({ eraCard: null, launch: null }));
});

describe('era art', () => {
  it('renders six small illustrations', () => {
    for (let era = 1; era <= 6; era++) {
      const svg = renderToStaticMarkup(<EraArt era={era} />);
      expect(svg.length, `era ${String(era)}`).toBeLessThanOrEqual(6144);
      const shapes = (svg.match(/<(path|rect|circle|ellipse|line|polygon)\b/g) ?? []).length;
      expect(shapes, `era ${String(era)}`).toBeLessThanOrEqual(60);
      expect(shapes).toBeGreaterThan(8);
    }
  });
  it('accepts a resolved palette', () => {
    const svg = renderToStaticMarkup(<EraArt era={3} palette={{ text: '#111111', muted: '#222222', panel: '#333333', accent: '#aa4400', warn: '#cc9900' }} />);
    expect(svg).toContain('#aa4400');
    expect(svg).not.toContain('var(--');
  });
});

describe('era card text', () => {
  it('has at most 3 short lines', () => {
    const g = createGame({ seed: 1, difficulty: 'normal' });
    for (let era = 2; era <= 6; era++) {
      const t = eraCardText({ ...g, world: { ...g.world, era } });
      expect(t.lines.length).toBeLessThanOrEqual(3);
      expect(t.eraCount).toBe(6);
      for (const l of t.lines) expect(l.split(/\s+/).length).toBeLessThanOrEqual(12);
    }
  });
});

describe('era card flow', () => {
  it('pauses on a played era change and Continue restores the speed', () => {
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(g));
    act(() => useGameStore.getState().setSpeed(2));
    act(() => useGameStore.setState({ game: { ...g, tick: g.tick + 1, world: { ...g.world, era: 2 } } }));
    expect(screen.getByTestId('era-card')).toBeTruthy();
    expect(useGameStore.getState().speed).toBe(0);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.queryByTestId('era-card')).toBeNull();
    expect(useGameStore.getState().speed).toBe(2);
  });
  it('shows the queued event modal after Continue', () => {
    render(<App />);
    const base = createGame({ seed: 7, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(queueEvent(base, 'analyst_downgrade', {}, { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal })));
    act(() => useGameStore.getState().setSpeed(1));
    act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().game?.events.pending).not.toBeNull();
    act(() => useFeelUi.getState().showEraCard({ era: 2, resumeSpeed: 1 }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(useGameStore.getState().speed).toBe(0);
  });
});
