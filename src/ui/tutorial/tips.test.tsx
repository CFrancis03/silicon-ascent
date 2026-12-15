// Contextual tips (docs/specs/tutorial.md §5, §10.16-17): triggers, one-time display, settings, queue rules.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, quitRisk } from '../../sim';
import type { Employee, GameState } from '../../sim';
import { App } from '../App';
import { AT_RISK_QUIT_P } from '../screens/people/constants';
import { usePeopleUi } from '../screens/people/peopleStore';
import { useMarketUi } from '../screens/market/uiStore';
import { useProductsUi } from '../screens/products/uiStore';
import { useTreeUi } from '../screens/techTree/uiStore';
import { useGameStore } from '../store';
import { TIPS, TIP_K, tipById } from './tips';
import { TIPS_KEY, useTipsStore } from './tipsStore';
import { useTutorialStore } from './tutorialStore';

const store = () => useGameStore.getState();
const tips = () => useTipsStore.getState();
const queued = (): string[] => tips().queue.map((q) => q.id);

function base(): GameState {
  return createGame({ seed: 11, difficulty: 'normal' });
}

const emp = (over: Partial<Employee> & { id: string }): Employee => ({
  name: over.id, role: 'engineer', isFounder: false, skill: 50, specialty: 'software', salary: 500, morale: 70, burnout: 0, loyalty: 50,
  crunch: false, hiredTick: 0, rampWeeksLeft: 0, leaveWeeksLeft: 0, assignment: { kind: 'company' }, lastSalaryChangeTick: null, ...over,
});

/** The next tick of `g` with some fields replaced. */
const next = (g: GameState, over: Partial<GameState> = {}): GameState => ({ ...g, tick: g.tick + 1, ...over });
const withMove = (g: GameState, kind: string, text = '') => ({
  rivalActivity: { ...g.rivalActivity, moves: [...g.rivalActivity.moves, { tick: g.tick + 1, rivalId: g.rivals[0]?.id ?? 'r', kind: kind as never, text }] },
});

beforeEach(() => {
  localStorage.clear();
  act(() => {
    store().quitToMenu();
    store().setHelp(false);
    useTutorialStore.getState().reset();
    tips().reload();
    usePeopleUi.getState().reset();
    useProductsUi.getState().reset();
    useTreeUi.getState().reset();
    useTreeUi.setState({ view: 'tree' });
    useMarketUi.getState().reset();
  });
});

/** Fire every tip once; returns the id -> [prev, next] pairs used. */
function triggers(): Record<string, { prev: GameState | null; next: GameState }> {
  const g = base();
  const decl = { ...g, products: [{ id: 'p1', name: 'Old Box', stage: 'growth' } as never] };
  const lowStaff = { ...g, company: { ...g.company, staff: [...g.company.staff, emp({ id: 'wobbly', morale: 0, loyalty: 0, burnout: 100 })] } };
  return {
    'price-war': { prev: g, next: next(g, withMove(g, 'priceWar')) },
    'term-sheet': { prev: g, next: next(g, { finance: { ...g.finance, termSheet: {} as never } }) },
    'era-change': { prev: g, next: next(g, { world: { ...g.world, era: g.world.era + 1 } }) },
    'quit-risk': { prev: g, next: lowStaff },
    capacity: { prev: g, next: { ...g, market: { ...g.market, capacity: { ...g.market.capacity, sales: { cap: 10, inHouse: 10, contract: 0, limit: 0, fee: 0, load: 100, fill: 0.1 } } } } },
    'rival-copy': { prev: g, next: next(g, withMove(g, 'copy', 'Rival is copying your Garage Kit.')) },
    poached: { prev: g, next: next(g, withMove(g, 'poach')) },
    decline: { prev: decl, next: next(decl, { products: [{ id: 'p1', name: 'Old Box', stage: 'decline' } as never] }) },
    'tech-debt': { prev: g, next: { ...g, company: { ...g.company, debtRatio: 0.6 } } },
    runway: { prev: g, next: next(g, { company: { ...g.company, negativeCashWeeks: 1 } }) },
    doctrine: { prev: g, next: { ...g, tick: g.tick + TIP_K.doctrineMinWeeks } },
    board: { prev: g, next: { ...g, finance: { ...g.finance, boardPressure: 60 } } },
  };
}

