// L5: a failed moonshot roll stops the clock and opens a report that names the moonshot, its chance and what raises it.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { createGame, moonshotChance } from '../sim';
import type { GameState } from '../sim';
import { BALANCE } from '../data/balance';
import { App } from './App';
import { moonshotFailures } from './moonshotNotice';
import { useGameStore } from './store';

const agi = gameData.techTree.find((n) => n.moonshot?.victory === 'agi');

/** A company one tick from rolling AGI: everything else owned, RP banked, AGI queued and fully funded. */
function readyToRoll(seed: number): GameState {
  if (!agi) throw new Error('no agi');
  const g = createGame({ seed, difficulty: 'normal' });
  const owned: Record<string, number> = {};
  for (const n of gameData.techTree) if (n.id !== agi.id && n.moonshot === null) owned[n.id] = 1;
  // Keep two chance techs unowned so the report has something to recommend.
  const keep = agi.moonshot?.related.filter((r) => !agi.prereqs.all.includes(r.nodeId)).slice(-2).map((r) => r.nodeId) ?? [];
  for (const k of keep) delete owned[k];
  const big = 1e12;
  return {
    ...g,
    world: { ...g.world, era: 6 },
    research: {
      ...g.research,
      owned,
      queue: [agi.id],
      progress: { [agi.id]: big },
      banks: { hardware: big, software: big, networking: big, data: big, design: big },
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('failed moonshot report', () => {
  it('moonshotFailures reports the chance, what raises it and the techs to queue', () => {
    if (!agi?.moonshot) throw new Error('no agi');
    const before = readyToRoll(1);
    const rec = { attempts: 1, cooldownUntil: before.tick + 26, completed: false };
    const after: GameState = { ...before, research: { ...before.research, queue: [], moonshots: { [agi.id]: rec } } };
    const [n, ...rest] = moonshotFailures(before, after, gameData);
    expect(rest).toHaveLength(0);
    expect(n?.name).toBe(agi.name);
    expect(n?.chance).toBeCloseTo(moonshotChance(agi, before.research, BALANCE.victory.moonshot), 9);
    expect(n?.text).toContain(`${agi.name} failed`);
    expect(n?.text).toMatch(/\d+% chance/);
    expect(n?.raisers.length).toBe(2);
    expect(n?.chanceWithAll).toBeGreaterThan(n?.chance ?? 1);
    expect(n?.queueIds.at(-1)).toBe(agi.id);
    for (const r of n?.raisers ?? []) expect(n?.queueIds).toContain(r.id);
    // No new attempt, no report.
    expect(moonshotFailures(after, after, gameData)).toHaveLength(0);
  });

  it('stops the clock, opens the dialog, and queues the chance techs on request', () => {
    if (!agi) throw new Error('no agi');
    render(<App />);
    let found = false;
    for (let seed = 1; seed <= 40 && !found; seed++) {
      act(() => useGameStore.getState().loadGame(readyToRoll(seed)));
      act(() => useGameStore.getState().setSpeed(4));
      act(() => useGameStore.getState().tick());
      found = useGameStore.getState().moonshotNotice !== null;
    }
    expect(found).toBe(true);
    expect(useGameStore.getState().speed).toBe(0);
    const dlg = screen.getByRole('alertdialog', { name: `${agi.name} failed` });
    expect(dlg.textContent).toMatch(/chance/);
    // The clock stays stopped until the report is closed.
    act(() => useGameStore.getState().setSpeed(4));
    expect(useGameStore.getState().speed).toBe(0);
    fireEvent.click(screen.getByTestId('moonshot-queue'));
    const q = useGameStore.getState().game?.research.queue ?? [];
    expect(q).toContain(agi.id);
    expect(q.length).toBeGreaterThan(1);
    expect(useGameStore.getState().moonshotNotice).toBeNull();
    act(() => useGameStore.getState().setSpeed(1));
    expect(useGameStore.getState().speed).toBe(1);
  });
});
