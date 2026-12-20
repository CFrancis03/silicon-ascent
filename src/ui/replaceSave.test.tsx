import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import { App } from './App';
import { backupMeta, loadFromSlot, saveToSlot, slotMeta } from './persistence';
import { useGameStore } from './store';

beforeEach(() => {
  act(() => useGameStore.getState().quitToMenu());
  localStorage.clear();
});

describe('replacing the autosave', () => {
  it('Start company asks first, naming the run that would be lost', () => {
    saveToSlot('auto', createGame({ seed: 9, difficulty: 'brutal' }));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    const box = screen.getByTestId('replace-save-confirm');
    expect(box).toHaveTextContent(/Ironman/);
    expect(box).toHaveTextContent(/brutal/);
    expect(useGameStore.getState().game).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByTestId('replace-save-confirm')).toBeNull();
    expect(useGameStore.getState().game).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace it' }));
    expect(useGameStore.getState().game).not.toBeNull();
  });

  it('starts at once when there is no autosave', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Start company' }));
    expect(screen.queryByTestId('replace-save-confirm')).toBeNull();
    expect(useGameStore.getState().game).not.toBeNull();
  });

  it('keeps the previous autosave in a backup when another run overwrites it', () => {
    const a = createGame({ seed: 1, difficulty: 'normal', runId: 11 });
    const b = createGame({ seed: 2, difficulty: 'hard', runId: 12 });
    saveToSlot('auto', a);
    expect(backupMeta()).toBeNull();
    saveToSlot('auto', a);
    expect(backupMeta()).toBeNull();
    saveToSlot('auto', b);
    expect(slotMeta('auto')?.runId).toBe(12);
    expect(backupMeta()?.runId).toBe(11);
    expect(loadFromSlot('auto').state?.difficulty).toBe('hard');
  });

  it('offers the backup under Continue', () => {
    saveToSlot('auto', createGame({ seed: 1, difficulty: 'normal', runId: 11 }));
    saveToSlot('auto', createGame({ seed: 2, difficulty: 'hard', runId: 12 }));
    render(<App />);
    expect(screen.getByRole('button', { name: 'Load backup autosave' })).toBeInTheDocument();
  });
});

describe('accessible names (M39 #18)', () => {
  it('difficulty radios and the designer inputs are named', () => {
    render(<App />);
    expect(screen.getByRole('radio', { name: /^hard difficulty/ })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'on' })).toBeNull();
  });

  it('the header company name carries a title with the full name', () => {
    act(() => useGameStore.getState().loadGame(createGame({ seed: 1, difficulty: 'normal' })));
    render(<App />);
    const name = useGameStore.getState().game?.company.name ?? '';
    expect(document.querySelector('.company-name')?.getAttribute('title')).toBe(name);
  });
});