describe('tip triggers', () => {
  it('the fixture knows every tip', () => {
    expect(Object.keys(triggers()).sort()).toEqual(TIPS.map((t) => t.id).sort());
    const w = triggers()['quit-risk']?.next as GameState;
    expect(quitRisk(w).employees[0]?.pQuit ?? 0).toBeGreaterThanOrEqual(AT_RISK_QUIT_P);
  });

  it.each(TIPS.map((t) => [t.id]))('%s fires once on a constructed state change, with filled copy', (id) => {
    const t = triggers()[id];
    if (!t) throw new Error('no fixture');
    act(() => tips().observe(t.prev, t.next));
    expect(queued()).toContain(id);
    const text = tips().queue.find((q) => q.id === id)?.text ?? '';
    expect(text).not.toMatch(/[{}]/);
    expect(text.split(/\s+/).length).toBeLessThanOrEqual(45);
    // Observing the same change again does not queue it twice.
    act(() => tips().observe(t.prev, t.next));
    expect(queued().filter((x) => x === id)).toHaveLength(1);
  });

  it('level tips need a prior observe in the same run: not on a load, another run or a new game on the same seed', () => {
    for (const id of ['quit-risk', 'capacity', 'tech-debt', 'doctrine', 'board']) {
      const t = triggers()[id] as { prev: GameState; next: GameState };
      act(() => tips().observe(null, t.next));
      expect(queued(), `${id} after load`).not.toContain(id);
      act(() => tips().observe({ ...t.prev, seed: t.prev.seed + 1 }, t.next));
      expect(queued(), `${id} other run`).not.toContain(id);
      // A new game or load between the two states is a new run even on the same seed.
      act(() => store().loadGame(t.prev));
      act(() => tips().observe(t.prev, t.next));
      expect(queued(), `${id} same seed, new game`).toContain(id);
      act(() => tips().reload());
    }
  });

  it('loading another game on the same seed while one is open fires no level tip', () => {
    const t = triggers()['board'] as { prev: GameState; next: GameState };
    act(() => store().loadGame(t.prev));
    act(() => tips().reload());
    act(() => store().loadGame(t.next));
    expect(queued()).not.toContain('board');
    act(() => useGameStore.setState({ game: { ...t.next, tick: t.next.tick + 1 } }));
    expect(queued()).toContain('board');
  });

  it('the doctrine tip waits for a few bought techs or 26 weeks', () => {
    const g = base();
    act(() => store().loadGame(g));
    const later = (over: Partial<GameState>) => ({ ...g, tick: g.tick + 1, ...over });
    act(() => tips().observe(g, later({})));
    expect(queued()).not.toContain('doctrine');
    act(() => tips().observe(g, later({ tick: g.tick + TIP_K.doctrineMinWeeks - 1 })));
    expect(queued()).not.toContain('doctrine');
    const bought = Object.fromEntries(Array.from({ length: TIP_K.doctrineMinTechs }, (_, i) => [`t${String(i)}`, g.meta.startTick + 5 + i]));
    act(() => tips().observe(g, later({ research: { ...g.research, owned: { ...g.research.owned, ...bought } } })));
    expect(queued()).toContain('doctrine');
  });

  it('Escape dismisses the tip that is in the way (L25)', () => {
    render(<App />);
    act(() => store().loadGame(base()));
    act(() => useTipsStore.setState({ queue: [{ id: 'unit-test-tip', text: 'A tip', tick: 0 }] }));
    expect(queued()).toEqual(['unit-test-tip']);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(queued()).toEqual([]);
    expect(tips().seen).toContain('unit-test-tip');
  });

  it('reset clears the stored key', () => {
    act(() => tips().markSeen('board'));
    expect(localStorage.getItem(TIPS_KEY)).not.toBeNull();
    act(() => tips().reset());
    expect(localStorage.getItem(TIPS_KEY)).toBeNull();
    expect(tips().seen).toEqual([]);
  });

  it('copy matches the spec for a filled example', () => {
    const t = triggers()['era-change'] as { prev: GameState; next: GameState };
    act(() => tips().observe(t.prev, t.next));
    expect(tips().queue.find((q) => q.id === 'era-change')?.text).toBe(
      'Personal Computer has begun. Segment sizes jumped and buyers want new things. Older parts lose appeal. Look for openings on the Market screen.',
    );
  });

  it('edge tips never fire on the first state after a load, in another run, or across a jump in time', () => {
    for (const id of ['price-war', 'term-sheet', 'era-change', 'rival-copy', 'poached', 'decline', 'runway']) {
      const t = triggers()[id] as { prev: GameState; next: GameState };
      act(() => tips().observe(null, t.next));
      expect(queued(), `${id} after load`).not.toContain(id);
      act(() => tips().observe({ ...t.prev, seed: t.prev.seed + 1 }, t.next));
      expect(queued(), `${id} other run`).not.toContain(id);
      act(() => tips().observe({ ...t.prev, tick: t.prev.tick - 20 }, t.next));
      expect(queued(), `${id} time jump`).not.toContain(id);
    }
  });

  it('a price war needs a move newer than the previous tick', () => {
    const g = base();
    const old = { rivalActivity: { ...g.rivalActivity, moves: [{ tick: g.tick, rivalId: 'x', kind: 'priceWar' as const, text: '' }] } };
    act(() => tips().observe(g, next(g, old)));
    expect(queued()).not.toContain('price-war');
  });

  it('runway only fires when the tone leaves ok', () => {
    const g = base();
    act(() => tips().observe({ ...g, company: { ...g.company, negativeCashWeeks: 1 } }, next(g, { company: { ...g.company, negativeCashWeeks: 2 } })));
    expect(queued()).not.toContain('runway');
  });

  it('Show me goes to the noted screen and applies the noted state', () => {
    const g = base();
    act(() => store().loadGame(g));
    tipById('price-war')?.show(g);
    expect(store().screen).toBe('market');
    tipById('quit-risk')?.show(g);
    expect(store().screen).toBe('people');
    expect(usePeopleUi.getState().filters).toEqual(['risk']);
    tipById('capacity')?.show(g);
    expect(useMarketUi.getState().tab).toBe('capacity');
    tipById('doctrine')?.show(g);
    expect(store().screen).toBe('tech');
    expect(useTreeUi.getState().search).toBe('doctrine');
    tipById('decline')?.show({ ...g, products: [{ ...g.products[0], id: 'p9', stage: 'decline' } as never] });
    expect(store().screen).toBe('products');
    expect(useProductsUi.getState().selected).toBe('p9');
    for (const [id, screenId] of [['term-sheet', 'finance'], ['tech-debt', 'finance'], ['board', 'finance'], ['runway', 'finance'], ['rival-copy', 'rivals'], ['poached', 'people'], ['era-change', 'market']] as const) {
      tipById(id)?.show(g);
      expect(store().screen, id).toBe(screenId);
    }
  });
});

