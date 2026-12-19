// What's new: a typed list in the Help dialog, with a one-time dot on the Help button until it is opened.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import { App } from './App';
import { usePrefs } from './prefs';
import { useGameStore } from './store';
import { useHelpUi } from './tutorial/helpUi';
import { WHATS_NEW, WHATS_NEW_ID } from './whatsNew';

beforeEach(() => {
  localStorage.clear();
  act(() => {
    useGameStore.getState().quitToMenu();
    useGameStore.getState().setHelp(false);
    useHelpUi.getState().setTab('learn');
    usePrefs.getState().reload();
  });
});

describe('whatsNew data', () => {
  it('covers M31 to M36 with unique tags and plain text', () => {
    expect(WHATS_NEW.map((n) => n.tag).sort()).toEqual(['M31', 'M32', 'M33', 'M34', 'M35', 'M36']);
    for (const n of WHATS_NEW) {
      expect(n.title.length).toBeGreaterThan(3);
      expect(n.text.length).toBeGreaterThan(40);
    }
  });
});

describe("What's new panel", () => {
  it('shows a dot until the list is opened, then remembers the version', () => {
    act(() => useGameStore.getState().loadGame(createGame({ seed: 3, difficulty: 'story' })));
    render(<App />);
    const help = screen.getByRole('button', { name: 'Help and shortcuts' });
    expect(help.querySelector('.news-dot')).not.toBeNull();
    expect(help).toHaveAccessibleDescription(/What's new/);
    fireEvent.click(help);
    fireEvent.click(screen.getByRole('tab', { name: "What's new" }));
    expect(screen.getByTestId('whats-new')).toHaveTextContent('Weekly challenge');
    expect(usePrefs.getState().newsSeen).toBe(WHATS_NEW_ID);
    expect((JSON.parse(localStorage.getItem('silicon-ascent.prefs') ?? '{}') as { newsSeen?: string }).newsSeen).toBe(WHATS_NEW_ID);
    expect(screen.getByRole('button', { name: 'Help and shortcuts' }).querySelector('.news-dot')).toBeNull();
  });

  it('shows the dot again when the stored id is older', () => {
    act(() => usePrefs.getState().setNewsSeen('2026-01-01'));
    act(() => useGameStore.getState().loadGame(createGame({ seed: 3, difficulty: 'story' })));
    render(<App />);
    expect(screen.getByRole('button', { name: 'Help and shortcuts' }).querySelector('.news-dot')).not.toBeNull();
  });
});
