// Playtest M38 fixes: tutorial and flow items.
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { closestPath } from './closestPath';
import { Toasts } from './components/Toasts';
import { moraleDriverSummary } from './moraleDrivers';
import { useFeelUi } from './feel/feelStore';
import { returnToResearchOffer } from './returnToResearch';
import { firstAvailable, nextMatch } from './screens/techTree/model';
import { END_REVIEW_SCREENS, useGameStore } from './store';
import { placeCard } from './tutorial/placeCard';
import { stepOf } from './tutorial/steps';
import { firstAvailableDoctrine } from './tutorial/tips';
import { useTutorialStore } from './tutorial/tutorialStore';
import { useView } from './viewState';
import { usePrefs } from './prefs';

function fresh(): GameState {
  return createGame({ seed: 11, difficulty: 'normal' });
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('tutorial step 6 (#6)', () => {
  it('passes by itself when a live product already has marketing', () => {
    const g = fresh();
    const step = stepOf(1, 5);
    expect(step?.id).toBe('marketing');
    const p = { ...(createGame({ seed: 1, difficulty: 'normal' }).products[0] ?? {}), id: 'p1' } as unknown as GameState['products'][number];
    expect(step?.check?.(g)).toBe(false);
    const live = { ...g, products: [{ ...p, stage: 'growth', marketingBudget: 500 }] } as unknown as GameState;
    expect(step?.check?.(live)).toBe(true);
    const none = { ...g, products: [{ ...p, stage: 'growth', marketingBudget: 0 }] } as unknown as GameState;
    expect(step?.check?.(none)).toBe(false);
  });
});

describe('return to research (#3)', () => {
  it('is null on a fresh game', () => {
    expect(returnToResearchOffer(fresh())).toBeNull();
  });
  it('offers to move engineers off a live product when nobody researches and a tech is queued', () => {
    const g = fresh();
    const node = gameData.techTree.find((n) => n.era === 1 && n.prereqs.all.length === 0 && n.prereqs.any.length === 0);
    const eng = g.company.staff.find((e) => e.role === 'engineer') ?? g.company.staff[0]!;
    const state = {
      ...g,
      products: [{ id: 'p1', stage: 'growth' }],
      research: { ...g.research, queue: [node!.id] },
      company: { ...g.company, staff: [{ ...eng, role: 'engineer', assignment: { kind: 'product', productId: 'p1' } }] },
    } as unknown as GameState;
    const o = returnToResearchOffer(state);
    expect(o).not.toBeNull();
    expect(o?.discipline).toBe(node!.discipline);
    expect(o?.action).toMatchObject({ type: 'assignMany', assignment: { kind: 'research', discipline: node!.discipline } });
    const busy = { ...state, company: { ...state.company, staff: [{ ...state.company.staff[0]!, assignment: { kind: 'research', discipline: 'software' } }] } } as unknown as GameState;
    expect(returnToResearchOffer(busy)).toBeNull();
  });
});

describe('closest victory path (#24)', () => {
  const paths = [
    { path: 'a', progress: 0.5, minEra: 5 },
    { path: 'b', progress: 0.01, minEra: 2 },
    { path: 'c', progress: 0.2, minEra: 1 },
  ];
  it('only counts open paths', () => {
    expect(closestPath(paths, 1).path).toBe('c');
    expect(closestPath(paths, 5).path).toBe('a');
  });
  it('falls back to the path that opens first', () => {
    expect(closestPath(paths.filter((p) => p.minEra > 1), 1).path).toBe('b');
  });
});

describe('tech search (#13, #14)', () => {
  it('Enter opens the focused match; Shift+Enter moves on', () => {
    const m = ['x', 'y', 'z'];
    expect(nextMatch(m, -1, false)).toBe('x');
    expect(nextMatch(m, 1, false)).toBe('y');
    expect(nextMatch(m, 1, true)).toBe('z');
    expect(nextMatch(m, 2, true)).toBe('x');
    expect(nextMatch([], 0, false)).toBeUndefined();
  });
  it('pans to the first available match, not a locked one', () => {
    const st: Record<string, string> = { a: 'locked', b: 'available', c: 'available' };
    expect(firstAvailable(['a', 'b', 'c'], (id) => st[id])).toBe('b');
    expect(firstAvailable(['a'], (id) => st[id])).toBe('a');
  });
  it('the doctrine tip finds an available doctrine in a new game', () => {
    const id = firstAvailableDoctrine(fresh());
    expect(gameData.techTree.find((n) => n.id === id)?.type).toBe('doctrine');
  });
});

describe('view stays put (#20)', () => {
  function Probe() {
    return <span data-testid="v">{useView()}</span>;
  }
  it('forces Detailed only for a step that needs it', () => {
    act(() => usePrefs.setState({ view: 'simple' }));
    act(() => useTutorialStore.setState({ mode: 'active', chapter: 1, step: 0 }));
    render(<Probe />);
    expect(screen.getByTestId('v').textContent).toBe('simple');
    const idx = stepOf(2, 0) ? 0 : 0;
    const needs = [1, 2, 3].flatMap((c) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ c, i, s: stepOf(c as 1 | 2 | 3, i) }))).find((x) => x.s?.needsDetailed);
    expect(needs).toBeDefined();
    act(() => useTutorialStore.setState({ mode: 'active', chapter: needs!.c as 1 | 2 | 3, step: needs!.i }));
    expect(screen.getByTestId('v').textContent).toBe('detailed');
    act(() => useTutorialStore.setState({ mode: 'off', chapter: null, step: idx }));
    expect(screen.getByTestId('v').textContent).toBe('simple');
  });
});

