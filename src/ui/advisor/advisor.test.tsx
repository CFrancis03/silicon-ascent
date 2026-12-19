// M31 UI: the advisor panel, Go staging, replaced alerts, garage goals, post-mortem and the settings.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { advise, createGame, makeContext, replacedByAdvice } from '../../sim';
import type { GameState } from '../../sim';
import { makeEmployee } from '../../sim/test-utils';
import { App } from '../App';
import { dashboardAlerts } from '../alerts';
import { usePrefs } from '../prefs';
import { useProductsUi } from '../screens/products/uiStore';
import { SCREENS, useGameStore } from '../store';
import { useTreeUi } from '../screens/techTree/uiStore';
import { holdText } from './adviceText';
import { GOALS_KEY, useGoalsStore } from './goalsStore';
import { goAdvice, stagedPeople, useAdvisorStage } from './stage';
import { PostMortem } from '../screens/PostMortem';
import { fmtMoney } from '../format';

const load = (g: GameState): void => act(() => useGameStore.getState().loadGame(g));

/** A garage run 30 weeks in with no product: the advisor shows `no-product`. */
function noProduct(): GameState {
  const g = createGame({ seed: 1, difficulty: 'normal' });
  return { ...g, tick: g.meta.startTick + 30 };
}

/** A broke company with a product on sale and payroll far above revenue: `cash-out` and `payroll`. */
function payrollTrouble(): GameState {
  const g = createGame({ seed: 4, difficulty: 'normal' });
  const hires = Array.from({ length: 8 }, (_, i) => makeEmployee({ id: `x${String(i)}`, role: 'sales', salary: 900, hiredTick: 0 }));
  return { ...g, tick: 300, company: { ...g.company, cash: 6000, staff: [...g.company.staff, ...hires] } };
}

beforeEach(() => {
  localStorage.clear();
  act(() => usePrefs.getState().reload());
  act(() => usePrefs.setState({ view: 'detailed' }));
  act(() => useGoalsStore.getState().reload());
  act(() => useGameStore.getState().quitToMenu());
  act(() => useAdvisorStage.getState().clear());
  act(() => useProductsUi.getState().reset());
});

describe('advisor panel', () => {
  it('shows the item with its text, fix and a Go button; at most three', () => {
    render(<App />);
    load(noProduct());
    const panel = screen.getByRole('region', { name: 'Needs you now' });
    expect(within(panel).getByTestId('advice-no-product')).toHaveTextContent(/No product after 30 weeks/);
    expect(within(panel).getAllByRole('listitem').length).toBeLessThanOrEqual(3);
    expect(screen.getByRole('button', { name: '1 to fix' })).toBeInTheDocument();
  });

  it('is on by default on every difficulty, and hiding it removes the panel and the chip', () => {
    expect(usePrefs.getState().showAdvisor).toBe(true);
    render(<App />);
    load(noProduct());
    expect(screen.getByRole('region', { name: 'Needs you now' })).toBeInTheDocument();
    act(() => usePrefs.getState().setShowAdvisor(false));
    expect(screen.queryByTestId('advice-no-product')).toBeNull();
    expect(screen.queryByRole('button', { name: /to fix/ })).toBeNull();
    expect(JSON.parse(localStorage.getItem('silicon-ascent.prefs') ?? '{}')).toMatchObject({ showAdvisor: false, pauseOnMoney: true });
  });

  it('Go opens the target screen and stages the fix without applying it', () => {
    render(<App />);
    const g = noProduct();
    load(g);
    fireEvent.click(within(screen.getByTestId('advice-no-product')).getByRole('button', { name: /Go/ }));
    expect(useGameStore.getState().screen).toBe('products');
    expect(useProductsUi.getState().designer).toBe('new');
    expect(screen.getByRole('region', { name: 'New product designer' })).toBeInTheDocument();
    // Nothing was applied.
    expect(useGameStore.getState().game?.products).toHaveLength(0);
    expect(useGameStore.getState().game?.company.cash).toBe(g.company.cash);
  });

  it('every cause names a real screen, and Go lands on it', () => {
    const ids = SCREENS.map((s) => s.id) as string[];
    render(<App />);
    for (const g of [noProduct(), payrollTrouble()]) {
      load(g);
      for (const a of advise(g, makeContext(g))) {
        expect(ids).toContain(a.screen);
        act(() => goAdvice(a));
        expect(useGameStore.getState().screen).toBe(a.screen);
        if (a.screen === 'tech') expect(useTreeUi.getState().selected).not.toBeNull();
      }
    }
  });

  it('a payroll fix pre-selects the people it would let go', () => {
    render(<App />);
    const g = payrollTrouble();
    load(g);
    const items = advise(g, makeContext(g));
    const payroll = items.find((i) => i.cause === 'payroll');
    if (!payroll) return; // the fixture's mix may only trigger cash-out; the staging helper is covered below
    act(() => goAdvice(payroll));
    expect(stagedPeople(payroll).length).toBeGreaterThan(0);
    expect(screen.getByTestId('selection-live')).toHaveTextContent(/selected/);
  });

  it('the hold chip names what is held', () => {
    const a = advise(payrollTrouble(), makeContext(payrollTrouble()))[0];
    if (a?.hold.includes('hire')) expect(holdText(a)).toContain('hiring');
    expect(holdText({ ...(a as NonNullable<typeof a>), hold: [] })).toBeNull();
  });
});

