// M29 fix C (display only): alerts, notices, the idle-research pause and the era notes.
import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { makeProduct } from '../sim/test-utils';
import { App } from './App';
import { dashboardAlerts } from './alerts';
import { PREFS_KEY, usePrefs } from './prefs';
import { victoryNotices } from './portfolioAlerts';
import { useGameStore } from './store';

const base = (): GameState => createGame({ seed: 4, difficulty: 'normal' });
const ids = (g: GameState): string[] => dashboardAlerts(g).map((a) => a.id);

beforeEach(() => {
  localStorage.clear();
  act(() => usePrefs.getState().reload());
  act(() => useGameStore.getState().quitToMenu());
});

describe('L9: product line in Decline', () => {
  it('alerts when most live products read Decline, and not when one does', () => {
    const g = base();
    const mk = (id: string, stage: 'decline' | 'maturity') => ({ ...makeProduct({ id, name: id, stage, launchedTick: 0 }), last: { ...makeProduct({ id }).last, revenue: 1000 } });
    const bad = { ...g, products: [mk('a', 'decline'), mk('b', 'decline'), mk('c', 'maturity')] };
    const a = dashboardAlerts(bad).find((x) => x.id === 'portfolio-decline');
    expect(a?.text).toMatch(/2 of your 3 live products are in Decline/);
    expect(ids({ ...g, products: [mk('a', 'decline'), mk('b', 'maturity'), mk('c', 'maturity')] })).not.toContain('portfolio-decline');
  });
});

describe('E7: a category that ends with the coming era', () => {
  it('names the product, the revenue and the lead time', () => {
    const g = base();
    // Era 2 ends Hobbyist Software (eraTo 2); the era 3 window opens in 1992 at the earliest.
    const p = { ...makeProduct({ id: 'basic', name: 'BasicPlus', categoryId: 'hobby_software', stage: 'maturity', launchedTick: 0 }), last: { ...makeProduct({ id: 'x' }).last, revenue: 1300 } };
    const s: GameState = { ...g, world: { ...g.world, era: 2 }, tick: 700, products: [p] };
    const a = dashboardAlerts(s).find((x) => x.id === 'category-ends');
    expect(a?.text).toMatch(/can arrive as soon as Jan \d{4} \(\d+ weeks\).*nobody buys Hobbyist Software \(BasicPlus, \$1\.3k\/wk\)/);
    // Far from the window: no alert yet.
    expect(ids({ ...s, tick: 10 })).not.toContain('category-ends');
  });
});

describe('L10: a victory hold starting', () => {
  it('is a one-time notice with its length, then an alert while it runs', () => {
    const g = base();
    const run: GameState = { ...g, world: { ...g.world, era: 6 } };
    const held: GameState = { ...run, victory: { ...run.victory, legacyWeeks: 1 } };
    const notes = victoryNotices(run, held);
    expect(notes.map((n) => n.id)).toContain('hold-start-legacy');
    expect(notes[0]?.text).toMatch(/Legacy condition met: the hold has started and lasts \d+ weeks/);
    expect(victoryNotices(held, { ...held, victory: { ...held.victory, legacyWeeks: 2 } })).toEqual([]);
  });

  it('a lost dominated segment is announced once', () => {
    const g = base();
    const had: GameState = { ...g, victory: { ...g.victory, dominated: ['enterprise', 'smb'] } };
    const lost = { ...had, victory: { ...had.victory, dominated: ['smb'] } };
    const n = victoryNotices(had, lost);
    expect(n[0]?.id).toBe('dominance-lost');
    expect(n[0]?.text).toMatch(/no longer dominate Enterprise.*1 segment still held/);
  });
});

describe('D14: research idle pauses the clock once', () => {
  it('pauses after the idle threshold and not again, and the money-pause opt-out is respected', () => {
    render(<App />);
    const g = base();
    // An item nobody can start (unknown prerequisite) sits in the queue: nothing becomes active.
    const idle: GameState = { ...g, research: { ...g.research, queue: ['no_such_tech'], active: [] } };
    act(() => useGameStore.getState().loadGame(idle));
    act(() => useGameStore.getState().setSpeed(4));
    for (let i = 0; i < 7; i++) act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().speed).toBe(4);
    act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().speed).toBe(0);
    expect(useGameStore.getState().toasts.map((t) => t.text).join(' ')).toMatch(/Paused: research has been idle for 8 weeks/);
    act(() => useGameStore.getState().setSpeed(4));
    act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().speed).toBe(4);
  });

  it('does not pause with the preference off', () => {
    render(<App />);
    localStorage.setItem(PREFS_KEY, JSON.stringify({ pauseOnMoney: false }));
    act(() => usePrefs.getState().reload());
    const g = base();
    act(() => useGameStore.getState().loadGame({ ...g, research: { ...g.research, queue: ['no_such_tech'], active: [] } }));
    act(() => useGameStore.getState().setSpeed(4));
    for (let i = 0; i < 10; i++) act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().speed).toBe(4);
  });
});

describe('D11: pay-policy lines collapse to one per quarter', () => {
  it('sums the raises and weeks of a quarter into one line at its last week and keeps other lines in order', async () => {
    const { collapsePayPolicy } = await import('./logView');
    const log = [
      { tick: 1, kind: 'info', text: 'Pay policy: 2 raises (+$309/wk).' },
      { tick: 2, kind: 'bad', text: 'Ana (engineer) quit.' },
      { tick: 3, kind: 'info', text: 'Pay policy: 1 raise (+$1.2k/wk).' },
      { tick: 14, kind: 'info', text: 'Pay policy: 4 raises (+$2.0k/wk).' },
    ];
    const out = collapsePayPolicy(log);
    expect(out.map((l) => l.text)).toEqual([
      'Ana (engineer) quit.',
      'Pay policy this quarter: 3 raises in 2 weeks, payroll up $1.5k/wk in all.',
      'Pay policy this quarter: 4 raises in 1 week, payroll up $2k/wk in all.',
    ]);
  });
});