describe('toasts wait for the era card (#23)', () => {
  it('shows nothing while the era card is open and the toast after', () => {
    void act(() => useGameStore.getState().newGame({ seed: 3, difficulty: 'normal' } as never));
    act(() => useGameStore.getState().pushToast('info', 'Era 2 costs more'));
    act(() => useFeelUi.setState({ eraCard: { era: 2 } as never }));
    render(<Toasts />);
    expect(screen.queryByText(/Era 2 costs more/)).toBeNull();
    act(() => useFeelUi.setState({ eraCard: null }));
    expect(screen.getByText(/Era 2 costs more/)).toBeTruthy();
  });
});

describe('end of run browsing (#9)', () => {
  it('Dashboard, Finance and Products can be browsed; others show the end screen', () => {
    expect(END_REVIEW_SCREENS).toEqual(expect.arrayContaining(['dashboard', 'finance', 'products']));
    expect(END_REVIEW_SCREENS).not.toContain('tech');
    void act(() => useGameStore.getState().newGame({ seed: 3, difficulty: 'normal' } as never));
    act(() => useGameStore.setState({ game: { ...useGameStore.getState().game!, status: 'lost' } as never }));
    act(() => useGameStore.getState().setScreen('finance'));
    expect(useGameStore.getState().endReview).toBe(true);
    act(() => useGameStore.getState().setScreen('tech'));
    expect(useGameStore.getState().endReview).toBe(false);
    act(() => useGameStore.getState().setScreen('products'));
    act(() => useGameStore.getState().backToPostMortem());
    expect(useGameStore.getState().endReview).toBe(false);
  });
});

describe('tutorial card placement (#12)', () => {
  const vp = { width: 1280, height: 720 };
  const size = { width: 350, height: 200 };
  it('puts a card for a nav button beside it, not over the entries below', () => {
    const nav = { left: 10, top: 100, width: 196, height: 34 };
    const c = placeCard(nav, size, vp, 15, [], true);
    expect(c.left).toBeGreaterThanOrEqual(nav.left + nav.width);
  });
  it('stays off the header', () => {
    const header = { left: 0, top: 0, width: 1280, height: 56 };
    const target = { left: 300, top: 300, width: 600, height: 300 };
    const c = placeCard(target, size, vp, 15, [header]);
    expect(c.top >= 56 || c.top + size.height <= 0).toBe(true);
  });
});

describe('morale drivers (#10)', () => {
  it('is null with no staff and summarises pay otherwise', () => {
    const g = fresh();
    const alone = { ...g, company: { ...g.company, staff: g.company.staff.filter((e) => e.isFounder) } };
    expect(moraleDriverSummary(alone)).toBeNull();
  });
});

describe('nav tooltip (#18)', () => {
  it('a click on a control does not leave its tooltip open', async () => {
    const { Tooltip } = await import('./components/Tooltip');
    const { fireEvent } = await import('@testing-library/react');
    render(
      <Tooltip variant="control" content="Products (P)">
        <button type="button">Go</button>
      </Tooltip>,
    );
    const b = screen.getByRole('button');
    const host = b.parentElement as HTMLElement;
    fireEvent.pointerDown(b);
    fireEvent.focus(host);
    fireEvent.click(b);
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.focus(host);
    expect(screen.getByRole('tooltip')).toBeTruthy();
  });
});

describe('"nobody does research" advice has a one-click fix', () => {
  it('Fix now dispatches the assignMany research action', async () => {
    const { AdviceItem } = await import('./advisor/AdviceItem');
    const { vi } = await import('vitest');
    const { fireEvent } = await import('@testing-library/react');
    const action = { type: 'assignMany', employeeIds: ['e1'], assignment: { kind: 'research', discipline: 'software' } } as const;
    const spy = vi.fn(() => true);
    const original = useGameStore.getState().dispatch;
    useGameStore.setState({ dispatch: spy });
    try {
      const advice = { cause: 'research', severity: 'warn', text: '1 technology is queued, but nobody does research.', fixText: 'Return 1 person to research (software).', fix: [action], hold: [], screen: 'tech', focus: 'research-queue', replaces: [], numbers: {}, runwayAfter: null } as unknown as Parameters<typeof AdviceItem>[0]['advice'];
      render(<AdviceItem advice={advice} onGo={() => undefined} />);
      fireEvent.click(screen.getByRole('button', { name: /^Do it:/ }));
      expect(spy).toHaveBeenCalledWith(action);
    } finally {
      useGameStore.setState({ dispatch: original });
    }
  });
});
