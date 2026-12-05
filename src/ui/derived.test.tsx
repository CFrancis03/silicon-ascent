import { act, fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { createGame, makeContext, queueEvent, step } from '../sim';
import type { GameState, ProductDesign } from '../sim';
import { App } from './App';
import { SCREENS, useGameStore } from './store';
import { useProductsUi } from './screens/products/uiStore';
import { useTreeUi } from './screens/techTree/uiStore';

const DESIGN: ProductDesign = {
  name: 'Garage Kit', categoryId: 'kit_computer', componentIds: ['cpu_8bit', 'mem_sram_4k'], qualityTarget: 50,
  price: 600, businessModel: 'oneTime', targetSegmentId: 'hobbyist', marketingBudget: 0, platformId: null, devMode: 'normal',
};

function launched(): GameState {
  const g = createGame({ seed: 3, difficulty: 'normal' });
  const ctx = makeContext(g);
  let s = step(g, [{ type: 'designProduct', design: DESIGN, team: ['emp-1'] }], ctx);
  for (let i = 0; i < 40; i++) s = step(s, [], ctx);
  return s;
}

/**
 * Convention: every numeric readout (`.num`, big stat/kpi values) must sit inside a Tooltip (which renders
 * `data-derived`), or be explicitly marked `data-plain` (a raw fact such as a date, not a derived number).
 */
const NUMERIC = '.num, .stat-value, .kpi-value, .tt-big';
function untooltipped(root: HTMLElement): string[] {
  const out: string[] = [];
  root.querySelectorAll<HTMLElement>(NUMERIC).forEach((el) => {
    if (el.closest('[data-derived], [data-plain]') || el.querySelector('[data-derived]')) return;
    out.push(`${el.tagName}.${el.className} "${(el.textContent ?? '').slice(0, 40)}"`);
  });
  return out;
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('derived numbers carry tooltips', () => {
  for (const s of SCREENS) {
    it(`screen ${s.id}`, () => {
      const { container } = render(<App />);
      act(() => {
        useGameStore.getState().loadGame(launched());
        useProductsUi.getState().reset();
        useGameStore.getState().setScreen(s.id);
      });
      const main = container.querySelector('main') as HTMLElement;
      expect(untooltipped(main)).toEqual([]);
      const hosts = main.querySelectorAll<HTMLElement>('[data-derived]');
      if (s.id !== 'events' && s.id !== 'tech') expect(hosts.length).toBeGreaterThan(0);
      // The first few tooltips actually open with content.
      Array.from(hosts).slice(0, 5).forEach((h) => {
        fireEvent.focus(h);
        expect(document.getElementById(h.getAttribute('aria-describedby') ?? '')?.textContent?.length ?? 0).toBeGreaterThan(0);
        fireEvent.blur(h);
      });
    });
  }

  it('top bar', () => {
    const { container } = render(<App />);
    act(() => useGameStore.getState().loadGame(launched()));
    expect(untooltipped(container.querySelector('header') as HTMLElement)).toEqual([]);
  });

  it('product detail and designer', () => {
    const g = launched();
    const { container } = render(<App />);
    act(() => {
      useGameStore.getState().loadGame(g);
      useGameStore.getState().setScreen('products');
      useProductsUi.getState().select(g.products[0]?.id ?? null);
    });
    const main = container.querySelector('main') as HTMLElement;
    expect(untooltipped(main)).toEqual([]);
    act(() => useProductsUi.getState().openDesigner());
    expect(untooltipped(main)).toEqual([]);
  });

  it('tech tree side panel', () => {
    const { container } = render(<App />);
    act(() => {
      useGameStore.getState().loadGame(launched());
      useGameStore.getState().setScreen('tech');
      useTreeUi.getState().select('hw_dram_chips');
    });
    const main = container.querySelector('main') as HTMLElement;
    expect(untooltipped(main)).toEqual([]);
  });

  it('score screen and event modal', () => {
    const g = createGame({ seed: 7, difficulty: 'normal' });
    const score = { outcome: 5000, wealth: 1234, tech: 700, market: 300, speed: 800, subtotal: 8034, difficultyMult: 1, total: 8034, legacyPoints: 16, founderWealth: 2_500_000 };
    const { container } = render(<App />);
    act(() => useGameStore.getState().loadGame({ ...g, status: 'won', outcome: { kind: 'victory', path: 'marketCap', tick: 2000 }, victory: { ...g.victory, score } }));
    expect(untooltipped(container.querySelector('main') as HTMLElement)).toEqual([]);
    const ev = queueEvent(g, 'analyst_downgrade', {}, { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal });
    act(() => {
      useGameStore.getState().loadGame(ev);
      useGameStore.getState().tick();
    });
    expect(container.querySelector('.event-modal')).not.toBeNull();
    expect(untooltipped(container.querySelector('.event-modal') as HTMLElement)).toEqual([]);
  });
});
