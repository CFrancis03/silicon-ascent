// Board warning (docs/specs/finance.md §3 7g′, test case 11): a display-only selector, no state, no rule change.
import { describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../data/balance';
import { boardWarning } from './boardWarning';
import { createGame } from './create';
import { alerts } from './selectors';
import type { FundingRound, GameState, PublicState } from './types';

const C = BALANCE.finance.controlEquity;
const M = ALERTS.board.equityMargin;
const DANGER = ALERTS.board.dangerPressure;

const ROUND: FundingRound = { roundId: 'seed', tick: 10, raised: 1e5, preMoney: 4e5, postMoney: 5e5, dilution: 0.2, down: false };
const PUB: PublicState = { ipoTick: 100, shares: 1e6, marketCap: 1e8, sentiment: 1, trendRevenue: 0, trendMargin: 0, expectedRevenue: 0, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 0 };

function game(over: { equity: number; pressure?: number; board?: 'none' | 'private' | 'public' }): GameState {
  const g = createGame({ seed: 7, difficulty: 'normal' });
  const board = over.board ?? 'private';
  return {
    ...g,
    finance: {
      ...g.finance,
      founderEquity: over.equity,
      boardPressure: over.pressure ?? 0,
      rounds: board === 'none' ? [] : [ROUND],
      stage: board === 'public' ? 'public' : board === 'private' ? 'seed' : g.finance.stage,
      public: board === 'public' ? PUB : null,
    },
  };
}

describe('boardWarning', () => {
  it('stays silent without a board (bootstrapped), even under the control line', () => {
    expect(boardWarning(game({ equity: 0.4, pressure: 90, board: 'none' }))).toBeNull();
    expect(alerts(game({ equity: 0.4, board: 'none' })).some((a) => a.id === 'board-control')).toBe(false);
  });

  it('stays silent at or above the control line plus the margin', () => {
    expect(boardWarning(game({ equity: C + M }))).toBeNull();
    expect(boardWarning(game({ equity: C + M + 0.01, board: 'public' }))).toBeNull();
    expect(boardWarning(game({ equity: 1, pressure: 99, board: 'public' }))).toBeNull();
  });

  it('warns inside the margin (near), including exactly at the control line', () => {
    for (const e of [C + M - 0.01, C]) {
      const w = boardWarning(game({ equity: e, pressure: 90 }));
      expect(w?.kind).toBe('near');
      expect(w?.alert.level).toBe('warn');
      expect(w?.alert.text).toMatch(/close to the 50% control line/);
    }
  });

  it('under the line: warn below the danger pressure, bad at or above it', () => {
    expect(boardWarning(game({ equity: 0.462, pressure: DANGER - 0.1, board: 'public' }))?.kind).toBe('under');
    const under = boardWarning(game({ equity: 0.462, pressure: 30, board: 'public' }));
    expect(under?.kind).toBe('under');
    expect(under?.alert).toMatchObject({ id: 'board-control', level: 'warn' });
    expect(under?.alert.text).toMatch(/46\.2%/);
    expect(under?.alert.text).toMatch(/under the 50% control line/);
    expect(under?.alert.text).toMatch(/Pressure is 30 of 100; at 100 the run ends/);
    const danger = boardWarning(game({ equity: 0.462, pressure: DANGER, board: 'public' }));
    expect(danger?.kind).toBe('danger');
    expect(danger?.alert.level).toBe('bad');
    expect(danger?.alert.text).toMatch(/close to firing you/);
  });

  it('public levers: buybacks with the share that restores control, cash for acquisitions, earnings', () => {
    const w = boardWarning(game({ equity: 0.462, pressure: 10, board: 'public' }));
    expect(w?.buybackToControl).toBeCloseTo(1 - 0.462 / C, 12);
    expect(w?.alert.text).toMatch(/buy back shares/);
    expect(w?.alert.text).toMatch(/about 7\.6% of market cap restores control/);
    expect(w?.alert.text).toMatch(/up to 5% per quarter/);
    expect(w?.alert.text).toMatch(/pay cash, not stock/);
    expect(w?.alert.text).toMatch(/beat earnings expectations/);
    expect(w?.alert.text).toMatch(/runway above 13 weeks/);
    // Inside the margin there is nothing to restore yet.
    const near = boardWarning(game({ equity: 0.52, board: 'public' }));
    expect(near?.buybackToControl).toBeNull();
    expect(near?.alert.text).not.toMatch(/restores control/);
  });

  it('private levers: no buybacks; avoid more rounds; hit revenue targets', () => {
    const w = boardWarning(game({ equity: 0.45, pressure: 10, board: 'private' }));
    expect(w?.kind).toBe('under');
    expect(w?.buybackToControl).toBeNull();
    expect(w?.alert.text).not.toMatch(/[Bb]uy back/);
    expect(w?.alert.text).toMatch(/[Aa]void more funding rounds/);
    expect(w?.alert.text).toMatch(/hit investor revenue targets/);
  });

  it('clears once equity is back at the control line plus the margin (e.g. after buybacks)', () => {
    const s = game({ equity: 0.462, pressure: 60, board: 'public' });
    expect(alerts(s).find((a) => a.id === 'board-control')?.level).toBe('bad');
    const healed = { ...s, finance: { ...s.finance, founderEquity: C + M } };
    expect(alerts(healed).some((a) => a.id === 'board-control')).toBe(false);
    const calmer = { ...s, finance: { ...s.finance, boardPressure: DANGER - 1 } };
    expect(alerts(calmer).find((a) => a.id === 'board-control')?.level).toBe('warn');
  });

  it('reads its thresholds from the knobs', () => {
    const s = game({ equity: 0.58 });
    expect(boardWarning(s)).toBeNull();
    expect(boardWarning(s, BALANCE, { board: { equityMargin: 0.1, dangerPressure: DANGER } })?.kind).toBe('near');
    const u = game({ equity: 0.4, pressure: 20 });
    expect(boardWarning(u, BALANCE, { board: { equityMargin: M, dangerPressure: 20 } })?.kind).toBe('danger');
  });
});
