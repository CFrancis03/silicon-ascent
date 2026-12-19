import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import { App } from './App';
import { useGameStore } from './store';
import { useThemeStore } from './theme';

beforeEach(() => {
  localStorage.clear();
  act(() => {
    useGameStore.getState().quitToMenu();
    useThemeStore.getState().setOverride(null);
    useThemeStore.getState().setMode('dark');
  });
  localStorage.clear();
});

describe('theme switching', () => {
  it('follows the era and can be overridden from the picker', () => {
    const { container } = render(<App />);
    act(() => useGameStore.getState().loadGame(createGame({ seed: 1, difficulty: 'normal' })));
    const app = container.querySelector('.app') as HTMLElement;
    expect(app.className).toContain('era-garage');
    fireEvent.change(screen.getByLabelText('Visual theme'), { target: { value: '6' } });
    expect(app.className).toContain('era-ai');
    expect(JSON.parse(localStorage.getItem('silicon-ascent.theme') ?? '{}')).toEqual({ override: 6 });
    fireEvent.change(screen.getByLabelText('Visual theme'), { target: { value: 'auto' } });
    expect(app.className).toContain('era-garage');
  });

  it('toggles dark and light mode and remembers the choice', () => {
    const { container } = render(<App />);
    act(() => useGameStore.getState().loadGame(createGame({ seed: 1, difficulty: 'normal' })));
    const app = container.querySelector('.app') as HTMLElement;
    expect(app.className).toContain('mode-dark');
    fireEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(app.className).toContain('mode-light');
    expect(JSON.parse(localStorage.getItem('silicon-ascent/mode'.replace('/', '.')) ?? '{}')).toEqual({ mode: 'light' });
  });

  it('announces an era change reached by playing, not by loading', () => {
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(g));
    act(() => useGameStore.getState().loadGame({ ...g, tick: 500, world: { ...g.world, era: 3 } }));
    expect(screen.queryByTestId('era-card')).toBeNull();
    const cur = useGameStore.getState().game;
    if (!cur) throw new Error('no game');
    act(() => useGameStore.setState({ game: { ...cur, tick: 501, world: { ...cur.world, era: 4 } } }));
    expect(screen.getByRole('dialog', { name: /Era 4: The Mobile Era/ })).toBeInTheDocument();
    expect(useGameStore.getState().speed).toBe(0);
  });
});
