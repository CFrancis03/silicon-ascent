import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../../sim';
import { App } from '../App';
import { useGameStore } from '../store';

function open(seed = 5): void {
  act(() => {
    useGameStore.getState().loadGame(createGame({ seed, difficulty: 'normal' }));
    useGameStore.getState().setScreen('finance');
  });
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('finance screen', () => {
  it('renders for a new game', () => {
    render(<App />);
    open();
    expect(screen.getByLabelText('Equity and valuation')).toBeInTheDocument();
    expect(screen.getByLabelText('Funding')).toBeInTheDocument();
    expect(screen.getByLabelText('Loans')).toBeInTheDocument();
    expect(screen.getByLabelText('Mergers and acquisitions')).toBeInTheDocument();
    expect(screen.getByText(/Firing rule/)).toBeInTheDocument();
  });

  it('shows why the IPO is blocked', () => {
    render(<App />);
    open();
    const list = screen.getByRole('list', { name: 'IPO eligibility' });
    expect(within(list).getAllByRole('listitem').length).toBeGreaterThan(0);
    expect(within(list).getAllByText('unmet').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'IPO' })).toBeDisabled();
  });

  it('requests, reviews and accepts a term sheet, lowering equity', () => {
    render(<App />);
    open();
    const before = useGameStore.getState().game?.finance.founderEquity ?? 0;
    const funding = screen.getByLabelText('Funding');
    const request = within(funding).getAllByRole('button').find((b) => /Request .* term sheet/.test(b.textContent ?? '') && !(b as HTMLButtonElement).disabled);
    expect(request, 'a round should be requestable in a new game').toBeDefined();
    fireEvent.click(request as HTMLElement);
    fireEvent.click(within(funding).getByRole('button', { name: /Confirm: Request/ }));
    expect(useGameStore.getState().game?.finance.termSheet).not.toBeNull();
    expect(within(screen.getByLabelText('Funding')).getByLabelText('Term sheet')).toBeInTheDocument();
    fireEvent.click(within(screen.getByLabelText('Funding')).getByRole('button', { name: 'Accept' }));
    fireEvent.click(within(screen.getByLabelText('Funding')).getByRole('button', { name: /Confirm: Accept/ }));
    const after = useGameStore.getState().game?.finance;
    expect(after?.termSheet).toBeNull();
    expect(after?.founderEquity).toBeLessThan(before);
    expect(after?.rounds.length).toBe(1);
  });
});

describe('money panel', () => {
  it('shows where the money goes for a pre-revenue company', () => {
    render(<App />);
    open();
    const panel = screen.getByLabelText('Where your money goes');
    expect(within(panel).getByText('Net per week')).toBeInTheDocument();
    expect(within(panel).getByText(/of cash/)).toBeInTheDocument();
    const table = within(panel).getByRole('table', { name: 'Weekly cash flow by category' });
    expect(within(table).getByText('Revenue')).toBeInTheDocument();
    expect(within(table).getByText('All spending')).toBeInTheDocument();
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(3);
  });
});
