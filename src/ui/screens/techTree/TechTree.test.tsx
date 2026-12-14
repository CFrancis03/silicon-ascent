import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../../../data';
import { createGame } from '../../../sim';
import type { GameState } from '../../../sim';
import { useGameStore } from '../../store';
import { NODE_W, initialCamera, treeLayout } from './layout';
import { TechTree } from './TechTree';
import { treeLayout as treeLayoutV2 } from './treeLayout';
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

describe('tech tree screen', () => {
  it('renders all lanes and the era-1 nodes', () => {
    load();
    const { container } = render(<TechTree />);
    const text = container.querySelector('.tt-svg')?.textContent ?? '';
    for (const lane of ['Hardware', 'Software', 'Networking', 'Data / AI', 'Design']) expect(text).toContain(lane);
    for (const n of gameData.techTree.filter((x) => x.era === 1)) {
      expect(container.querySelector(`[data-node="${n.id}"]`)).not.toBeNull();
    }
    expect(container.querySelectorAll('[data-node]').length).toBe(gameData.techTree.length);
  });

  it('search highlights matches and dims the rest', () => {
    load();
    const { container } = render(<TechTree />);
    fireEvent.change(screen.getByLabelText('Search technologies'), { target: { value: 'Dense DRAM' } });
    const hit = container.querySelector('[data-node="hw_dram_chips"]');
    expect(hit?.className).toContain('is-match');
    expect(container.querySelector('[data-node="hw_floppy"]')?.className).toContain('is-dim');
  });

  it('selecting a node shows its panel with prerequisites', () => {
    load();
    const { container } = render(<TechTree />);
    fireEvent.click(container.querySelector('[data-node="hw_dram_chips"]') as Element);
    const panel = screen.getByRole('region', { name: /Details: Dense DRAM Modules/ });
    expect(within(panel).getByText('Prerequisites')).toBeInTheDocument();
    expect(within(panel).getByText('Hobbyist Microprocessor Boards')).toBeInTheDocument();
    expect(within(panel).getByText('Research cost')).toBeInTheDocument();
  });

  it('doctrine-locked nodes render locked with the reason', () => {
    load((g) => ({
      ...g,
      research: {
        ...g.research,
        doctrines: { licensing: 'sw_open_source' },
        locked: { sw_proprietary_moat: 'licensing' },
        owned: { ...g.research.owned, sw_open_source: 0 },
      },
    }));
    const { container } = render(<TechTree />);
    const el = container.querySelector('[data-node="sw_proprietary_moat"]');
    expect(el?.getAttribute('data-status')).toBe('doctrineLocked');
    expect(el?.getAttribute('aria-label')).toMatch(/Open Source|adopted/i);
    fireEvent.mouseEnter(el as Element);
    expect(screen.getByRole('tooltip').textContent).toMatch(/Open Source|adopted/i);
    expect(el?.getAttribute('aria-describedby')).toBe('tt-hover-hint');
    fireEvent.mouseLeave(el as Element);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('path to target highlights missing prerequisites', () => {
    load();
    const { container } = render(<TechTree />);
    fireEvent.click(container.querySelector('[data-node="hw_pc_platform"]') as Element);
    fireEvent.click(screen.getByRole('button', { name: 'Set as target' }));
    expect(container.querySelector('[data-node="hw_pc_platform"]')?.className).toContain('is-path');
    expect(container.querySelector('[data-node="hw_16bit_cpu"]')?.className).toContain('is-path');
    expect(screen.getByText(/Path to Open-Architecture/)).toBeInTheDocument();
  });
});

describe("initial camera (list view)", () => {
  it("opens at a readable zoom that frames the era-1 nodes of every lane", () => {
    load();
    act(() => useTreeUi.getState().setView('list'));
    render(<TechTree />);
    const k = useTreeUi.getState().cameras.list.k;
    expect(k).toBeGreaterThanOrEqual(0.5);
    expect(k).toBeLessThanOrEqual(1);
    expect(screen.getByLabelText("Zoom level")).toHaveTextContent(`${String(Math.round(k * 100))}%`);
  });

  it("initialCamera keeps every lane's era-1 nodes inside the viewport", () => {
    const layout = treeLayout(gameData);
    const w = 1100;
    const h = 700;
    const cam = initialCamera(layout, new Map(), w, h);
    for (const p of layout.placed.values()) {
      if (p.node.era !== 1) continue;
      expect(p.x * cam.k + cam.x).toBeGreaterThanOrEqual(-1);
      expect((p.x + NODE_W) * cam.k + cam.x).toBeLessThanOrEqual(w + 1);
      expect(p.y * cam.k + cam.y).toBeGreaterThanOrEqual(-1);
    }
  });
});

describe('initial camera (tree view)', () => {
  it('fits the full width with the root edge at the bottom', () => {
    load();
    render(<TechTree />);
    const c = useTreeUi.getState().cameras.tree;
    expect(c.k).toBeGreaterThanOrEqual(0.3);
    expect(c.k).toBeLessThanOrEqual(1);
    const layout = treeLayoutV2(gameData);
    // The bottom of the content sits at (or just inside) the bottom of the 600 px fallback viewport.
    expect(layout.height * c.k + c.y).toBeLessThanOrEqual(600);
    expect(layout.height * c.k + c.y).toBeGreaterThan(560);
  });

  it('a queue item stalled on an unqueued prerequisite offers to queue it first (M26 M4)', () => {
    const g0 = createGame({ seed: 3, difficulty: 'normal' });
    const node = gameData.techTree.find(
      (n) => n.type === 'tech' && !(n.id in g0.research.owned) && n.prereqs.all.length === 1 && n.prereqs.any.length === 0 && !((n.prereqs.all[0] ?? '') in g0.research.owned),
    );
    const pre = gameData.techTree.find((n) => n.id === node?.prereqs.all[0]);
    expect(node && pre).toBeTruthy();
    if (!node || !pre) return;
    load((g) => ({ ...g, research: { ...g.research, queue: [node.id] } }));
    render(<TechTree />);
    const queue = screen.getByRole('region', { name: 'Research queue' });
    fireEvent.click(within(queue).getByRole('button', { name: `Queue ${pre.name} first` }));
    expect((useGameStore.getState().game as GameState).research.queue).toEqual([pre.id, node.id]);
  });
});
