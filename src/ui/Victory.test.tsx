import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { createGame, queueEvent } from '../sim';
import type { GameState, ScoreBreakdown } from '../sim';
import { App } from './App';
import { useGameStore } from './store';

const SCORE: ScoreBreakdown = {
  outcome: 5000, wealth: 1234, tech: 700, market: 300, speed: 800, subtotal: 8034, difficultyMult: 1, total: 8034, legacyPoints: 16, founderWealth: 2_500_000,
};

function load(g: GameState) {
  act(() => useGameStore.getState().loadGame(g));
}

function withQueuedEvent(): GameState {
  const base = createGame({ seed: 7, difficulty: 'normal' });
  return queueEvent(base, 'analyst_downgrade', {}, { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal });
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('event modal', () => {
  it('pauses on a non-offer event, resolves a choice, then resumes', () => {
    render(<App />);
    load(withQueuedEvent());
    act(() => useGameStore.getState().setSpeed(1));
    expect(useGameStore.getState().speed).toBe(1);
    act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().game?.events.pending?.eventId).toBe('analyst_downgrade');
    expect(useGameStore.getState().speed).toBe(0);
    const dialog = screen.getByRole('alertdialog', { name: 'An Analyst Downgrades You' });
    // M39 #13: focus lands on a choice, not on the "decide within" tooltip trigger that would open over the text.
    expect(document.activeElement?.tagName).toBe('BUTTON');
    expect(dialog.contains(document.activeElement)).toBe(true);
    // Cannot resume while pending.
    act(() => useGameStore.getState().setSpeed(2));
    expect(useGameStore.getState().speed).toBe(0);
    const buttons = dialog.querySelectorAll('button');
    expect(buttons.length).toBeGreaterThan(0);
    fireEvent.click(buttons[0] as HTMLElement);
    expect(useGameStore.getState().game?.events.pending).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useGameStore.getState().game?.events.history.at(-1)?.eventId).toBe('analyst_downgrade');
    act(() => useGameStore.getState().setSpeed(2));
    expect(useGameStore.getState().speed).toBe(2);
  });

  it('events screen lists the past event and choice', () => {
    render(<App />);
    load(withQueuedEvent());
    act(() => useGameStore.getState().tick());
    fireEvent.click(screen.getByRole('alertdialog').querySelector('button') as HTMLElement);
    fireEvent.keyDown(window, { key: 'e' });
    expect(screen.getByLabelText('Event history')).toHaveTextContent('An Analyst Downgrades You');
  });
});

describe('dialog stacking (L26)', () => {
  it('a queued offer waits behind the pending event: one dialog at a time', () => {
    render(<App />);
    const ctx = { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal };
    let g = createGame({ seed: 7, difficulty: 'normal' });
    g = queueEvent(g, 'analyst_downgrade', {}, ctx);
    const rival = g.rivals[0];
    if (!rival) throw new Error('no rival');
    load(g);
    act(() => useGameStore.getState().tick());
    expect(useGameStore.getState().game?.events.pending?.eventId).toBe('analyst_downgrade');
    // Put an offer in the queue behind the pending event.
    act(() => {
      const cur = useGameStore.getState().game as GameState;
      const withOffer = queueEvent(cur, 'rival_acquisition_offer', { rivalId: rival.id, amount: 1e6 }, ctx);
      useGameStore.getState().loadGame(withOffer);
    });
    expect(useGameStore.getState().game?.events.queue.some((e) => e.eventId === 'rival_acquisition_offer')).toBe(true);
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    expect(screen.getByRole('alertdialog', { name: 'An Analyst Downgrades You' })).toBeInTheDocument();
  });
});

describe('dashboard victory panel', () => {
  it('shows each path', () => {
    render(<App />);
    load(createGame({ seed: 7, difficulty: 'normal' }));
    const panel = screen.getByLabelText('Victory progress');
    for (const name of ['Market cap', 'Dominance', 'Moonshot', 'Legacy']) expect(panel).toHaveTextContent(name);
  });
});

