import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { createGame, markParts, valuationOf } from '../../sim';
import type { GameState } from '../../sim';
import { VictoryPanel } from './VictoryPanel';

describe('VictoryPanel', () => {
  it('shows every path blocker as visible text and a focusable progress tooltip', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const { container } = render(<VictoryPanel g={g} />);
    const panel = screen.getByLabelText('Victory progress');
    for (const p of ['moonshot', 'marketCap', 'dominance', 'legacy']) expect(within(panel).getByTestId(`victory-blocker-${p}`).textContent).toMatch(/\S/);
    expect(within(panel).getByTestId('victory-blocker-moonshot')).toHaveTextContent('No victory moonshot started');
    const hosts = container.querySelectorAll('.tooltip-host');
    expect(hosts.length).toBe(4);
    for (const h of hosts) expect(h.getAttribute('tabindex')).toBe('0');
  });

  it('shows a moonshot in flight with its research points', () => {
    const s = createGame({ seed: 3, difficulty: 'normal' });
    const g: GameState = { ...s, world: { ...s.world, era: 6 }, research: { ...s.research, progress: { ai_agi: 2e5 }, active: ['ai_agi'], queue: ['ai_agi'] } };
    render(<VictoryPanel g={g} />);
    expect(screen.getByTestId('victory-blocker-moonshot').textContent).toMatch(/Artificial General Intelligence 200k of .+ RP/);
  });

  it('states the Market Cap bar as operating x sentiment needed at today\'s cash (M27 §2)', () => {
    const s = createGame({ seed: 3, difficulty: 'normal' });
    const raw = valuationOf({ revenueEma: 2e10, revQ: [2e11, 2.2e11, 2.4e11, 2.6e11], quarterFrac: 0.3, investorRep: 70, netMargin: 0.2, cash: 3e12, debt: 0, techs: 80, liveProducts: 12 }, 6, 1, BALANCE);
    const parts = markParts(raw, 1.5, true, BALANCE);
    const pub = { ...(s.finance.public ?? {}), sentiment: 1.5, marketCap: parts.value } as unknown as NonNullable<GameState['finance']['public']>;
    const g: GameState = { ...s, company: { ...s.company, cash: 3e12 }, world: { ...s.world, era: 6 }, finance: { ...s.finance, stage: 'public', public: pub, valuationParts: parts, valuation: parts.value } };
    const { container } = render(<VictoryPanel g={g} />);
    const host = container.querySelector('[data-path="marketCap"] .tooltip-host');
    expect(host).not.toBeNull();
    fireEvent.focus(host as Element);
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toMatch(/Operating x sentiment needed for \$[\d.]+T at today's cash/);
    expect(tip.textContent).toMatch(/operating x1\.50 sentiment \+ /);
  });
});
