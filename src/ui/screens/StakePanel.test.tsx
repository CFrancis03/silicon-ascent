import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { createGame, rivalList } from '../../sim';
import type { GameState, StartupDeal } from '../../sim';
import { App } from '../App';
import { useGameStore } from '../store';
import { useRivalsUi } from './rivalsUi';
import { StakePanel } from './StakePanel';

const S = BALANCE.finance.mna.stakes;

/** A new game with acquisitions unlocked, plenty of cash and a stakeable rival valued at $100M. */
function stakeGame(): { g: GameState; id: string } {
  const g0 = createGame({ seed: 11, difficulty: 'normal' });
  const r = g0.rivals.find((x) => BALANCE.rivals.arch[x.archetype].stakeable);
  if (!r) throw new Error('no stakeable rival in the fixture');
  const g: GameState = {
    ...g0,
    company: { ...g0.company, cash: 1e9 },
    research: { ...g0.research, unlocked: { ...g0.research.unlocked, features: [...g0.research.unlocked.features, 'acquisitions'] } },
    rivals: g0.rivals.map((x) => (x.id === r.id ? { ...x, valuation: 1e8, grudge: 0 } : x)),
  };
  return { g, id: r.id };
}

beforeEach(() => {
  localStorage.clear();
  useRivalsUi.setState({ sort: 'threat', seen: null, markers: {}, lastPoach: null, selected: null });
  act(() => useGameStore.getState().quitToMenu());
});

describe('StakePanel (M27 §1.2, §1.8)', () => {
  it('previews the price with its premium and buys the chosen slice on confirm', () => {
    const { g, id } = stakeGame();
    act(() => useGameStore.getState().loadGame(g));
    const live = useGameStore.getState().game as GameState;
    const view = rivalList(live).find((x) => x.id === id);
    if (!view) throw new Error('rival view missing');
    render(<StakePanel game={live} r={view} />);
    fireEvent.change(screen.getByLabelText('Stake to buy'), { target: { value: String(S.seatAt) } });
    expect(screen.getByTestId('stake-price').textContent).toMatch(/\$16\.5M \(premium 10\.0%\)/);
    fireEvent.click(screen.getByRole('button', { name: 'Buy 15%' }));
    expect(screen.getByTestId('stake-confirm').textContent).toMatch(/you will hold 15%\) and take a board seat/);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm: Buy 15%' }));
    const after = useGameStore.getState().game as GameState;
    expect(after.finance.stakes).toEqual([expect.objectContaining({ rivalId: id, frac: S.seatAt })]);
    expect(after.company.cash).toBeCloseTo(1e9 - S.seatAt * 1e8 * (1 + S.premium));
  });

  it('badges the rival row and offers the sale once a stake is held', () => {
    const { g, id } = stakeGame();
    const held: GameState = { ...g, finance: { ...g.finance, stakes: [{ rivalId: id, frac: 0.2, cost: 2.2e7, tick: 0 }] } };
    render(<App />);
    act(() => {
      useGameStore.getState().loadGame(held);
      useGameStore.getState().setScreen('rivals');
      useRivalsUi.setState({ selected: id });
    });
    expect(screen.getByTestId(`stake-badge-${id}`)).toHaveTextContent('stake 20% (board seat)');
    const panel = screen.getByTestId('stake-panel');
    expect(within(panel).getByTestId('stake-held').textContent).toMatch(/You hold 20% and a board seat/);
    fireEvent.click(within(panel).getByRole('button', { name: 'Sell stake' }));
    expect(panel.textContent).toMatch(/Sell your 20% for \$18,000,000/);
  });

  it('at the cap (45%) says so and offers no further slice', () => {
    const { g, id } = stakeGame();
    const held: GameState = { ...g, finance: { ...g.finance, stakes: [{ rivalId: id, frac: S.max, cost: 5e7, tick: 0 }] } };
    const view = rivalList(held).find((x) => x.id === id);
    if (!view) throw new Error('rival view missing');
    render(<StakePanel game={held} r={view} />);
    const panel = screen.getByTestId('stake-panel');
    expect(panel.textContent).toMatch(/Buy up to 45% of/);
    expect(panel.textContent).toMatch(/A stake is capped at 45% \(you hold 45%\)\./);
    expect(within(panel).queryByLabelText('Stake to buy')).toBeNull();
    expect(within(panel).getByRole('button', { name: 'Sell stake' })).toBeInTheDocument();
  });

  it('names a closed collective as taking no investors', () => {
    const g0 = createGame({ seed: 11, difficulty: 'normal' });
    const r = g0.rivals[0];
    if (!r) throw new Error('no rival');
    const g: GameState = { ...g0, rivals: g0.rivals.map((x) => (x.id === r.id ? { ...x, archetype: 'openCollective', valuation: 1e8 } : x)), research: { ...g0.research, unlocked: { ...g0.research.unlocked, features: ['acquisitions'] } } };
    const view = rivalList(g).find((x) => x.id === r.id);
    if (!view) throw new Error('rival view missing');
    render(<StakePanel game={g} r={view} />);
    expect(screen.getByTestId('stake-panel').textContent).toMatch(/takes no outside investors/);
  });
});

describe('startup price term (M27 §1.3)', () => {
  it('says when a startup is priced by the buyer\'s size', () => {
    const g0 = createGame({ seed: 11, difficulty: 'normal' });
    const deal: StartupDeal = { id: 'deal-x', name: 'Garage Labs', discipline: 'software', nodeIds: ['a'], rpRate: 5, weeklyCost: 1000, price: 5e6, rulePrice: 1e6, expiresTick: 100 };
    const g: GameState = { ...g0, finance: { ...g0.finance, startupDeals: [deal] } };
    render(<App />);
    act(() => {
      useGameStore.getState().loadGame(g);
      useGameStore.getState().setScreen('finance');
    });
    expect(screen.getByTestId('startup-term-deal-x')).toHaveTextContent('priced by your size');
  });
});
