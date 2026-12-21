import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../../../data';
import { createGame } from '../../../sim';
import type { GameState } from '../../../sim';
import { useHotkeys } from '../../hooks';
import { useGameStore } from '../../store';
import { makeSyntheticTree } from './fixtures';
import { computeViews } from './model';
import type { NodeView } from './model';
import { TechTree } from './TechTree';
import { TreeView } from './TreeView';
import { treePerf } from './treeShared';
import { useTreeUi } from './uiStore';

function load(mutate?: (g: GameState) => GameState): void {
  act(() => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    useGameStore.getState().loadGame(mutate ? mutate(g) : g);
    useTreeUi.getState().reset();
    useTreeUi.setState({ view: 'tree' });
  });
}
beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('tree view', () => {
  it('doctrine fork: the locked option renders locked with a slash and a dashed branch', () => {
    load((g) => ({
      ...g,
      research: { ...g.research, doctrines: { licensing: 'sw_open_source' }, locked: { sw_proprietary_moat: 'licensing' }, owned: { ...g.research.owned, sw_open_source: 0 } },
    }));
    const { container } = render(<TechTree />);
    const el = container.querySelector('[data-node="sw_proprietary_moat"]');
    expect(el?.classList.contains('tt-st-doctrineLocked')).toBe(true);
    expect(el?.querySelector('.tt-slash')).not.toBeNull();
    expect(container.querySelectorAll('.tt-edge-locked').length).toBeGreaterThan(0);
  });

  it('labels, one tab stop, arrow navigation, Escape leaves focus branch', () => {
    load();
    function Harness() {
      useHotkeys();
      return <TechTree />;
    }
    act(() => useGameStore.getState().setScreen('tech'));
    const { container } = render(<Harness />);
    const nodes = [...container.querySelectorAll<HTMLElement>('.tt-node')];
    expect(nodes.length).toBe(gameData.techTree.length);
    for (const n of nodes) {
      const l = n.getAttribute('aria-label') ?? '';
      expect(l).toMatch(/, (tech|process|doctrine|moonshot), (Hardware|Software|Networking|Data\/AI|Design), era [1-6], /);
      if (n.dataset.status !== 'owned') expect(l).toMatch(/cost \S+ RP/);
    }
    expect(container.querySelectorAll('.tt-node[tabindex="0"]')).toHaveLength(1);
    const start = container.querySelector<HTMLElement>('[data-node="hw_floppy"]') as HTMLElement;
    act(() => start.focus());
    expect(container.querySelectorAll('.tt-node[tabindex="0"]')).toHaveLength(1);
    expect(start.getAttribute('tabindex')).toBe('0');
    fireEvent.keyDown(start, { key: 'ArrowUp' });
    const now = document.activeElement as HTMLElement;
    expect(now.dataset.node).not.toBe('hw_floppy');
    const a = gameData.techTree.find((n) => n.id === 'hw_floppy');
    const b = gameData.techTree.find((n) => n.id === now.dataset.node);
    expect(b?.discipline).toBe(a?.discipline);
    // Esc clears the focus branch (global handler).
    act(() => useTreeUi.getState().setFocusBranch('hardware'));
    expect(container.querySelector('.tt-canvas')?.getAttribute('data-focus')).toBe('hardware');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useTreeUi.getState().focusBranch).toBeNull();
  });

  it('L toggles to the old grid and back; hooks exist in both views', () => {
    load();
    const { container } = render(<TechTree />);
    expect(container.querySelector('.tt-viewport-tree')).not.toBeNull();
    fireEvent.keyDown(window, { key: 'l' });
    expect(useTreeUi.getState().view).toBe('list');
    expect(localStorage.getItem('sa.tech.view')).toBe('list');
    expect(container.querySelector('.tt-viewport-tree')).toBeNull();
    expect(container.querySelector('.tt-lane')).not.toBeNull();
    for (const sel of ['.tt-viewport', '[data-tour="tech-graph"]', '[data-tour="tech-search"]', '[data-tour="tech-side-panel"]', '[data-tour="research-queue"]', '.tt-node.tt-type-tech[data-status]']) {
      expect(container.querySelector(sel), sel).not.toBeNull();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Tree' }));
    expect(container.querySelector('.tt-viewport-tree')).not.toBeNull();
    for (const sel of ['.tt-viewport', '[data-tour="tech-graph"]', '.tt-node.tt-type-tech[data-status]', '.tt-node.tt-type-doctrine', '.tt-node.tt-type-moonshot']) {
      expect(container.querySelector(sel), sel).not.toBeNull();
    }
  });

  it('Q queues a tech but only selects a doctrine, so the lock-out confirm cannot be skipped', () => {
    load();
    const { container } = render(<TechTree />);
    const doctrine = container.querySelector<HTMLElement>('[data-node="sw_open_source"]');
    expect(doctrine).not.toBeNull();
    fireEvent.keyDown(doctrine!, { key: 'q' });
    expect(useGameStore.getState().game?.research.queue).not.toContain('sw_open_source');
    expect(useTreeUi.getState().selected).toBe('sw_open_source');
    const views = computeViews(useGameStore.getState().game!, gameData);
    const tech = [...views].find(([id, v]) => v.status === 'available' && gameData.techTree.find((n) => n.id === id)?.type === 'tech')?.[0];
    expect(tech).toBeDefined();
    fireEvent.keyDown(container.querySelector<HTMLElement>(`[data-node="${tech!}"]`)!, { key: 'q' });
    expect(useGameStore.getState().game?.research.queue).toContain(tech);
  });

  it('a new run resets selection, focus and camera but keeps the Tree/List choice', () => {
    load();
    act(() => {
      useTreeUi.getState().setView('list');
      useTreeUi.getState().select('sw_open_source');
      useTreeUi.getState().setFocusBranch('software');
    });
    act(() => {
      useGameStore.getState().newGame({ seed: 4, difficulty: 'normal' });
    });
    const s = useTreeUi.getState();
    expect(s.selected).toBeNull();
    expect(s.focusBranch).toBeNull();
    expect(s.view).toBe('list');
  });

  it('era groups are labelled for screen readers, starting from era 1', () => {
    load();
    const { container } = render(<TechTree />);
    const groups = [...container.querySelectorAll('.tt-era')].map((g) => g.getAttribute('aria-label'));
    expect(groups[0]).toBe('Era 1: Garage');
    expect(groups[2]).toBe('Era 3: Network');
    expect(groups[groups.length - 1]).toBe('Moonshots');
  });
});

