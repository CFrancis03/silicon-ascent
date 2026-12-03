import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, makeContext, step } from '../../../sim';
import type { GameState, ProductDesign } from '../../../sim';
import { Market } from '../Market';
import { useGameStore } from '../../store';
import { Products } from './Products';
import { useProductsUi } from './uiStore';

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

/** Build state by stepping the sim: design a product with the founder, then run until it sells. */
function launched(): GameState {
  const g = createGame({ seed: 3, difficulty: 'normal' });
  const ctx = makeContext(g);
  let s = step(g, [{ type: 'designProduct', design: DESIGN, team: ['emp-1'] }], ctx);
  for (let i = 0; i < 40; i++) s = step(s, [], ctx);
  return s;
}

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

describe('products screen', () => {
  it('lists a launched product with stage and revenue', () => {
    const g = launched();
    expect(g.products[0]?.stage).not.toBe('development');
    load(g);
    render(<Products />);
    const list = screen.getByRole('region', { name: 'Product list' });
    expect(within(list).getByText('Garage Kit')).toBeInTheDocument();
    expect(within(list).getByText(g.products[0]?.stage as string)).toBeInTheDocument();
    fireEvent.click(within(list).getByText('Garage Kit'));
    expect(screen.getByRole('region', { name: /Details: Garage Kit/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Attractiveness by segment' })).toBeInTheDocument();
  });

  it('designer creates a product that is in development; preview reacts to price', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    const quote = screen.getByTestId('quote');
    const before = quote.textContent;
    // Raise the price a lot: the margin / share quote must change.
    const price = screen.getByLabelText(/^Price/);
    fireEvent.change(price, { target: { value: '5000' } });
    expect(screen.getByTestId('quote').textContent).not.toBe(before);
    fireEvent.change(price, { target: { value: '600' } });
    // Free engineers are pre-selected; emptying the team disables Start and warns.
    const member = screen.getByLabelText(/\(engineer/);
    expect(member).toBeChecked();
    fireEvent.click(member);
    expect(screen.getByRole('button', { name: 'Start development' })).toBeDisabled();
    expect(screen.getByText(/Select at least one team member/)).toBeInTheDocument();
    fireEvent.click(member);
    fireEvent.click(screen.getByRole('button', { name: 'Start development' }));
    const g = useGameStore.getState().game as GameState;
    expect(g.products).toHaveLength(1);
    expect(g.products[0]?.stage).toBe('development');
    expect(screen.getByRole('region', { name: /Details: / })).toBeInTheDocument();
  });

  it('explains an invalid design instead of silently disabling', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    fireEvent.change(screen.getByLabelText('Product name'), { target: { value: '' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Give the product a name.');
    expect(screen.getByRole('button', { name: 'Start development' })).toBeDisabled();
  });
});

describe('market screen', () => {
  it('renders segments, share bars, capacity and the rival count', () => {
    load(launched());
    render(<Market />);
    expect(screen.getByRole('region', { name: 'Segment: Hobbyists' })).toBeInTheDocument();
    const seg = screen.getByRole('region', { name: 'Segment: Hobbyists' });
    expect(within(seg).getAllByRole('img').length).toBeGreaterThan(0);
    expect(screen.getByRole('region', { name: 'Capacity' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Revenue breakdown' })).toBeInTheDocument();
    // Rivals exist from week 0 (rivals.md §2), so the header shows their count.
    expect(screen.getByText(/\d+ active rivals/)).toBeInTheDocument();
  });
});
