// M39 D UI: the fast-follow countdown on the product card and detail, and announced entrants in the designer's RIVALS
// column. Display only; it must agree with the Dashboard alerts (src/sim/followAlerts.ts).
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../data/balance';
import { createGame, makeContext, step } from '../sim';
import type { GameState, ProductDesign } from '../sim';
import { followAlerts } from '../sim/followAlerts';
import { makeRival, makeRivalProduct } from '../sim/test-utils';
import { followEntrants, followNotices } from './followNotice';
import { Products } from './screens/products/Products';
import { useProductsUi } from './screens/products/uiStore';
import { useGameStore } from './store';

const DESIGN: ProductDesign = {
  name: 'Garage Kit',
  categoryId: 'kit_computer',
  componentIds: ['cpu_8bit', 'mem_sram_4k'],
  qualityTarget: 50,
  price: 600,
  businessModel: 'oneTime',
  targetSegmentId: 'hobbyist',
  marketingBudget: 0,
  platformId: null,
  devMode: 'normal',
};

function launched(): GameState {
  const g = createGame({ seed: 3, difficulty: 'normal' });
  const ctx = makeContext(g);
  let s = step(g, [{ type: 'designProduct', design: DESIGN, team: ['emp-1'] }], ctx);
  for (let i = 0; i < 40; i++) s = step(s, [], ctx);
  return { ...s, rivals: [] };
}

const BASE = launched();
const ID = BASE.products[0]?.id as string;

function threatened(weeksLeft: number, over: { followLocked?: boolean; status?: 'live' | 'development' } = {}): GameState {
  const entry = makeRivalProduct({ id: 'e1', name: 'Ditto Kit', categoryId: 'kit_computer', status: over.status ?? 'development', readyTick: BASE.tick + weeksLeft, followOf: ID, followLocked: over.followLocked ?? false });
  return { ...BASE, rivals: [makeRival('r1', [entry], { name: 'Ditto Digital' })] };
}

const eyed = (uncontestedWeeks: number): GameState => ({ ...BASE, products: BASE.products.map((p) => ({ ...p, uncontestedWeeks })) });

function load(g: GameState): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    useProductsUi.getState().reset();
  });
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('follow notices', () => {
  it('counts down an announced follower until it ships', () => {
    expect(followNotices(threatened(19)).get(ID)).toEqual({ kind: 'incoming', rival: 'Ditto Digital', entry: 'Ditto Kit', weeks: 19, locked: false });
    expect(followNotices(threatened(0)).get(ID)?.weeks).toBe(1);
    expect(followNotices(threatened(5, { status: 'live' })).size).toBe(0);
    expect(followEntrants(threatened(19), 'kit_computer')).toEqual([{ rival: 'Ditto Digital', entry: 'Ditto Kit', weeks: 19 }]);
    expect(followEntrants(threatened(19), 'game')).toEqual([]);
  });

  it('shows eyeing over the same window as the Dashboard alert', () => {
    const F = BALANCE.rivals.follow.weeks;
    for (let n = 0; n <= F; n++) {
      const alerted = followAlerts(eyed(n)).some((a) => a.id === 'rival-eyeing');
      expect(followNotices(eyed(n)).has(ID), `uncontested ${String(n)}`).toBe(alerted);
    }
    expect(followNotices(eyed(F - ALERTS.follow.eyeWeeks)).get(ID)?.weeks).toBe(ALERTS.follow.eyeWeeks);
  });
});

describe('follow countdown on screen', () => {
  it('shows on the product row and detail', () => {
    load(threatened(19, { followLocked: true }));
    render(<Products />);
    const list = screen.getByRole('region', { name: 'Product list' });
    expect(within(list).getByTestId('follow-row')).toHaveTextContent('Ditto Digital ships in ~19 wk');
    fireEvent.click(within(list).getByText('Garage Kit'));
    expect(screen.getByTestId('follow-notice')).toHaveTextContent('Ditto Digital ships a rival in ~19 weeks. You locked the channel.');
  });

  it('warns when rivals are eyeing, and shows nothing otherwise', () => {
    load(eyed(BALANCE.rivals.follow.weeks - 1));
    const view = render(<Products />);
    expect(screen.getByTestId('follow-row')).toHaveTextContent('Rivals eyeing: 1 wk');
    view.unmount();
    load(BASE);
    render(<Products />);
    expect(screen.queryByTestId('follow-row')).toBeNull();
  });

  it('counts the announced entrant in the designer RIVALS column', () => {
    load(threatened(19));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    const table = screen.getByRole('table', { name: 'Attractiveness by segment' });
    expect(within(table).getAllByText('+1 soon').length).toBeGreaterThan(0);
    expect(screen.getByTestId('designer-entrants')).toHaveTextContent('Announced: Ditto Digital enters in ~19 weeks.');
  });
});
