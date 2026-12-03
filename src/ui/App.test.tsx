import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_DATA } from '../sim/test-utils';
import { createGame } from '../sim';
import { App } from './App';
import { listSlots, loadFromSlot, saveToSlot } from './persistence';
import { Tooltip } from './components/Tooltip';
import { useGameStore } from './store';

// UI tests don't depend on the evolving real content.
vi.mock('../data', () => ({ gameData: TEST_DATA }));

function startGame() {
  act(() => {
    useGameStore.getState().loadGame(createGame({ seed: 7, difficulty: 'normal' }));
  });
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('start screen', () => {
  it('starts a new game', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    expect(useGameStore.getState().game).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });
});

describe('dashboard', () => {
  it('renders cash, runway and RP', () => {
    render(<App />);
    startGame();
    expect(screen.getByLabelText('Cash')).toBeInTheDocument();
    expect(screen.getByLabelText('Runway')).toBeInTheDocument();
    expect(screen.getByLabelText('Research points per week')).toBeInTheDocument();
  });
});

describe('speed controls', () => {
  it('buttons change speed and Space toggles pause', () => {
    render(<App />);
    startGame();
    fireEvent.click(screen.getByRole('button', { name: '2x' }));
    expect(useGameStore.getState().speed).toBe(2);
    fireEvent.keyDown(window, { key: ' ' });
    expect(useGameStore.getState().speed).toBe(0);
    fireEvent.keyDown(window, { key: ' ' });
    expect(useGameStore.getState().speed).toBe(2);
    fireEvent.keyDown(window, { key: '3' });
    expect(useGameStore.getState().speed).toBe(4);
  });

  it('letter keys switch screens', () => {
    render(<App />);
    startGame();
    fireEvent.keyDown(window, { key: 't' });
    expect(useGameStore.getState().screen).toBe('tech');
  });
});

describe('persistence', () => {
  it('round-trips a save through localStorage', () => {
    const g = createGame({ seed: 99, difficulty: 'hard' });
    expect(saveToSlot(2, g)).toBeNull();
    const r = loadFromSlot(2);
    expect(r.state).toEqual(g);
    expect(listSlots().find((s) => s.slot === 2)?.meta?.difficulty).toBe('hard');
    expect(loadFromSlot(3).error).not.toBeNull();
  });
});

describe('tooltip', () => {
  it('shows its breakdown on focus', () => {
    render(
      <Tooltip content="Salaries $100">
        <span>Burn</span>
      </Tooltip>,
    );
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.focus(screen.getByText('Burn').parentElement as HTMLElement);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Salaries $100');
  });
});
