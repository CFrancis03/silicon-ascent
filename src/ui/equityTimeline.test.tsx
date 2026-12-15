// L21: the cap table lists every dilution event with before and after, and always ends at today's equity.
import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { createGame, queueEvent } from '../sim';
import type { GameState } from '../sim';
import { equityChange, equityTimeline } from './equityTimeline';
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

describe('equity timeline (L21)', () => {
  it('chains rounds and recorded events from the founding stake to today, with before and after on each row', () => {
    const g = withEquity(createGame({ seed: 3, difficulty: 'normal' }), start * 0.8 * 0.7 * 0.7 * 1.05, { rounds: [round('angel', 10, 0.2), round('seriesA', 90, 0.3)] });
    const ipo = { tick: 200, label: 'IPO (30% of the company sold to the public)', before: start * 0.8 * 0.7, after: start * 0.8 * 0.7 * 0.7 };
    const buy = { tick: 300, label: 'Share buyback', before: ipo.after, after: ipo.after * 1.05 };
    const rows = equityTimeline(g, [buy, ipo]);
    expect(rows.map((r) => r.label)).toEqual(['Founding stake', 'Angel round', 'Series A round', ipo.label, 'Share buyback']);
    for (let i = 1; i < rows.length; i++) expect(rows[i]?.before).toBeCloseTo(rows[i - 1]?.after ?? -1, 12);
    expect(rows.at(-1)?.after).toBeCloseTo(g.finance.founderEquity, 9);
    expect(rows.some((r) => r.kind === 'unrecorded')).toBe(false);
  });

  it('a save loaded after an IPO shows the gap as one explained row so the table still reaches today', () => {
    const g0 = createGame({ seed: 3, difficulty: 'normal' });
    const g = withEquity(g0, 0.475, { rounds: [round('angel', 10, 0.1), round('seriesA', 90, 0.2)] });
    const rows = equityTimeline(g, []);
    const gap = rows.find((r) => r.kind === 'unrecorded');
    expect(gap).toBeDefined();
    expect(gap?.before).toBeCloseTo(start * 0.9 * 0.8, 9);
    expect(gap?.after).toBe(0.475);
    expect(gap?.note).toMatch(/IPO/);
    expect(rows.at(-1)?.after).toBe(0.475);
  });

  it('records IPO, stock deals and event equity sales as they happen', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const lower = withEquity(g, g.finance.founderEquity * 0.7);
    expect(equityChange(g, lower, { type: 'ipo', floatFrac: 0.3 })?.label).toMatch(/^IPO/);
    expect(equityChange(g, lower, { type: 'buyback', amount: 1 })?.label).toBe('Share buyback');
    const rival = g.rivals[0];
    if (rival) expect(equityChange(g, lower, { type: 'acquireRival', rivalId: rival.id, payment: 'stock' })?.label).toBe(`Stock acquisition of ${rival.name}`);
    expect(equityChange(g, lower, { type: 'acceptTermSheet', amount: 1 })).toBeNull();
    expect(equityChange(g, g, { type: 'ipo', floatFrac: 0.3 })).toBeNull();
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
    const table = screen.getByRole('table', { name: 'Equity history' });
    expect(within(table).getByText(/Event: An Angel Investor Calls/)).toBeInTheDocument();
    expect(table).toHaveTextContent(/100\.0% to 90\.0%/);
  });
});
