import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, deserialize, serialize } from '../../sim';
import type { GameState } from '../../sim';
import { App } from '../App';
import { useGameStore } from '../store';

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

/** A game whose history holds an old-save entry (no params), a resolved entry and a dropped one. */
function withHistory(): GameState {
  const base = createGame({ seed: 7, difficulty: 'normal' });
  const rivalId = base.rivals[0]?.id ?? null;
  const raw = JSON.parse(serialize(base)) as { events: { history: unknown[] } };
  raw.events.history = [
    { tick: 0, eventId: 'patent_suit', choiceIndex: 0, auto: true },
    { tick: 1, eventId: 'star_poached', choiceIndex: 0, auto: false, params: { rivalId, employeeId: null, productId: null, amount: 1000 } },
    { tick: 2, eventId: 'distressed_rival_sale', choiceIndex: -1, auto: true, params: { rivalId, employeeId: null, productId: null, amount: 5 } },
  ];
  return deserialize(JSON.stringify(raw));
}

describe('events screen', () => {
  it('lists history newest first via the eventHistory selector, including old-save entries', () => {
    render(<App />);
    act(() => useGameStore.getState().loadGame(withHistory()));
    fireEvent.keyDown(window, { key: 'e' });
    const items = screen.getByLabelText('Event history').querySelectorAll('li');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('A Rival Is Up for Sale: dropped unanswered');
    expect(items[1]).toHaveTextContent('A Rival Is After Your Star: Let them go');
    expect(items[1]).not.toHaveTextContent('decided automatically');
    expect(items[2]).toHaveTextContent('Patent Suit from a Rival: Settle (decided automatically)');
  });

  it('explains the colours with a legend on both lists', () => {
    render(<App />);
    act(() => useGameStore.getState().loadGame(withHistory()));
    fireEvent.keyDown(window, { key: 'e' });
    const legends = screen.getAllByLabelText('Colour legend');
    expect(legends).toHaveLength(2);
    expect(legends[0]).toHaveTextContent('Good news');
    expect(legends[0]).toHaveTextContent('not how you answered');
    expect(legends[1]).toHaveTextContent('Warning');
  });
});