describe('score screen', () => {
  it('shows a victory', () => {
    render(<App />);
    const g = createGame({ seed: 7, difficulty: 'normal' });
    load({ ...g, status: 'won', outcome: { kind: 'victory', path: 'marketCap', tick: 2000 }, victory: { ...g.victory, score: SCORE } });
    expect(screen.getByText('Victory: Market cap')).toBeInTheDocument();
    expect(screen.getByLabelText('Total score')).toHaveTextContent('8,034');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // How you won: the path's rule and its key figures.
    const how = screen.getByLabelText('How you won');
    expect(how).toHaveTextContent(/Held a company value of .* while public for 13 weeks/);
    expect(how).toHaveTextContent('Peak company value');
    // The clock is final: speed controls are gone and the keys do nothing.
    expect(screen.queryByRole('button', { name: '2x' })).toBeNull();
    expect(screen.getByText('Run over')).toBeInTheDocument();
    expect(screen.getByText('Final')).toBeInTheDocument();
    act(() => useGameStore.getState().setSpeed(4));
    expect(useGameStore.getState().speed).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'New game' }));
    expect(useGameStore.getState().game).toBeNull();
  });

  it('names the moonshot that won (L5)', () => {
    render(<App />);
    const g = createGame({ seed: 7, difficulty: 'normal' });
    load({
      ...g,
      status: 'won',
      outcome: { kind: 'victory', path: 'moonshot', tick: 3000 },
      research: { ...g.research, victoryMoonshot: 'agi' },
      victory: { ...g.victory, score: SCORE },
    });
    expect(screen.getByRole('heading', { name: /Victory: Moonshot \(.*General.*\)/ })).toBeInTheDocument();
    expect(screen.getByLabelText('How you won')).toHaveTextContent('Victory moonshot');
  });

  it('shows a defeat with its reason', () => {
    render(<App />);
    const g = createGame({ seed: 7, difficulty: 'normal' });
    load({ ...g, status: 'lost', outcome: { kind: 'defeat', reason: 'bankruptcy', tick: 300 }, victory: { ...g.victory, score: { ...SCORE, outcome: 0, speed: 0, total: 900, legacyPoints: 1 } } });
    expect(screen.getByText('Defeat')).toBeInTheDocument();
    expect(screen.getByText(/Bankruptcy/)).toBeInTheDocument();
    expect(screen.getByLabelText('Total score')).toHaveTextContent('900');
  });

  it('explains a bankruptcy from the last half-year and dates the end like the header (M24 F1)', () => {
    render(<App />);
    const g = createGame({ seed: 7, difficulty: 'normal' });
    const cash = Array.from({ length: 30 }, (_, i) => 20_000 - i * 800);
    const revenue = Array.from({ length: 30 }, (_, i) => 2600 - i * 40);
    load({
      ...g,
      tick: 304,
      status: 'lost',
      outcome: { kind: 'defeat', reason: 'bankruptcy', tick: 300 },
      history: { ...g.history, cash, revenue },
      victory: { ...g.victory, score: { ...SCORE, outcome: 0, speed: 0, total: 900, legacyPoints: 1 } },
    });
    // M31: a bankruptcy shows the post-mortem (headline + its biggest causes) instead of the generic lines.
    const pm = screen.getByTestId('post-mortem');
    expect(pm).toHaveTextContent(/Cash ran out over \d+ weeks/);
    const header = document.querySelector('.date-era time')?.textContent ?? '';
    expect(header).not.toBe('');
    expect(screen.getByText(/The run ended on/)).toHaveTextContent(header);
  });
});

