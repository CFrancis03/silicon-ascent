import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, makeContext, pendingOffers, step } from '../../sim';
import type { GameState } from '../../sim';
import { App } from '../App';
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
      rivalActivity: {
        ...g.rivalActivity,
        pendingOffers: [
          { id: 'offer-1', kind: 'buyout', eventId: 'rival_acquisition_offer', rivalId: rival?.id ?? '', employeeId: null, productId: null, amount: 1_000_000, tick: g.tick, autoResolveTick: g.tick + 4 },
        ],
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
    expect(useGameStore.getState().game?.rivalActivity.pendingOffers.length).toBe(0);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
