import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { createGame, makeContext, pendingOffers, rivalList, step } from '../../sim';
import type { GameState } from '../../sim';
import { App } from '../App';
import { rivalProductLabel } from './products/labels';
import { diffOrder, snapshotOf } from './rivalMoves';
import { useRivalsUi } from './rivalsUi';
import { useGameStore } from '../store';

function load(g: GameState): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    useGameStore.getState().setScreen('rivals');
  });
}

beforeEach(() => {
  localStorage.clear();
  useRivalsUi.setState({ sort: 'threat', seen: null, markers: {}, lastPoach: null, selected: null });
  act(() => useGameStore.getState().quitToMenu());
});

describe('rivals screen', () => {
  it('lists the rivals of a new game', () => {
    const g = createGame({ seed: 5, difficulty: 'normal' });
    render(<App />);
    load(g);
    const list = screen.getByRole('list', { name: 'Rival companies' });
    expect(within(list).getAllByRole('listitem').length).toBe(g.rivals.length);
    expect(within(list).getByText(g.rivals[0]?.name ?? '')).toBeInTheDocument();
  });

  it('labels rival product figures in words and spells out the history counts', () => {
    const g = createGame({ seed: 5, difficulty: 'normal' });
    const ctx = makeContext(g);
    let s = g;
    for (let i = 0; i < 200; i++) s = step(s, [], ctx);
    render(<App />);
    load(s);
    const products = screen.getByLabelText('Rival products');
    expect(products.textContent).toMatch(/Price .* · Quality \d+ · Share /);
    expect(products.textContent).not.toMatch(/\| Q\d/);
    expect(screen.getByText(/history: \d+ price wars?, \d+ patent suits?, \d+ staff poach(es)?/)).toBeInTheDocument();
  });

  it('shows moves in the detail panel after ~200 weeks', () => {
    const g = createGame({ seed: 5, difficulty: 'normal' });
    const ctx = makeContext(g);
    let s = g;
    for (let i = 0; i < 200; i++) s = step(s, [], ctx);
    expect(s.rivalActivity.moves.length).toBeGreaterThan(0);
    render(<App />);
    load(s);
    const id = s.rivalActivity.moves[0]?.rivalId;
    const name = s.rivals.find((r) => r.id === id)?.name ?? '';
    fireEvent.click(within(screen.getByRole('list', { name: 'Rival companies' })).getByText(name).closest('button') as HTMLElement);
    const detail = screen.getByLabelText(`${name} detail`);
    expect(within(detail).getByLabelText('Recent moves').querySelectorAll('li').length).toBeGreaterThan(0);
  });
});

