// M39 E/F UI (m39-living-market.md §E, §F): recruiting drive strip, moonshot grant, earnings sandbag line and the
// default standing answer, the research queue's payout line and lane marker.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { createGame, driveCost, grantQuote } from '../sim';
import type { GameState } from '../sim';
import { App } from './App';
import { DEFAULT_EARNINGS_CHOICE, earningsChoiceLabel } from './earningsPolicy';
import { MoonshotGrant } from './screens/techTree/MoonshotGrant';
import { StandingAnswer } from './screens/finance/StandingAnswer';
import { sandbagText } from './screens/finance/earningsText';
import { useGameStore } from './store';

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

const cur = (): GameState => useGameStore.getState().game as GameState;

describe('M39 F1: recruiting drive strip (People)', () => {
  it('starts a drive, then shows it running and disables both kinds', () => {
    const g0 = createGame({ seed: 5, difficulty: 'normal' });
    const g = { ...g0, company: { ...g0.company, cash: 5_000_000 } };
    render(<App />);
    act(() => {
      useGameStore.getState().loadGame(g);
      useGameStore.getState().setScreen('people');
    });
    const strip = screen.getByTestId('recruiting-drive');
    const star = within(strip).getByRole('button', { name: /^Star search/ });
    fireEvent.click(star);
    expect(cur().company.recruiting?.kind).toBe('stars');
    expect(cur().company.cash).toBeCloseTo(g.company.cash - driveCost(g, 'stars'), 6);
    expect(within(screen.getByTestId('recruiting-drive')).getByTestId('drive-status')).toHaveTextContent(/Star search: 8 weeks left/);
    for (const b of within(screen.getByTestId('recruiting-drive')).getAllByRole('button')) expect(b).toBeDisabled();
  });
});

describe('M39 E2: moonshot grant (Tech Tree side panel)', () => {
  const shot = gameData.techTree.find((n) => n.moonshot && n.era <= 5);
  const atEra = (era: number): GameState => {
    if (!shot) throw new Error('no moonshot');
    const g0 = createGame({ seed: 5, difficulty: 'normal' });
    const owned = { ...g0.research.owned };
    for (const id of [...shot.prereqs.all, ...shot.prereqs.any]) owned[id] = 0;
    return {
      ...g0,
      world: { ...g0.world, era },
      company: { ...g0.company, cash: 1e15 },
      research: { ...g0.research, owned, queue: [shot.id] },
      finance: { ...g0.finance, valuation: 1e13 },
    };
  };

  it('hidden before era 5; from era 5 it prices the grant and funds up to the cap', () => {
    if (!shot) throw new Error('no moonshot');
    const early = atEra(4);
    act(() => useGameStore.getState().loadGame(early));
    const { container, unmount } = render(<MoonshotGrant game={early} id={shot.id} />);
    expect(container.textContent).toBe('');
    unmount();
    const g = atEra(5);
    act(() => useGameStore.getState().loadGame(g));
    render(<MoonshotGrant game={g} id={shot.id} />);
    const box = screen.getByTestId('moonshot-grant');
    expect(box).toHaveTextContent(/Price/);
    const q = grantQuote(g, shot.id);
    expect(q.reason).toBeNull();
    fireEvent.click(within(box).getByRole('button', { name: /^Fund the rest/ }));
    expect(cur().research.grants[shot.id]).toBeCloseTo(q.capRp, 3);
  });
});

describe('M39 E1: earnings copy', () => {
  it('the standing answer defaults to Talk long-term and the sandbag line names the cost', () => {
    expect(earningsChoiceLabel(DEFAULT_EARNINGS_CHOICE)).toMatch(/long-term/i);
    expect(sandbagText(0)).toBeNull();
    expect(sandbagText(2)).toMatch(/After 2, each costs 1 investor rep/);
    expect(sandbagText(3)).toMatch(/Beats now count 30% less/);
    const g0 = createGame({ seed: 5, difficulty: 'normal' });
    const pub = { ipoTick: 0, shares: 1e6, marketCap: 1e10, sentiment: 1, trendRevenue: 1, trendMargin: 0.1, expectedRevenue: 1, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 0 };
    const g = { ...g0, finance: { ...g0.finance, stage: 'public' as const, public: pub, sandbag: 3 } };
    render(<StandingAnswer game={g} />);
    expect(screen.getByTestId('sandbag')).toHaveTextContent('Conservative answers in a row: 3.');
    expect(screen.getByText(/each fiscal-year end/)).toBeInTheDocument();
  });
});

describe('M39 F2: research queue copy (Tech Tree)', () => {
  it('the queue header explains the payout and a lane node reads "lane"', () => {
    const g0 = createGame({ seed: 5, difficulty: 'normal' });
    const hw = gameData.techTree.find((n) => n.era === 1 && n.discipline === 'hardware' && n.prereqs.all.length === 0 && n.prereqs.any.length === 0 && !n.starting && g0.research.owned[n.id] === undefined);
    const sw = gameData.techTree.find((n) => n.era === 1 && n.discipline === 'software' && n.prereqs.all.length === 0 && n.prereqs.any.length === 0 && !n.starting && g0.research.owned[n.id] === undefined);
    if (!hw || !sw) throw new Error('no era-1 nodes');
    const g = { ...g0, research: { ...g0.research, queue: [hw.id, sw.id], active: [hw.id], lanes: { ...g0.research.lanes, software: sw.id } } };
    render(<App />);
    act(() => {
      useGameStore.getState().loadGame(g);
      useGameStore.getState().setScreen('tech');
    });
    const head = screen.getByText(/^Research queue \(/).closest('.tooltip-host');
    expect(head).not.toBeNull();
    fireEvent.focus(head as Element);
    expect(screen.getByTestId('queue-payout')).toHaveTextContent(`Each tech takes at least ${String(BALANCE.research.minWeeks)} weeks; a full bank opens its own lane.`);
    const queue = screen.getByRole('region', { name: 'Research queue' });
    expect(within(queue).getByText(/^lane, \d+%/)).toBeInTheDocument();
  });
});
