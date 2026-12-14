// M26 fix B polish: consistent money wording, collapsing toasts, stale bulk messages, candidate expiry.
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import { App } from './App';
import { runwayNoteText } from './moneyText';
import { useGameStore } from './store';
import { usePeopleUi } from './screens/people/peopleStore';

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('runwayNoteText (M23)', () => {
  it('never reads a smaller profit as a loss', () => {
    expect(runwayNoteText({ before: null, after: null, deltaNet: -567 })).toBe('Weekly net down $567/wk (still profitable).');
    expect(runwayNoteText({ before: 40, after: 40, deltaNet: 120 })).toMatch(/^Weekly net up \$120\/wk \(runway still /);
    expect(runwayNoteText({ before: 52, after: 20, deltaNet: -900 })).toMatch(/^Runway .* -> .* \(weekly net down \$900\/wk\)\.$/);
    expect(runwayNoteText(null)).toBeNull();
  });
});

describe('toasts (M23)', () => {
  it('collapses identical toasts into one with a count and keeps one note per group', () => {
    const { pushToast } = useGameStore.getState();
    act(() => {
      pushToast('info', 'Same thing.');
      pushToast('info', 'Same thing.');
      pushToast('info', 'Same thing.');
    });
    expect(useGameStore.getState().toasts).toHaveLength(1);
    expect(useGameStore.getState().toasts[0]?.count).toBe(3);
    act(() => {
      pushToast('info', 'Weekly net down $1/wk (still profitable).', 'runway');
      pushToast('info', 'Weekly net down $2/wk (still profitable).', 'runway');
      pushToast('info', 'Weekly net down $3/wk (still profitable).', 'runway');
    });
    const texts = useGameStore.getState().toasts.map((t) => t.text);
    expect(texts.filter((t) => t.startsWith('Weekly net'))).toEqual(['Weekly net down $3/wk (still profitable).']);
  });
});

describe('People screen leftovers (M25)', () => {
  it('lists when a candidate leaves, and drops a stale bulk message on leaving the screen', () => {
    render(<App />);
    const g = createGame({ seed: 5, difficulty: 'normal' });
    act(() => {
      useGameStore.getState().loadGame(g);
      useGameStore.getState().setScreen('people');
    });
    expect(screen.getAllByRole('columnheader', { name: 'Leaves in' }).length).toBeGreaterThan(0);
    act(() => usePeopleUi.getState().setMessage({ kind: 'info', text: 'Stale result.' }));
    expect(usePeopleUi.getState().message).not.toBeNull();
    act(() => useGameStore.getState().setScreen('dashboard'));
    expect(usePeopleUi.getState().message).toBeNull();
  });
});