describe('pending offers', () => {
  it('renders, pauses, and clears when a choice is dispatched', () => {
    const g = createGame({ seed: 5, difficulty: 'normal' });
    const rival = g.rivals[0];
    const withOffer: GameState = {
      ...g,
      // Rival offers are event instances on the events queue; this one is the pending event.
      events: {
        ...g.events,
        pending: {
          id: 'offer-1',
          eventId: 'rival_acquisition_offer',
          params: { rivalId: rival?.id ?? '', employeeId: null, productId: null, amount: 1_000_000 },
          queuedTick: g.tick,
          expiresTick: null,
          firedTick: g.tick,
          autoResolveTick: g.tick + 4,
          major: true,
        },
      },
    };
    render(<App />);
    load(withOffer);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    act(() => useGameStore.getState().setSpeed(1));
    expect(useGameStore.getState().speed).toBe(0);
    const choices = pendingOffers(withOffer)[0]?.choices ?? [];
    const pick = choices.find((c) => c.available && /decline|reject|no/i.test(c.label)) ?? choices.find((c) => c.available);
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: pick?.label ?? '' }));
    expect(useGameStore.getState().game?.events.pending).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('rivalProductLabel', () => {
  it('does not repeat the category when the name already contains it', () => {
    expect(rivalProductLabel({ name: 'Ironclad Kit Computer', categoryName: 'Kit Computer', segmentName: 'Hobbyists' })).toBe('Ironclad Kit Computer (Hobbyists)');
    expect(rivalProductLabel({ name: 'Zeta One', categoryName: 'Console', segmentName: 'Home' })).toBe('Zeta One (Console, Home)');
  });
});

describe('rivals clarity (M23)', () => {
  function midGame(): GameState {
    const g = createGame({ seed: 5, difficulty: 'normal' });
    const ctx = makeContext(g);
    let s = g;
    for (let i = 0; i < 150; i++) s = step(s, [], ctx);
    return s;
  }

  it('explains the threat order, shows your value and a value breakdown tooltip', () => {
    const s = midGame();
    render(<App />);
    load(s);
    expect(screen.getByTestId('rivals-sort-note').textContent).toMatch(/Sorted by threat/);
    expect(screen.getByTestId('rivals-value-note').textContent).toMatch(/multiple of yearly revenue plus cash/);
    expect(screen.getByLabelText('Your company value')).toBeInTheDocument();
  });

  it('sort control re-orders the list and persists the choice', () => {
    const s = midGame();
    render(<App />);
    load(s);
    fireEvent.change(screen.getByLabelText('Sort rivals by'), { target: { value: 'name' } });
    const names = within(screen.getByRole('list', { name: 'Rival companies' })).getAllByRole('listitem').map((li) => li.querySelector('strong')?.textContent ?? '');
    const active = rivalList(s).filter((r) => r.status === 'active').map((r) => r.name).sort();
    expect(names.slice(0, active.length)).toEqual(active);
    expect(localStorage.getItem('silicon-ascent.rivals.sort')).toBe('name');
    expect(screen.getByTestId('rivals-sort-note').textContent).toMatch(/Sorted by name/);
  });

  it('poach panel previews the grudge and threat change, and the row that jumps shows why', () => {
    const s0 = midGame();
    const order = rivalList(s0).filter((r) => r.status === 'active');
    const top = order[0];
    const second = order[1];
    expect(top && second).toBeTruthy();
    // Put the runner-up just under the leader so one poach (+grudge) overtakes it.
    const gap = ((top?.threat.score ?? 0) - 0.01 - (second?.threat.score ?? 0)) / BALANCE.rivals.threat.grudgeWeight * BALANCE.rivals.grudgeRef;
    const s: GameState = {
      ...s0,
      company: { ...s0.company, cash: s0.company.cash + 1e9 },
      rivals: s0.rivals.map((r) => (r.id === second?.id ? { ...r, grudge: r.grudge + gap, cooldownUntil: { ...r.cooldownUntil, playerPoach: 0 } } : r)),
    };
    render(<App />);
    load(s);
    fireEvent.click(within(screen.getByRole('list', { name: 'Rival companies' })).getByText(second?.name ?? '').closest('button') as HTMLElement);
    const pv = screen.getByTestId('poach-preview');
    expect(pv.textContent).toMatch(new RegExp(`Grudge \\+${String(BALANCE.rivals.grudge.poach)}`));
    expect(pv.textContent).toMatch(/Threat score \d\.\d\d to \d\.\d\d/);
    expect(pv.textContent).toMatch(/threat rank #2 to #1/);
    fireEvent.click(screen.getByRole('button', { name: 'Poach engineer' }));
    expect(within(screen.getByRole('group', { name: 'Confirm Poach engineer' })).getByText(/Grudge \+/)).toBeInTheDocument();
    const confirm = within(screen.getByRole('group', { name: 'Confirm Poach engineer' })).getAllByRole('button')[0] as HTMLElement;
    fireEvent.click(confirm);
    const row = within(screen.getByRole('list', { name: 'Rival companies' })).getAllByRole('listitem')[0] as HTMLElement;
    expect(row.textContent).toContain(second?.name ?? '');
    expect(row.textContent).toMatch(/moved up: threat \+0\.\d\d from grudge \(you poached their staff\)/);
  });
});

describe('diffOrder', () => {
  it('marks only rows whose position changed and names the main threat part', () => {
    const s = createGame({ seed: 5, difficulty: 'normal' });
    const list = rivalList(s).filter((r) => r.status === 'active');
    const seen = snapshotOf(list, 'threat', 1);
    expect(Object.keys(diffOrder(seen, list, 'threat', 2, {}, null))).toHaveLength(0);
    const a = list[0];
    const b = list[1];
    if (!a || !b) throw new Error('need two rivals');
    const swapped = [{ ...b, threat: { ...b.threat, grudge: b.threat.grudge + 1, score: a.threat.score + 1 } }, a, ...list.slice(2)];
    const m = diffOrder(seen, swapped, 'threat', 2, {}, null);
    expect(m[b.id]?.dir).toBe('up');
    expect(m[b.id]?.cause).toMatch(/threat \+1\.00 from grudge/);
    expect(m[a.id]?.dir).toBe('down');
    expect(m[a.id]?.cause).toMatch(/overtaken by/);
    // Expires after the marker window.
    expect(Object.keys(diffOrder(snapshotOf(swapped, 'threat', 2), swapped, 'threat', 99, m, null))).toHaveLength(0);
  });
});

describe('a rival that is out of business (M29 E12)', () => {
  it('shows "shut down <year>" instead of revenue and valuation', () => {
    const g = createGame({ seed: 5, difficulty: 'normal' });
    const first = g.rivals[0];
    const dead: GameState = { ...g, rivals: g.rivals.map((r) => (r === first ? { ...r, status: 'dead', endedTick: 400, revenueEma: 174_400, valuation: 44.9e6, products: [] } : r)) };
    render(<App />);
    load(dead);
    const row = screen.getByTestId('rival-ended').closest('button');
    expect(row?.textContent).toMatch(/shut down 19\d\d/);
    expect(row?.textContent).not.toMatch(/revenue/);
    expect(row?.textContent).not.toMatch(/value \$/);
  });
});
