// L21: the cap table lists every dilution event with before and after, and always ends at today's equity.
import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { createGame, queueEvent } from '../sim';
import type { EquityLogEntry, GameState } from '../sim';
import { equityTimeline } from './equityTimeline';
import { Finance } from './screens/Finance';
import { useGameStore } from './store';

const start = BALANCE.finance.startingFounderEquity;
const round = (roundId: 'angel' | 'seriesA', tick: number, dilution: number) => ({ roundId, tick, raised: 1e6, preMoney: 4e6, postMoney: 5e6, dilution, down: false });

function withEquity(g: GameState, equity: number, extra: Partial<GameState['finance']> = {}): GameState {
  return { ...g, finance: { ...g.finance, founderEquity: equity, ...extra } };
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('equity timeline (L21, M28 C13: from the sim equity log)', () => {
  it('lists every logged change from the founding stake to today, with before and after on each row', () => {
    const g0 = createGame({ seed: 3, difficulty: 'normal' });
    const rival = g0.rivals[0];
    const a = start * 0.8;
    const b = a * 0.7;
    const c = b * 0.7;
    const d = c * 0.9;
    const log: EquityLogEntry[] = [
      { tick: 10, kind: 'round', ref: 'angel', before: start, after: a },
      { tick: 90, kind: 'round', ref: 'seriesA', before: a, after: b },
      { tick: 200, kind: 'ipo', ref: null, before: b, after: c },
      { tick: 250, kind: 'stockDeal', ref: rival?.id ?? 'r', before: c, after: d },
      { tick: 300, kind: 'buyback', ref: null, before: d, after: d * 1.05 },
      { tick: 310, kind: 'event', ref: 'angel_cold_call', before: d * 1.05, after: d },
    ];
    const g = withEquity(g0, d, { rounds: [round('angel', 10, 0.2), round('seriesA', 90, 0.3)], equityLog: log });
    const rows = equityTimeline(g);
    expect(rows.map((r) => r.label)).toEqual([
      'Founding stake',
      'Angel round',
      'Series A round',
      'IPO',
      `Stock acquisition of ${rival?.name ?? 'r'}`,
      'Share buyback',
      'Event: An Angel Investor Calls',
    ]);
    for (let i = 1; i < rows.length; i++) expect(rows[i]?.before).toBeCloseTo(rows[i - 1]?.after ?? -1, 12);
    expect(rows.at(-1)?.after).toBeCloseTo(g.finance.founderEquity, 12);
    expect(rows.some((r) => r.kind === 'unrecorded')).toBe(false);
  });

  it('a save from before the log shows the gap as one explained row so the table still reaches today', () => {
    const g0 = createGame({ seed: 3, difficulty: 'normal' });
    const g = withEquity(g0, 0.475, { rounds: [round('angel', 10, 0.1), round('seriesA', 90, 0.2)], equityLog: [] });
    const rows = equityTimeline(g);
    const gap = rows.find((r) => r.kind === 'unrecorded');
    expect(gap?.label).toBe('Before this was recorded');
    expect(gap?.before).toBe(start);
    expect(gap?.after).toBe(0.475);
    expect(rows.at(-1)?.after).toBe(0.475);
    // Recorded rows after the gap chain on from it.
    const later = withEquity(g, 0.45, { equityLog: [{ tick: 400, kind: 'event', ref: null, before: 0.475, after: 0.45 }] });
    const r2 = equityTimeline(later);
    expect(r2.map((r) => r.kind)).toEqual(['start', 'unrecorded', 'event']);
    expect(r2[1]?.after).toBe(0.475);
  });

  it('the Finance cap table shows an event equity sale after it is chosen, with before to after', () => {
    const ctx = { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal };
    const base = createGame({ seed: 7, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(queueEvent(base, 'angel_cold_call', {}, ctx)));
    act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().game?.events.pending?.eventId).toBe('angel_cold_call');
    const before = useGameStore.getState().game?.finance.founderEquity ?? 0;
    act(() => {
      useGameStore.getState().dispatch({ type: 'resolveEvent', choiceIndex: 0 });
    });
    const after = useGameStore.getState().game?.finance.founderEquity ?? 0;
    expect(after).toBeLessThan(before);
    render(<Finance />);
    // M32: the equity chart leads; the table sits under "Show table".
    expect(screen.getByRole('img', { name: /Your equity over time/ })).toBeInTheDocument();
    act(() => screen.getByRole('button', { name: /Show table/ }).click());
    const table = screen.getByRole('table', { name: 'Equity history' });
    expect(within(table).getByText(/Event: An Angel Investor Calls/)).toBeInTheDocument();
    expect(table).toHaveTextContent(/100\.0% to 90\.0%/);
  });
});
