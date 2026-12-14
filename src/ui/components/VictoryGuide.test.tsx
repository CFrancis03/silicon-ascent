import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { createGame } from '../../sim';
import { afterEndNote, finishesAfterEnd, holdLate } from '../endDate';
import { fmtMoney } from '../format';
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
    expect(victoryRule('marketCap')).toContain(fmtMoney(BALANCE.victory.marketCap.threshold));
  });

  it('shows the run end date and time left (M24 F9)', () => {
    render(<VictoryGuide g={createGame({ seed: 3, difficulty: 'normal' })} />);
    expect(screen.getByTestId('run-end')).toHaveTextContent(/Run ends Jan 2045 \(\d+\.\d yr left\)/);
  });

  it('flags a hold that would finish after the run ends', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const late = { ...g, tick: BALANCE.time.endTick - 50 };
    render(<VictoryGuide g={late} />);
    expect(screen.getAllByText(/finishes after the run ends/).length).toBeGreaterThan(0);
  });
});

describe('end date helpers', () => {
  it('flags research ETAs and holds past endTick', () => {
    const end = BALANCE.time.endTick;
    expect(finishesAfterEnd(end - 100, 99)).toBe(false);
    expect(finishesAfterEnd(end - 100, 101)).toBe(true);
    expect(finishesAfterEnd(0, null)).toBe(false);
    expect(afterEndNote(end - 10, 20)).toBe(' (finishes after the run ends)');
    expect(afterEndNote(0, 20)).toBe('');
    expect(holdLate('legacy', end - 200, 'Held 100 of 156 weeks')).toBeNull();
    expect(holdLate('legacy', end - 20, 'Held 100 of 156 weeks')).toMatch(/finishes after the run ends/);
    expect(holdLate('moonshot', end - 1, null)).toBeNull();
  });
});
