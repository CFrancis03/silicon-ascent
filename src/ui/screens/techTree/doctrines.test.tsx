// M16: doctrine comparison, one ETA for the side panel and the queue, and an honest "Queue doctrine" button.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../../../data';
import { applyAction, createGame, makeContext, researchQueueWhy } from '../../../sim';
import type { GameState } from '../../../sim';
import { useGameStore } from '../../store';
import { describeEffect } from './effects';
import { doctrineCompare, queueEta } from './model';
import { TechTree } from './TechTree';
import { useTreeUi } from './uiStore';

const game = (): GameState => createGame({ seed: 3, difficulty: 'normal' });

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('doctrine comparison (M16)', () => {
  it('lists every option of the group with cost, ETA and state', () => {
    const rows = doctrineCompare(game(), gameData, 'sw_open_source', (n) => n.effects.map((e) => describeEffect(e, gameData)));
    expect(rows?.map((r) => r.id)).toEqual(['sw_open_source', 'sw_proprietary_moat']);
    expect(rows?.every((r) => r.cost > 0 && r.effects.length > 0 && r.state === 'open')).toBe(true);
    expect(rows?.find((r) => r.current)?.id).toBe('sw_open_source');
  });

  it('marks the sibling as blocked once one option is queued', () => {
    const g0 = game();
    const r = applyAction(g0, { type: 'queueResearch', nodeId: 'sw_open_source', index: 0 }, makeContext(g0));
    expect(r.error).toBeNull();
    const rows = doctrineCompare(r.state, gameData, 'sw_open_source', () => []);
    expect(rows?.map((x) => x.state)).toEqual(['queued', 'blockedByQueue']);
    expect(rows?.[1]?.etaWeeks).toBeNull();
  });

  it('the side-panel ETA equals the queue ETA, before and after queueing', () => {
    const g0 = game();
    const hypothetical = queueEta(g0, gameData, 'sw_open_source', 'front');
    const r = applyAction(g0, { type: 'queueResearch', nodeId: 'sw_open_source', index: 0 }, makeContext(g0));
    const real = researchQueueWhy(r.state, gameData).find((w) => w.nodeId === 'sw_open_source')?.etaWeeks ?? null;
    expect(hypothetical).toBe(real);
    expect(queueEta(r.state, gameData, 'sw_open_source')).toBe(real);
  });
});

describe('doctrine side panel (M16)', () => {
  it('says Queue (not Adopt), shows the landing time and a comparison table', () => {
    act(() => {
      useGameStore.getState().loadGame(game());
      useTreeUi.getState().reset();
      useTreeUi.setState({ view: 'tree' });
      useTreeUi.getState().select('sw_open_source');
    });
    render(<TechTree />);
    const btn = screen.getByRole('button', { name: /^Queue doctrine \(first in line, lands in/ });
    expect(screen.queryByRole('button', { name: /Adopt/ })).toBeNull();
    const table = screen.getByRole('table', { name: 'Doctrine comparison' });
    expect(within(table).getAllByRole('row')).toHaveLength(5); // header + effects, cost, lands in, status
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3);
    fireEvent.click(btn);
    expect(screen.getByRole('alertdialog', { name: 'Confirm doctrine' }).textContent).toMatch(/Nothing changes until that research finishes/);
  });
});