describe('tree view performance (300-node fixture)', () => {
  const data = makeSyntheticTree(gameData, 300);
  const game = createGame({ seed: 3, difficulty: 'normal' });
  const views = computeViews(game, data);
  const costs = new Map(data.techTree.map((n) => [n.id, '10']));
  const props = { data, costs, queuePos: new Map<string, number>(), matches: null, pathIds: new Set<string>(), era: 1 };

  it('pan steps re-render no badges; one status change re-renders one badge; lit layer only on owned change', async () => {
    act(() => useTreeUi.getState().reset());
    const { container, rerender } = render(<TreeView {...props} views={views} />);
    const vp = container.querySelector('.tt-viewport') as HTMLElement;
    const b0 = treePerf.badgeRenders;
    const t0 = (container.querySelector('.tt-canvas') as HTMLElement).style.transform;
    for (let i = 0; i < 20; i++) fireEvent.keyDown(vp, { key: 'ArrowLeft' });
    expect(treePerf.badgeRenders - b0).toBe(0);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    expect((container.querySelector('.tt-canvas') as HTMLElement).style.transform).not.toBe(t0);
    expect(treePerf.badgeRenders - b0).toBe(0);
    // A new views map with identical content: nothing re-renders.
    const lit0 = treePerf.litRenders;
    rerender(<TreeView {...props} views={new Map(views)} />);
    expect(treePerf.badgeRenders - b0).toBe(0);
    expect(treePerf.litRenders).toBe(lit0);
    // One node starts researching.
    const target = [...views].find(([, v]) => v.status === 'locked')?.[0] as string;
    const next = new Map<string, NodeView>(views);
    next.set(target, { ...(views.get(target) as NodeView), status: 'researching', progressPct: 10 });
    rerender(<TreeView {...props} views={next} />);
    expect(treePerf.badgeRenders - b0).toBe(1);
    expect(treePerf.litRenders).toBe(lit0);
    // The owned set grows: the lit layer renders once.
    const owned = new Map(next);
    owned.set(target, { ...(next.get(target) as NodeView), status: 'owned', progressPct: 100 });
    rerender(<TreeView {...props} views={owned} />);
    expect(treePerf.litRenders).toBe(lit0 + 1);
  });
});
