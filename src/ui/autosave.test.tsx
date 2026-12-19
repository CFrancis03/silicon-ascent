import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../sim';
import { App } from './App';
import { listSlots, loadFromSlot, saveToSlot } from './persistence';
import { AUTOSAVE_TICKS, useGameStore } from './store';

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

function ticks(n: number) {
  act(() => {
    for (let i = 0; i < n; i++) useGameStore.getState().tick();
  });
}

describe('autosave', () => {
  it('quit to menu saves a non-ironman game to the auto slot', () => {
    render(<App />);
    act(() => useGameStore.getState().loadGame(createGame({ seed: 4, difficulty: 'normal' })));
    ticks(5);
    expect(loadFromSlot('auto').state).toBeNull();
    act(() => useGameStore.getState().quitToMenu());
    expect(loadFromSlot('auto').state?.tick).toBe(5);
  });

  it('writes the auto slot once per quarter (13 weeks) and announces it', () => {
    render(<App />);
    act(() => useGameStore.getState().loadGame(createGame({ seed: 4, difficulty: 'normal' })));
    expect(AUTOSAVE_TICKS).toBe(13);
    expect(screen.getByTestId('autosave-note')).toHaveTextContent('Autosaves every quarter');
    ticks(12);
    expect(loadFromSlot('auto').state).toBeNull();
    ticks(1);
    const saved = loadFromSlot('auto').state;
    expect(saved?.tick).toBe(13);
    expect(useGameStore.getState().lastAutosaveTick).toBe(13);
    expect(screen.getByTestId('autosave-note')).toHaveTextContent(/^Autosaved 1978/);
    ticks(13);
    expect(loadFromSlot('auto').state?.tick).toBe(26);
  });

  it('keeps three manual slots independent of the autosave', () => {
    render(<App />);
    act(() => useGameStore.getState().loadGame(createGame({ seed: 4, difficulty: 'normal' })));
    for (const slot of [1, 2, 3] as const) {
      act(() => useGameStore.getState().saveSlot(slot));
      ticks(1);
    }
    ticks(13);
    const metas = listSlots();
    expect(metas.map((m) => m.slot)).toEqual(['auto', 1, 2, 3]);
    expect(metas.find((m) => m.slot === 1)?.meta?.tick).toBe(0);
    expect(metas.find((m) => m.slot === 2)?.meta?.tick).toBe(1);
    expect(metas.find((m) => m.slot === 3)?.meta?.tick).toBe(2);
    expect(metas.find((m) => m.slot === 'auto')?.meta?.tick).toBe(13);
    expect(loadFromSlot(1).state?.tick).toBe(0);
  });

  it('reports a failed autosave instead of failing silently', () => {
    render(<App />);
    act(() => useGameStore.getState().loadGame(createGame({ seed: 4, difficulty: 'normal' })));
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    ticks(13);
    spy.mockRestore();
    expect(useGameStore.getState().lastAutosaveTick).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(/Autosave failed/);
  });

  it('round-trips a manual save', () => {
    const g = createGame({ seed: 9, difficulty: 'hard' });
    expect(saveToSlot(3, g)).toBeNull();
    expect(loadFromSlot(3).state).toEqual(g);
  });
});
