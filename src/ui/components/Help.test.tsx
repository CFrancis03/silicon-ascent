// Help: Learn (glossary, screen cards), Tutorial and Shortcuts tabs (docs/specs/tutorial.md §7, §10.18).
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData, glossary, screenGuides } from '../../data';
import { createGame } from '../../sim';
import { App } from '../App';
import { SHORTCUT_GROUPS } from '../shortcuts';
import { useGameStore } from '../store';
import type { ScreenId } from '../store';
import { describeEffect, nodeMatches, searchText } from '../screens/techTree/effects';
import { useTutorialStore } from '../tutorial/tutorialStore';
import { fillLearn } from '../learnText';
import { useHelpUi } from '../tutorial/helpUi';
import { Term } from './Term';

const store = () => useGameStore.getState();

beforeEach(() => {
  localStorage.clear();
  act(() => {
    store().quitToMenu();
    store().setHelp(false);
    useHelpUi.getState().setTab('learn');
    useTutorialStore.getState().reset();
  });
});

function openHelp(screenId: ScreenId = 'dashboard') {
  act(() => {
    store().loadGame(createGame({ seed: 3, difficulty: 'story' }));
    store().setScreen(screenId);
  });
  render(<App />);
  fireEvent.keyDown(window, { key: '?' });
}

describe('Help', () => {
  it('opens on Learn with the current screen card pinned on top, other cards collapsed', () => {
    openHelp('market');
    const dlg = screen.getByRole('dialog', { name: 'Help' });
    expect(within(dlg).getByRole('tab', { name: 'Learn' })).toHaveAttribute('aria-selected', 'true');
    const pinned = within(dlg).getByRole('region', { name: 'How to read Market' });
    expect(pinned).toHaveTextContent(fillLearn(screenGuides.find((g) => g.id === 'market')?.watchOut ?? ''));
    expect(dlg.querySelectorAll('details.learn-fold')).toHaveLength(screenGuides.length - 1);
    expect(dlg.querySelector('details[open]')).toBeNull();
  });

  it('lists the whole glossary A to Z with placeholders filled', () => {
    openHelp();
    const terms = [...document.querySelectorAll('.learn-entry dt')].map((e) => e.textContent ?? '');
    expect(terms).toHaveLength(glossary.length);
    expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b)));
    expect(document.body.textContent).not.toMatch(/\{[a-zA-Z]+\}/);
  });

  it('search filters glossary entries and cards', () => {
    openHelp();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search Learn' }), { target: { value: 'runway' } });
    const terms = [...document.querySelectorAll('.learn-entry dt')].map((e) => e.textContent);
    expect(terms).toContain('Runway');
    expect(terms.length).toBeLessThan(glossary.length);
    expect(document.querySelectorAll('details.learn-fold').length).toBeLessThan(screenGuides.length);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search Learn' }), { target: { value: 'zzzzqq' } });
    expect(screen.getByText('Nothing matches.')).toBeInTheDocument();
  });

  it('a See also link jumps to the entry', () => {
    openHelp();
    const first = glossary.find((g) => (g.seeAlso?.length ?? 0) > 0);
    if (!first) throw new Error('no seeAlso');
    const target = glossary.find((g) => g.id === first.seeAlso?.[0]);
    const entry = document.getElementById(`gl-${first.id}`) as HTMLElement;
    fireEvent.click(within(entry).getByRole('button', { name: target?.term ?? '' }));
    expect(document.getElementById(`gl-${target?.id ?? ''}`)).toHaveClass('is-focus');
  });

  it("Tutorial tab starts a chapter in the current run; Shortcuts lists today's shortcuts; the last tab is remembered", () => {
    openHelp();
    fireEvent.click(screen.getByRole('tab', { name: 'Shortcuts' }));
    for (const g of SHORTCUT_GROUPS) expect(screen.getByRole('heading', { name: g.title })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Help' })).toBeNull();
    fireEvent.keyDown(window, { key: '?' });
    expect(screen.getByRole('tab', { name: 'Shortcuts' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Tutorial' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start chapter 3' }));
    expect(useTutorialStore.getState()).toMatchObject({ mode: 'active', chapter: 3, step: 0 });
  });
});

describe('Help focus', () => {
  it('traps Tab and Shift+Tab inside the dialog', () => {
    openHelp();
    const dlg = screen.getByRole('dialog', { name: 'Help' });
    const close = within(dlg).getByRole('button', { name: /Close/ });
    expect(close).toHaveFocus();
    // Tab from the last control (the support link, after Close) wraps to the first.
    const items = [...dlg.querySelectorAll<HTMLElement>('a[href], button, input, summary, [tabindex]')].filter((el) => el.tabIndex >= 0);
    const first = items[0] as HTMLElement;
    const last = items[items.length - 1] as HTMLElement;
    act(() => last.focus());
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();
    expect(dlg.contains(document.activeElement)).toBe(true);
    // Shift+Tab from the first control wraps to the last.
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
    // Focus that escaped the dialog is pulled back in.
    act(() => screen.getByRole('button', { name: 'Help and shortcuts' }).focus());
    fireEvent.keyDown(dlg, { key: 'Tab' });
    expect(dlg.contains(document.activeElement)).toBe(true);
  });

  it('returns focus to the ? button on close', () => {
    act(() => store().loadGame(createGame({ seed: 3, difficulty: 'story' })));
    render(<App />);
    const btn = screen.getByRole('button', { name: 'Help and shortcuts' });
    btn.focus();
    fireEvent.click(btn);
    const dlg = screen.getByRole('dialog', { name: 'Help' });
    expect(dlg.contains(document.activeElement)).toBe(true);
    fireEvent.click(within(dlg).getByRole('button', { name: /Close/ }));
    expect(screen.queryByRole('dialog', { name: 'Help' })).toBeNull();
    expect(btn).toHaveFocus();
  });
});

describe('Term', () => {
  it('renders the word', () => {
    render(<Term id="runway" />);
    expect(screen.getByText('Runway')).toBeInTheDocument();
  });

  it('falls back to plain children for an unknown id', () => {
    render(<Term id="nope">plain</Term>);
    expect(screen.getByText('plain')).toBeInTheDocument();
  });
});

describe('Tech Tree search', () => {
  const text = (n: (typeof gameData.techTree)[number]) => searchText(n.name, n.effects.map((e) => describeEffect(e, gameData)), n.discipline, n.type);
  it.each(['doctrine', 'moonshot'] as const)('"%s" matches only nodes of that type', (word) => {
    const hits = gameData.techTree.filter((n) => nodeMatches(text(n), n.type, word));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((n) => n.type === word)).toBe(true);
    expect(hits.length).toBe(gameData.techTree.filter((n) => n.type === word).length);
    // Ordinary words still search the name and effects.
    expect(gameData.techTree.some((n) => n.type !== word && nodeMatches(text(n), n.type, n.name.toLowerCase()))).toBe(true);
  });
});
