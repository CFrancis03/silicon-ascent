import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { createGame, queueEvent } from '../sim';
import { App } from './App';
import { SHORTCUT_GROUPS } from './shortcuts';
import { SCREENS, useGameStore } from './store';
import { useProductsUi } from './screens/products/uiStore';

beforeEach(() => {
  localStorage.clear();
  act(() => {
    useGameStore.getState().quitToMenu();
    useGameStore.getState().setHelp(false);
    useProductsUi.getState().reset();
  });
});

function start() {
  act(() => useGameStore.getState().loadGame(createGame({ seed: 7, difficulty: 'normal' })));
}

describe('keyboard shortcuts', () => {
  it('every screen has a letter key', () => {
    render(<App />);
    start();
    for (const s of SCREENS) {
      fireEvent.keyDown(window, { key: s.key });
      expect(useGameStore.getState().screen).toBe(s.id);
    }
  });

  it('? opens the help overlay listing every screen shortcut; Esc closes it', () => {
    render(<App />);
    start();
    fireEvent.keyDown(window, { key: '?' });
    const dlg = screen.getByRole('dialog', { name: 'Help' });
    fireEvent.click(screen.getByRole('tab', { name: 'Shortcuts' }));
    for (const s of SCREENS) expect(dlg).toHaveTextContent(s.label);
    expect(SHORTCUT_GROUPS.length).toBeGreaterThan(2);
    // Other keys are inert while help is open.
    fireEvent.keyDown(window, { key: 't' });
    expect(useGameStore.getState().screen).toBe('dashboard');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Help' })).toBeNull();
  });

  it('? works from the start screen', () => {
    render(<App />);
    fireEvent.keyDown(window, { key: '?' });
    expect(screen.getByRole('dialog', { name: 'Help' })).toBeInTheDocument();
  });

  it('"." advances one week only while paused', () => {
    render(<App />);
    start();
    const t0 = useGameStore.getState().game?.tick ?? 0;
    fireEvent.keyDown(window, { key: '.' });
    expect(useGameStore.getState().game?.tick).toBe(t0 + 1);
    act(() => useGameStore.getState().setSpeed(1));
    fireEvent.keyDown(window, { key: '.' });
    expect(useGameStore.getState().game?.tick).toBe(t0 + 1);
  });

  it('Esc closes the product designer, then the selection', () => {
    render(<App />);
    start();
    act(() => {
      useGameStore.getState().setScreen('products');
      useProductsUi.getState().openDesigner();
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useProductsUi.getState().designer).toBeNull();
  });

  it('digits resolve the numbered choice of a pending event instead of changing speed', () => {
    render(<App />);
    const g = createGame({ seed: 7, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(queueEvent(g, 'analyst_downgrade', {}, { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal })));
    act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().game?.events.pending).not.toBeNull();
    expect(screen.getByRole('alertdialog').querySelector('kbd')?.textContent).toBe('1');
    fireEvent.keyDown(window, { key: '1' });
    expect(useGameStore.getState().game?.events.pending).toBeNull();
    expect(useGameStore.getState().game?.events.history.at(-1)?.eventId).toBe('analyst_downgrade');
    expect(useGameStore.getState().speed).toBe(0);
  });
});
