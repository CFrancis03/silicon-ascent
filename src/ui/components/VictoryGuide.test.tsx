import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { createGame } from '../../sim';
import { VictoryGuide } from './VictoryGuide';
import { victoryRule } from './victoryRule';

describe('VictoryGuide', () => {
  it('states every path with its blocker, readable without hovering', () => {
    render(<VictoryGuide g={createGame({ seed: 3, difficulty: 'normal' })} />);
    for (const name of ['Moonshot', 'Market cap', 'Dominance', 'Legacy']) expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.getAllByText('Now:').length).toBe(4);
  });

  it('reads thresholds from BALANCE and names the Legacy ecosystem row', () => {
    expect(victoryRule('dominance')).toContain(String(BALANCE.victory.dominance.holdWeeks));
    expect(victoryRule('legacy')).toContain('Legacy ecosystem');
    expect(victoryRule('legacy')).toContain('Vertical Integration');
    expect(victoryRule('legacy')).toContain('Walled Garden');
    expect(victoryRule('marketCap')).toContain('$72T');
  });
});
