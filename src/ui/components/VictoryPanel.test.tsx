import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createGame } from '../../sim';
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
});