describe('score build (L14)', () => {
  it('lists every part with its points and share, and the parts add up to the subtotal', () => {
    render(<App />);
    const g = createGame({ seed: 7, difficulty: 'normal' });
    const sc = { ...SCORE, subtotal: SCORE.outcome + SCORE.wealth + SCORE.tech + SCORE.market + SCORE.speed };
    load({ ...g, status: 'won', outcome: { kind: 'victory', path: 'marketCap', tick: 2000 }, victory: { ...g.victory, score: { ...sc, total: sc.subtotal } } });
    const panel = screen.getByLabelText('How the score was built');
    for (const part of ['outcome', 'wealth', 'tech', 'market', 'speed']) expect(panel.querySelector(`[data-part="${part}"]`)).not.toBeNull();
    expect(panel).toHaveTextContent(`A flat ${BALANCE.victory.score.outcomeBase.victory.toLocaleString('en-US')} for winning`);
    expect(panel).toHaveTextContent(/founder wealth \$2\.5M/);
    expect(panel).toHaveTextContent(/biggest/);
    const shares = Array.from(panel.querySelectorAll('[data-part] td:nth-child(3)')).map((c) => parseFloat(c.textContent ?? '0'));
    expect(shares.reduce((a, b) => a + b, 0)).toBeGreaterThan(97);
    expect(shares.reduce((a, b) => a + b, 0)).toBeLessThan(103);
  });
});

/** An era-6 company 10 weeks before the end with no holds and no research: every victory path is out of reach. */
function lostCause(era = 6): GameState {
  const g = createGame({ seed: 7, difficulty: 'hard' });
  return {
    ...g,
    tick: BALANCE.time.endTick - 10,
    world: { ...g.world, era },
    company: { ...g.company, rpRate: { hardware: 0, software: 0, networking: 0, data: 0, design: 0 } },
    victory: { ...g.victory, stats: { ...g.victory.stats, peakProgress: 0.7 } },
  };
}

describe('Retire now (M28 C12)', () => {
  it('is hidden before era 6 and disabled while a path can still finish', () => {
    render(<App />);
    load(lostCause(5));
    expect(screen.queryByTestId('retire-now')).toBeNull();
    // M29 L1: a hopeless run now opens Retire about a share climb before the end, so keep one path alive: a
    // Dominance hold four weeks from done.
    const live = lostCause();
    load({ ...live, tick: BALANCE.time.endTick - 150, victory: { ...live.victory, dominanceWeeks: BALANCE.victory.dominance.holdWeeks - 4 } });
    expect(screen.getByRole('button', { name: 'Retire now' })).toBeDisabled();
  });

  it('L15: far from the end it is one line of text, not a disabled button', () => {
    render(<App />);
    load({ ...lostCause(), tick: BALANCE.time.endTick - 400 });
    expect(screen.queryByRole('button', { name: 'Retire now' })).toBeNull();
    expect(screen.getByTestId('retire-now')).toHaveTextContent(/Retire now opens later \(400 weeks to the end\)/);
  });

  it('asks to confirm with a score preview, then ends the run as retired with the near miss on the score screen', () => {
    render(<App />);
    load(lostCause());
    expect(screen.getAllByText('(out of reach)').length).toBe(4);
    fireEvent.click(screen.getByRole('button', { name: 'Retire now' }));
    const preview = screen.getByTestId('retire-preview');
    expect(preview).toHaveTextContent(/1,500 for retiring \+ 600 near miss \+ 50% of/);
    expect(useGameStore.getState().game?.status).toBe('running');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm: Retire now' }));
    const g = useGameStore.getState().game;
    expect(g?.outcome).toEqual({ kind: 'defeat', reason: 'retired', tick: BALANCE.time.endTick - 10 });
    expect(screen.getByText(/You retired: no victory was left within reach/)).toBeInTheDocument();
    const parts = screen.getByLabelText('How the score was built');
    expect(parts.querySelector('[data-part="nearMiss"]')).not.toBeNull();
    expect(parts).toHaveTextContent(/Counted at 50% for a loss/);
  });
});
