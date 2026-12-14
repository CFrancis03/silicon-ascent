import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, makeContext, step } from '../../../sim';
import type { GameState, ProductDesign } from '../../../sim';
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

  it('new-version designer says the old version retires and compares v1 now with v2 at launch (F8)', () => {
    const g = launched();
    load(g);
    act(() => useProductsUi.getState().openDesigner(g.products[0]?.id));
    render(<Products />);
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent(/retires Garage Kit/);
    expect(note).toHaveTextContent(/70% of its awareness and buyers move over/);
    expect(screen.getByRole('table', { name: 'Old version now against new version at launch' })).toBeInTheDocument();
  });

  it('typing a marketing budget previews where awareness settles and the revenue then (F14)', () => {
    const g = launched();
    load(g);
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    const input = screen.getByLabelText(/Marketing \(\$\/week\)/);
    const text = (): string => screen.getByRole('region', { name: 'Price and marketing' }).textContent ?? '';
    fireEvent.change(input, { target: { value: '100' } });
    const low = /awareness settles near (\d+)%/.exec(text());
    fireEvent.change(input, { target: { value: '20000' } });
    const high = /awareness settles near (\d+)%/.exec(text());
    expect(low).not.toBeNull();
    expect(high).not.toBeNull();
    expect(Number(high?.[1])).toBeGreaterThan(Number(low?.[1]));
    expect(text()).toMatch(/est\. revenue then/);
  });

  it('typing a price previews units, revenue and profit against the current price before applying it (M17)', () => {
    const g = launched();
    load(g);
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    expect(screen.queryByTestId('price-preview')).toBeNull();
    const input = screen.getByLabelText(/^Price \/unit/);
    fireEvent.change(input, { target: { value: '900' } });
    const preview = screen.getByTestId('price-preview');
    expect(preview.textContent).toMatch(/^At \$900: [\d.,k]+ units\/wk, revenue \$[\d.,kM]+\/wk, profit -?\$[\d.,kM]+\/wk \(now \$600: /);
    // Nothing was applied: the product still sells at the old price.
    expect((useGameStore.getState().game as GameState).products[0]?.price).toBe(600);
  });

  it('quotes revenue on the market path with a ramp, not pool x share (M1)', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    expect(screen.getByTestId('quote-revenue').textContent).toMatch(/week 1 about \$[\d.,k]+, about \$[\d.,k]+ after 13 weeks/);
  });

  it('shows why launch quality is below target and one margin vocabulary (F19, F22)', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    const note = screen.getByTestId('quality-shortfall');
    expect(note.textContent).toMatch(/below target: no designers \(coverage 0%\)/);
    expect(screen.getByText(/unit margin .* before fulfillment/)).toBeInTheDocument();
  });

  it('unit margin reconciles with fulfillment and lists cost multipliers in the tooltip (F22)', () => {
    const g = launched();
    load({ ...g, events: { ...g.events, activeMods: [{ eventId: 'shortage_test', key: 'unitCost', op: 'mul', value: 1.3, untilTick: g.tick + 6 }] } });
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    expect(screen.getAllByText('Unit cost').length).toBeGreaterThan(0);
    expect(screen.getByText(/unit margin \$.* \(\d+%\) after unit cost and fulfillment/)).toBeInTheDocument();
    expect(screen.getByText('Net margin (after marketing)')).toBeInTheDocument();
  });
});
