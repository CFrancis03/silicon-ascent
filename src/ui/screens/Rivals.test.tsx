import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, makeContext, pendingOffers, step } from '../../sim';
import type { GameState } from '../../sim';
import { App } from '../App';
import { rivalProductLabel } from './products/labels';
import { useGameStore } from '../store';

function load(g: GameState): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    useGameStore.getState().setScreen('rivals');
  });
}

beforeEach(() => {
  localStorage.clear();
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