describe('tip display', () => {
  // Kept out of the way of these tests: the garage era already has a doctrine to take.
  beforeEach(() => {
    act(() => tips().markSeen('doctrine'));
  });

  function seeTip(id: string): void {
    const t = triggers()[id] as { prev: GameState | null; next: GameState };
    act(() => store().loadGame(t.prev ?? t.next));
    act(() => tips().observe(t.prev, t.next));
    // The shown game is the state the tip fired on, so level conditions keep holding.
    act(() => useGameStore.setState({ game: t.next }));
  }

  it('shows a card with the copy, and Got it marks it seen for good (reload, new run)', () => {
    render(<App />);
    seeTip('tech-debt');
    const card = screen.getByRole('status', { name: 'Tip' });
    expect(card).toHaveTextContent('Tech debt is piling up. It slows development and lowers quality and morale. Set a paydown share on Finance.');
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('status', { name: 'Tip' })).toBeNull();
    expect((JSON.parse(localStorage.getItem(TIPS_KEY) ?? '{}') as { seen: string[] }).seen).toContain('tech-debt');
    act(() => tips().reload());
    seeTip('tech-debt');
    expect(queued()).not.toContain('tech-debt');
    act(() => store().loadGame(createGame({ seed: 77, difficulty: 'normal' })));
    seeTip('tech-debt');
    expect(queued()).not.toContain('tech-debt');
  });

  it('Show me navigates and marks it seen', () => {
    render(<App />);
    seeTip('runway');
    fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
    expect(store().screen).toBe('finance');
    expect(tips().seen).toContain('runway');
    expect(screen.queryByRole('status', { name: 'Tip' })).toBeNull();
  });

  it('Don\'t show tips stops every tip; the Help checkbox turns them back on; Reset tips clears seen', () => {
    render(<App />);
    seeTip('tech-debt');
    fireEvent.click(screen.getByRole('button', { name: "Don't show tips" }));
    expect(tips()).toMatchObject({ enabled: false });
    expect(tips().seen).toContain('tech-debt');
    seeTip('board');
    expect(queued()).toEqual([]);
    fireEvent.keyDown(window, { key: '?' });
    fireEvent.click(screen.getByRole('tab', { name: 'Tutorial' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show tips' }));
    expect(tips().enabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Reset tips' }));
    expect(tips().seen).toContain('tech-debt');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm: Reset tips' }));
    expect(tips().seen).toEqual([]);
  });

  it('one tip at a time: the next waits for the first', () => {
    render(<App />);
    const g = base();
    act(() => store().loadGame(g));
    act(() => tips().observe(g, { ...g, company: { ...g.company, debtRatio: 0.9 }, finance: { ...g.finance, boardPressure: 90 } }));
    expect(screen.getAllByRole('status', { name: 'Tip' })).toHaveLength(1);
    const first = queued()[0] as string;
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(queued()).not.toContain(first);
    expect(screen.getByRole('status', { name: 'Tip' })).toBeInTheDocument();
  });

  it('is hidden while an event is pending or Help is open, and returns after', () => {
    render(<App />);
    seeTip('tech-debt');
    expect(screen.getByRole('status', { name: 'Tip' })).toBeInTheDocument();
    const g = store().game as GameState;
    act(() => useGameStore.setState({ game: { ...g, events: { ...g.events, pending: { eventId: 'x', since: 0 } as never } } }));
    expect(screen.queryByRole('status', { name: 'Tip' })).toBeNull();
    act(() => useGameStore.setState({ game: g }));
    expect(screen.getByRole('status', { name: 'Tip' })).toBeInTheDocument();
    act(() => store().setHelp(true));
    expect(screen.queryByRole('status', { name: 'Tip' })).toBeNull();
    act(() => store().setHelp(false));
    expect(screen.getByRole('status', { name: 'Tip' })).toBeInTheDocument();
  });

  it('a tip still on screen at reload is shown again, not seen', () => {
    seeTip('tech-debt');
    act(() => tips().reload());
    expect(tips().seen).not.toContain('tech-debt');
    seeTip('tech-debt');
    expect(queued()).toContain('tech-debt');
  });
});

describe('tips and chapters', () => {
  beforeEach(() => {
    act(() => tips().markSeen('doctrine'));
  });

  it('do not show during an active chapter; an edge tip queued meanwhile shows after it ends, if within 13 weeks', () => {
    render(<App />);
    const g = base();
    act(() => store().loadGame(g));
    act(() => useTutorialStore.getState().begin(1));
    const n = next(g, withMove(g, 'poach'));
    act(() => useGameStore.setState({ game: g }));
    act(() => tips().observe(g, n));
    act(() => useGameStore.setState({ game: n }));
    expect(queued()).toContain('poached');
    expect(screen.queryByRole('status', { name: 'Tip' })).toBeNull();
    act(() => useTutorialStore.getState().skipChapter());
    expect(screen.getByRole('status', { name: 'Tip' })).toHaveTextContent('hired away one of your people');
  });

  it('an edge tip expires after 13 weeks in the queue', () => {
    const g = base();
    act(() => tips().observe(g, next(g, withMove(g, 'poach'))));
    expect(queued()).toContain('poached');
    const later = { ...g, tick: g.tick + 1 + TIP_K.expiryWeeks + 1 };
    act(() => tips().observe({ ...later, tick: later.tick - 1 }, later));
    expect(queued()).not.toContain('poached');
    expect(tips().seen).not.toContain('poached');
  });

  it('keeps a queue of at most three, dropping the oldest unseen', () => {
    const g = base();
    const all = {
      ...g,
      company: { ...g.company, debtRatio: 0.9, staff: [...g.company.staff, emp({ id: 'wobbly', morale: 0, loyalty: 0, burnout: 100 })] },
      finance: { ...g.finance, boardPressure: 90 },
      market: { ...g.market, capacity: { ...g.market.capacity, sales: { cap: 10, inHouse: 10, contract: 0, limit: 0, fee: 0, load: 100, fill: 0.1 } } },
    };
    act(() => tips().observe(g, all));
    expect(tips().queue.length).toBeLessThanOrEqual(TIP_K.queueMax);
    expect(tips().queue).toHaveLength(3);
    // The dropped tips stay unseen (only the doctrine tip from beforeEach is marked).
    expect(tips().seen).toEqual(['doctrine']);
  });
});
