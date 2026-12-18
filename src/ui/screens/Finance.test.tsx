import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { createGame, queueEvent } from '../../sim';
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

describe('term sheet explanations (M24 F16)', () => {
  it('explains pre-money vs valuation, shows the fees and writes dates', () => {
    render(<App />);
    open();
    const funding = screen.getByLabelText('Funding');
    const request = within(funding).getAllByRole('button').find((b) => /Request .* term sheet/.test(b.textContent ?? '') && !(b as HTMLButtonElement).disabled);
    fireEvent.click(request as HTMLElement);
    fireEvent.click(within(funding).getByRole('button', { name: /Confirm: Request/ }));
    const sheet = within(screen.getByLabelText('Funding')).getByLabelText('Term sheet');
    expect(within(sheet).getByTestId('term-premoney')).toHaveTextContent(/not your .* valuation: they priced you at \d+% of it \(market mood/);
    expect(within(sheet).getByTestId('term-premoney')).toHaveTextContent(/pitch fee was paid/);
    expect(sheet).toHaveTextContent(/Offer open until \d{4}-\d{2}-\d{2}/);
    expect(sheet).toHaveTextContent(/after a .* placement fee/);
    expect(sheet).toHaveTextContent(/\/yr by [A-Z][a-z]{2} \d{4}/);
    expect(sheet).not.toHaveTextContent(/by week \d+/);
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

  it('header, Dashboard runway and the money panel agree, loans included (M24 F2)', () => {
    render(<App />);
    open();
    act(() => {
      useGameStore.getState().dispatch({ type: 'takeLoan', amount: 30_000, termWeeks: 52 });
      useGameStore.getState().tick();
    });
    const panel = screen.getByLabelText('Where your money goes');
    const panelRunway = /(\d+(?:\.\d)? (?:wk|yr))\+? of cash/.exec(panel.textContent ?? '')?.[1];
    expect(panelRunway).toBeDefined();
    const header = within(screen.getByLabelText('Cash and runway')).getByText(/wk|yr/).textContent;
    expect(header).toBe(panelRunway);
    act(() => useGameStore.getState().setScreen('dashboard'));
    expect(within(screen.getByLabelText('Runway')).getAllByText(/wk|yr/)[0]?.textContent).toBe(panelRunway);
  });

  it('shows the committed pace after a decision (M24 F2)', () => {
    render(<App />);
    open();
    expect(screen.queryByTestId('money-committed')).toBeNull();
    act(() => {
      const g = useGameStore.getState().game!;
      useGameStore.setState({
        game: { ...g, company: { ...g.company, candidates: [{ id: 'c1', name: 'Ada', role: 'researcher', skill: 50, specialty: null, askSalary: 300, expiresTick: 50 }] } },
      });
      useGameStore.getState().dispatch({ type: 'hire', candidateId: 'c1', salary: 300 });
    });
    expect(screen.getByTestId('money-committed')).toHaveTextContent(/With today's staff/);
  });
});

describe('board pressure units (M24 F6)', () => {
  it('labels each driver with how often it lands and shows a pace line on investor targets', () => {
    render(<App />);
    open();
    const funding = screen.getByLabelText('Funding');
    const request = within(funding).getAllByRole('button').find((b) => /Request .* term sheet/.test(b.textContent ?? '') && !(b as HTMLButtonElement).disabled);
    fireEvent.click(request as HTMLElement);
    fireEvent.click(within(funding).getByRole('button', { name: /Confirm: Request/ }));
    fireEvent.click(within(screen.getByLabelText('Funding')).getByRole('button', { name: 'Accept' }));
    fireEvent.click(within(screen.getByLabelText('Funding')).getByRole('button', { name: /Confirm: Accept/ }));
    const drivers = screen.getByRole('list', { name: 'Pressure drivers' });
    expect(drivers).toHaveTextContent(/Weekly cool-off \(per week\)/);
    expect(drivers).toHaveTextContent(/Revenue target: once at [A-Z][a-z]{2} \d{4} if still short \(now \d+% of target\)/);
    expect(within(drivers).getAllByText('once').length).toBeGreaterThan(0);
    expect(within(drivers).getAllByText('per wk').length).toBeGreaterThan(0);
    expect(screen.getByTestId('target-pace')).toHaveTextContent(/Needs (revenue x|\$)/);
  });
});

describe('public stock quarter display (M24 F10)', () => {
  function publicGame() {
    const g = createGame({ seed: 5, difficulty: 'normal' });
    const pub = { ipoTick: 0, shares: 1e6, marketCap: 1e8, sentiment: 1, trendRevenue: 2_000_000, trendMargin: 0.1, expectedRevenue: 2_100_000, expectedNetIncome: 200_000, buybackThisQuarter: 0, splits: 0 };
    return {
      ...g,
      finance: {
        ...g.finance,
        stage: 'public' as const,
        public: pub,
        quarter: { weeks: 6, revenue: 1_000_000, cogs: 0, opex: 0, interest: 0, netIncome: 90_000 },
        quarters: [{ endTick: 12, weeks: 13, revenue: 2_113_000, cogs: 0, opex: 0, interest: 0, netIncome: 100_000, surprise: -0.004 }],
      },
    };
  }

  it('keeps a Last quarter row and shows quarter-to-date as on pace vs expected', () => {
    render(<App />);
    act(() => {
      useGameStore.getState().loadGame(publicGame());
      useGameStore.getState().setScreen('finance');
    });
    const last = screen.getByRole('list', { name: 'Last quarter' });
    expect(last).toHaveTextContent(/missed by 0\.4%/);
    const now = screen.getByRole('list', { name: 'Earnings vs expectations' });
    expect(now).toHaveTextContent(/on pace for \$2\.[0-9]+M of \$2\.1M expected/);
  });

  it('L15: the buyback confirm says what equity and market cap become', () => {
    render(<App />);
    const g = publicGame();
    act(() => {
      useGameStore.getState().loadGame({ ...g, company: { ...g.company, cash: 50_000_000 } });
      useGameStore.getState().setScreen('finance');
    });
    fireEvent.change(screen.getByLabelText('Buyback amount'), { target: { value: '0.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buy back stock' }));
    expect(screen.getByText(/Your equity goes from [\d.]+% to [\d.]+%; market cap from/)).toBeInTheDocument();
  });

  it('earnings-call options say what expectations they set', () => {
    render(<App />);
    const g = publicGame();
    const withEvent = queueEvent(g, 'earnings_call', { amount: 5 }, { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal });
    act(() => useGameStore.getState().loadGame(withEvent));
    act(() => useGameStore.getState().tick());
    const dialog = screen.getByRole('alertdialog');
    const notes = within(dialog).getAllByText(/the street expects/);
    expect(notes).toHaveLength(3);
    expect(notes[1]).toHaveTextContent(/expects \$2\.2M revenue/);
  });
});
