import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { createGame } from '../../sim';
import type { GameState } from '../../sim';
import { useGameStore } from '../store';
import { MilestoneCards } from './MilestoneCards';
import { VictoryPanel } from './VictoryPanel';

const M = BALANCE.victory.milestones;

/** A new game moved to `era` with the Market Cap milestone of that era met. */
function metGame(era: number): GameState {
  const g = createGame({ seed: 7, difficulty: 'normal' });
  const ms = g.victory.milestones;
  const status = { ...ms.status, marketCap: ms.status.marketCap.map((x, i) => (M.fromEra + i === era ? ('met' as const) : x)) };
  return { ...g, world: { ...g.world, era }, victory: { ...g.victory, milestones: { ...ms, status, era } } };
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('MilestoneCards (M27 §1.8)', () => {
  it('is hidden outside the milestone eras', () => {
    const g = createGame({ seed: 7, difficulty: 'normal' });
    const late = { ...g, world: { ...g.world, era: M.toEra + 1 } };
    const { container } = render(<MilestoneCards g={late} />);
    expect(container.querySelector('[data-testid="milestone-cards"]')).toBeNull();
  });

  it('shows one card per path with the era chips, target and hold counter', () => {
    const g = metGame(3);
    render(<MilestoneCards g={g} />);
    const panel = screen.getByTestId('milestone-cards');
    for (const p of ['marketCap', 'dominance', 'legacy', 'moonshot']) expect(within(panel).getByTestId(`ms-card-${p}`)).toBeInTheDocument();
    expect(screen.getByTestId('ms-marketCap-3')).toHaveTextContent('E3 met');
    expect(screen.getByTestId('ms-card-dominance').textContent).toMatch(/Segments led: (\d+% of target|target met) · (hold 13|held \d+ of 13) weeks/);
    expect(within(screen.getByTestId('ms-card-dominance')).queryByRole('button', { name: /Claim/ })).toBeNull();
  });

  it('previews the claim (bar change and grudge) and dispatches claimMilestone on confirm', () => {
    const g = metGame(3);
    act(() => useGameStore.getState().loadGame(g));
    const live = useGameStore.getState().game as GameState;
    const { rerender } = render(<MilestoneCards g={live} />);
    fireEvent.click(screen.getByRole('button', { name: 'Claim era 3' }));
    const preview = screen.getByTestId('ms-claim-preview-marketCap');
    expect(preview.textContent).toMatch(/Market Cap/);
    expect(preview.textContent).toMatch(new RegExp(`grudge \\+${String(M.claimGrudge)}`));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm: Claim era 3' }));
    const after = useGameStore.getState().game as GameState;
    expect(after.victory.milestones.status.marketCap[3 - M.fromEra]).toBe('claimed');
    expect(after.victory.milestones.bank.marketCap).toBeCloseTo(M.bankPerClaim.marketCap);
    rerender(<MilestoneCards g={after} />);
    expect(screen.getByTestId('ms-marketCap-3')).toHaveTextContent('E3 claimed');
    expect(screen.queryByRole('button', { name: 'Claim era 3' })).toBeNull();
  });
});

describe('VictoryPanel race lines (M27 §1.8)', () => {
  it('shows the banked part of a bar once a milestone is claimed', () => {
    const g = metGame(3);
    const ms = g.victory.milestones;
    const banked: GameState = { ...g, victory: { ...g.victory, milestones: { ...ms, bank: { ...ms.bank, dominance: 0.07 } } } };
    render(<VictoryPanel g={banked} />);
    expect(screen.getByTestId('victory-banked-dominance').textContent).toMatch(/banked/);
    expect(screen.queryByTestId('victory-banked-legacy')).toBeNull();
  });

  it('shows front-runner pressure from era 5', () => {
    const g = createGame({ seed: 7, difficulty: 'normal' });
    const hot: GameState = { ...g, world: { ...g.world, era: 5 }, victory: { ...g.victory, pressure: 0.3, legacyWeeks: 60 } };
    render(<VictoryPanel g={hot} />);
    expect(screen.getByTestId('victory-pressure').textContent).toMatch(/Rivals x1\.30 aggressive/);
  });
});
