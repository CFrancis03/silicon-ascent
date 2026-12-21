import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { createGame } from '../../sim';
import type { GameState } from '../../sim';
import { winRule } from '../winSummary';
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

  it('states the Legacy ecosystem floors of the run\'s difficulty (legacyEcosystemMult)', () => {
    const L = BALANCE.victory.legacy;
    for (const d of ['normal', 'hard', 'brutal'] as const) {
      const m = DIFFICULTY[d].legacyEcosystemMult;
      const rule = victoryRule('legacy', createGame({ seed: 3, difficulty: d }));
      expect(rule).toContain(`at least ${fmtMoney(L.minEcosystem * m)} a year`);
      expect(rule).toContain(`earns ${fmtMoney(L.closed.minEcosystem * m)} a year`);
    }
    expect(victoryRule('legacy', createGame({ seed: 3, difficulty: 'hard' }))).toContain(`at least ${fmtMoney(L.minEcosystem)} a year`);
  });

  it('states the effective holds, bar and moonshot cost after banked milestones (M27 §1.1), in the guide and the win summary', () => {
    const g0 = createGame({ seed: 3, difficulty: 'normal' });
    const ms = g0.victory.milestones;
    const g: GameState = { ...g0, victory: { ...g0.victory, milestones: { ...ms, bank: { marketCap: 0.03, dominance: 0.07, legacy: 0.14, moonshot: 0.04 } } } };
    const V = BALANCE.victory;
    const dom = Math.ceil(V.dominance.holdWeeks * 0.93);
    const leg = Math.ceil(Math.round(V.legacy.holdWeeks * DIFFICULTY.normal.legacyBarMult) * 0.86);
    const cap = fmtMoney(V.marketCap.threshold * DIFFICULTY.normal.marketCapBarMult * 0.97);
    expect(victoryRule('dominance', g)).toContain(`for ${String(dom)} weeks (${String(V.dominance.holdWeeks)} weeks before banked milestones)`);
    // M35: the hold is a clock that drains, not a run that restarts.
    expect(victoryRule('dominance', g)).toMatch(/drains below that.*never restarts from zero/);
    expect(victoryRule('legacy', g)).toContain(`held ${String(leg)} weeks`);
    expect(victoryRule('marketCap', g)).toContain(`worth at least ${cap}`);
    expect(victoryRule('moonshot', g)).toContain('96% of normal');
    expect(victoryRule('dominance', g0)).not.toContain('banked');
    expect(winRule('dominance', g)).toContain(`reached ${String(dom)} weeks`);
    expect(winRule('legacy', g)).toContain(`for ${String(leg)} weeks`);
    expect(winRule('marketCap', g)).toContain(cap);
    render(<VictoryGuide g={g} />);
    expect(screen.getByText(new RegExp(`for ${String(dom)} weeks \\(`))).toBeInTheDocument();
  });

  it('shows the run end date and time left (M24 F9)', () => {
    render(<VictoryGuide g={createGame({ seed: 3, difficulty: 'normal' })} />);
    expect(screen.getByTestId('run-end')).toHaveTextContent(/Run ends Jan 2045 \(\d+\.\d yr left\)/);
  });

  it('greys paths out of reach only from the Retire era (M28 C12)', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const late = { ...g, tick: BALANCE.time.endTick - 10 };
    const { unmount } = render(<VictoryGuide g={late} />);
    expect(screen.queryAllByText('(out of reach)').length).toBe(0);
    unmount();
    render(<VictoryGuide g={{ ...late, world: { ...late.world, era: BALANCE.victory.retire.minEra } }} />);
    expect(screen.getAllByText('(out of reach)').length).toBeGreaterThan(0);
    expect(screen.getByTestId('retire-now')).toBeInTheDocument();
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