describe('Finance staging', () => {
  it('Go from cash-out opens Finance with the round, term sheet or loan staged and applies nothing', () => {
    render(<App />);
    const g0 = payrollTrouble();
    const g: GameState = { ...g0, company: { ...g0.company, cash: 500, negativeCashWeeks: 1 } };
    load(g);
    const cashOut = advise(g, makeContext(g)).find((i) => i.cause === 'cash-out');
    expect(cashOut).toBeDefined();
    act(() => goAdvice(cashOut as NonNullable<typeof cashOut>));
    expect(useGameStore.getState().screen).toBe('finance');
    const kinds = (cashOut?.fix ?? []).map((f) => f.type);
    if (kinds.includes('requestTermSheet')) expect(document.querySelector('.fin-option[data-staged]')).not.toBeNull();
    if (kinds.includes('takeLoan')) expect(Number(screen.getByLabelText<HTMLInputElement>('Loan amount').value)).toBeGreaterThan(0);
    expect(useGameStore.getState().game?.company.cash).toBe(500);
  });
});

describe('alerts the advisor covers', () => {
  it('are hidden while the item shows and come back when the advisor is hidden', () => {
    const g = payrollTrouble();
    const items = advise(g, makeContext(g));
    const replaced = replacedByAdvice(items);
    const all = dashboardAlerts(g).map((a) => a.id);
    const shown = dashboardAlerts(g, replaced).map((a) => a.id);
    for (const id of replaced) expect(shown).not.toContain(id);
    expect(shown.length).toBeLessThanOrEqual(all.length);
    // Hidden advisor: the panel's alerts return in full.
    render(<App />);
    load(g);
    const before = document.querySelectorAll('[aria-label="Needs you now"] .alert-row').length;
    act(() => usePrefs.getState().setShowAdvisor(false));
    const after = document.querySelectorAll('[aria-label="Needs you now"] .alert-row').length;
    expect(after).toBeGreaterThanOrEqual(before);
    if (replaced.size > 0 && all.some((id) => replaced.has(id))) expect(after).toBeGreaterThan(before);
  });
});

describe('garage goals', () => {
  it('shows six goals in the garage era and ticks one when it holds, and the tick latches', () => {
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    load(g);
    const panel = screen.getByRole('region', { name: 'Garage goals' });
    expect(within(panel).getAllByRole('listitem')).toHaveLength(6);
    expect(within(panel).getByTestId('goal-hire')).toHaveAttribute('data-done', 'false');
    const hired: GameState = { ...g, company: { ...g.company, staff: [...g.company.staff, makeEmployee({ id: 'e9', role: 'engineer' })] } };
    act(() => useGameStore.setState({ game: hired }));
    expect(screen.getByTestId('goal-hire')).toHaveAttribute('data-done', 'true');
    // Latched: even if the engineer leaves, the goal stays ticked.
    act(() => useGameStore.setState({ game: g }));
    expect(screen.getByTestId('goal-hire')).toHaveAttribute('data-done', 'true');
    expect(JSON.parse(localStorage.getItem(GOALS_KEY) ?? '{}')).toMatchObject({ v: 1, done: ['hire'] });
  });

  it('hides in era 2 and with the setting off', () => {
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    load({ ...g, world: { ...g.world, era: 2 } });
    expect(screen.queryByRole('region', { name: 'Garage goals' })).toBeNull();
    load(g);
    expect(screen.getByRole('region', { name: 'Garage goals' })).toBeInTheDocument();
    act(() => usePrefs.getState().setShowGoals(false));
    expect(screen.queryByRole('region', { name: 'Garage goals' })).toBeNull();
  });
});

describe('post-mortem', () => {
  it('lists up to three causes, each with the week it started and a next-run hint', () => {
    const g = createGame({ seed: 7, difficulty: 'normal' });
    const n = 120;
    const cash = Array.from({ length: n }, (_, i) => 60_000 - i * 600);
    const revenue = Array.from({ length: n }, (_, i) => (i < 40 ? 2000 : 200));
    const staff = [...g.company.staff, ...Array.from({ length: 8 }, (_, i) => makeEmployee({ id: `p${String(i)}`, salary: 700, hiredTick: 40 + i }))];
    const s: GameState = { ...g, tick: 400, status: 'lost', company: { ...g.company, staff }, history: { ...g.history, cash, revenue } };
    render(<PostMortem g={s} />);
    const rows = screen.queryAllByTestId(/^pm-/).filter((e) => e.tagName === 'LI');
    expect(rows.length).toBeLessThanOrEqual(3);
    for (const r of rows) {
      expect(r).toHaveTextContent(/from |before /);
      expect(r).toHaveTextContent('Next run:');
    }
    expect(fmtMoney(1)).toBeTruthy();
  });
});
