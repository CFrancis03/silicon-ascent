// M24 F1: the clock stops the first week cash hits zero and the first week runway falls under the alert level.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, displayNet } from '../sim';
import type { GameState } from '../sim';
import { App } from './App';
import { PREFS_KEY, usePrefs } from './prefs';
import { useGameStore } from './store';

function withCash(mult: number): GameState {
  const g = createGame({ seed: 4, difficulty: 'normal' });
  const loss = -displayNet(g);
  expect(loss).toBeGreaterThan(0);
  return { ...g, company: { ...g.company, cash: mult * loss } };
}

function start(g: GameState, speed: 1 | 4 = 4): void {
  act(() => useGameStore.getState().loadGame(g));
  act(() => useGameStore.getState().setSpeed(speed));
}
const tick = (): void => act(() => useGameStore.getState().tick());
const toasts = (): string => useGameStore.getState().toasts.map((t) => t.text).join(' | ');

beforeEach(() => {
  localStorage.clear();
  act(() => usePrefs.getState().reload());
  act(() => useGameStore.getState().quitToMenu());
});

describe('auto-pause on money trouble', () => {
  it('with the advisor hidden the pause keeps its plain text and has no Go (M31)', () => {
    render(<App />);
    act(() => usePrefs.getState().setShowAdvisor(false));
    start(withCash(0.4));
    tick();
    expect(toasts()).toMatch(/Paused: cash is at zero.*bankruptcy in/i);
    expect(useGameStore.getState().toasts.some((t) => t.advice !== undefined)).toBe(false);
  });

  it('pauses with a reason the first week cash reaches zero', () => {
    render(<App />);
    start(withCash(0.4));
    tick();
    expect(useGameStore.getState().speed).toBe(0);
    expect(useGameStore.getState().game?.company.negativeCashWeeks).toBeGreaterThan(0);
    expect(toasts()).toMatch(/Paused: Out of cash: bankrupt in \d+ weeks/);
  });

  it('pauses once when runway first drops under the alert level, not every week', () => {
    render(<App />);
    start(withCash(12.6));
    tick();
    expect(useGameStore.getState().speed).toBe(0);
    expect(toasts()).toMatch(/Paused: Cash runs out in \d+ weeks/);
    expect(useGameStore.getState().toasts.some((t) => t.advice !== undefined)).toBe(true);
    act(() => useGameStore.getState().setSpeed(1));
    tick();
    expect(useGameStore.getState().speed).toBe(1);
  });

  it('does not pause when the setting is off, and the setting persists', () => {
    render(<App />);
    act(() => usePrefs.getState().setPauseOnMoney(false));
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')).toMatchObject({ pauseOnMoney: false });
    act(() => usePrefs.getState().reload());
    expect(usePrefs.getState().pauseOnMoney).toBe(false);
    start(withCash(0.4));
    tick();
    expect(useGameStore.getState().speed).toBe(4);
    expect(toasts()).toBe('');
  });

  it('defaults to on and has a switch in Help', () => {
    render(<App />);
    expect(usePrefs.getState().pauseOnMoney).toBe(true);
    start(withCash(30), 1);
    act(() => useGameStore.getState().setHelp(true));
    fireEvent.click(screen.getByRole('tab', { name: /tutorial/i }));
    const box = screen.getByRole('checkbox', { name: /pause when money gets tight/i });
    expect(box).toBeChecked();
    fireEvent.click(box);
    expect(usePrefs.getState().pauseOnMoney).toBe(false);
  });
});

describe('runway note after a decision', () => {
  it('a hire shows runway before and after', () => {
    render(<App />);
    const g = withCash(60);
    const cand = { id: 'c1', name: 'Grace Hopper', role: 'researcher' as const, skill: 50, specialty: null, askSalary: 400, expiresTick: 100 };
    start({ ...g, company: { ...g.company, candidates: [cand] } }, 1);
    act(() => {
      useGameStore.getState().dispatch({ type: 'hire', candidateId: 'c1', salary: 400 });
    });
    expect(toasts()).toMatch(/Runway .* -> .*\/wk/);
  });
});
