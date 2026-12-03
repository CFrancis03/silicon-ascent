import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../../../data';
import { createGame } from '../../../sim';
import type { GameState } from '../../../sim';
import { useGameStore } from '../../store';
import { TechTree } from './TechTree';
import { useTreeUi } from './uiStore';

function load(mutate?: (g: GameState) => GameState): void {
  act(() => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    useGameStore.getState().loadGame(mutate ? mutate(g) : g);
    useTreeUi.getState().reset();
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
    expect(el?.getAttribute('title')).toMatch(/Open Source|adopted/i);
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

describe("initial camera", () => {
  it("opens at readable zoom (100%) on a fresh tree", () => {
    load();
    render(<TechTree />);
    expect(useTreeUi.getState().camera.k).toBe(1);
    expect(screen.getByLabelText("Zoom level")).toHaveTextContent("100%");
  });
});
