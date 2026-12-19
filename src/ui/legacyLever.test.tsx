// L7 (Legacy lever) and L19 (Dominance segments by name).
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { createGame, makeContext, step, victoryPaths } from '../sim';
import type { GameState, ProductDesign } from '../sim';
import { VictoryPanel } from './components/VictoryPanel';
import { dominanceSegments } from './dominanceDetail';
import { legacyLever, retireLegacyEffect } from './legacyLever';
import { Products } from './screens/products/Products';
import { useProductsUi } from './screens/products/uiStore';
import { useGameStore } from './store';

const DESIGN: ProductDesign = {
  name: 'Garage Kit', categoryId: 'kit_computer', componentIds: ['cpu_8bit', 'mem_sram_4k'], qualityTarget: 50,
  price: 600, businessModel: 'oneTime', targetSegmentId: 'hobbyist', marketingBudget: 0, platformId: null, devMode: 'normal',
};

/** A live product (the app) hosted on a second live product of yours (the platform): $30 of $100 hosted revenue is yours. */
function platformGame(): GameState {
  const g0 = createGame({ seed: 3, difficulty: 'normal' });
  const ctx = makeContext(g0);
  let s = step(g0, [{ type: 'designProduct', design: DESIGN, team: ['emp-1'] }], ctx);
  for (let i = 0; i < 40; i++) s = step(s, [], ctx);
  const app = s.products[0];
  if (!app) throw new Error('no product');
  const host = { ...app, id: 'host', name: 'Garage OS' };
  const mine = { ...app, platformId: 'host', last: { ...app.last, revenue: 30 } };
  return { ...s, products: [mine, host], market: { ...s.market, hostedRevenue: { ...s.market.hostedRevenue, player: 100 } } };
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('Legacy lever (L7)', () => {
  it('splits hosted revenue into your own apps and third parties', () => {
    const l = legacyLever(platformGame());
    expect(l.onPlatform).toBe(100);
    expect(l.own).toBe(30);
    expect(l.thirdParty).toBe(70);
    expect(l.thirdFrac).toBeCloseTo(0.7, 9);
    expect(l.ownApps.map((a) => a.name)).toEqual(['Garage Kit']);
  });

  it('retiring your own app moves third-party share before -> after (matches the sim rule: third / (hosted - own app))', () => {
    const g = platformGame();
    const e = retireLegacyEffect(g, g.products[0]?.id ?? '');
    expect(e?.before).toBeCloseTo(0.7, 9);
    expect(e?.after).toBeCloseTo(1, 9);
    expect(e?.text).toMatch(/70\.0% -> 100\.0%/);
    expect(retireLegacyEffect(g, 'host')).toBeNull();
    expect(retireLegacyEffect(g, 'nope')).toBeNull();
  });

  it('the Retire confirm says what retiring does to Legacy', () => {
    const g = platformGame();
    act(() => {
      useGameStore.getState().loadGame(g);
      useProductsUi.getState().reset();
    });
    render(<Products />);
    const list = screen.getByRole('region', { name: 'Product list' });
    fireEvent.click(within(list).getByText('Garage Kit'));
    fireEvent.click(screen.getByRole('button', { name: 'Retire' }));
    expect(screen.getByTestId('retire-legacy')).toHaveTextContent(/third-party share 70\.0% -> 100\.0%/);
  });

  it('the Legacy breakdown names your own apps and the lever', () => {
    const g = platformGame();
    render(<VictoryPanel g={g} />);
    const host = screen.getByLabelText('Victory progress').querySelector('[data-path="legacy"] .tooltip-host');
    expect(host).not.toBeNull();
    fireEvent.focus(host as Element);
    const text = document.getElementById(host?.getAttribute('aria-describedby') ?? '')?.textContent ?? '';
    expect(text).toContain('Your own app on your platform: Garage Kit');
    expect(text).toMatch(/Retire your own apps/);
    expect(text).toContain('Third-party share now');
  });
});

describe('Dominance segments (L19)', () => {
  it('names every segment with your share against the requirement, and flags ones too small to count', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const segs = dominanceSegments(g);
    expect(segs.length).toBeGreaterThan(0);
    // The Normal bar: share × dominanceBarMult (M30 L12; M35 tuned Normal above 1).
    const need = Math.min(1, BALANCE.victory.dominance.share * DIFFICULTY.normal.dominanceBarMult);
    for (const s of segs) {
      expect(s.name).not.toBe(s.id);
      expect(s.need).toBeCloseTo(need, 12);
    }
    const tiny = segs.find((s) => !s.counts);
    const doms = victoryPaths(g).find((p) => p.path === 'dominance');
    expect(doms).toBeDefined();
    render(<VictoryPanel g={g} />);
    const host = screen.getByLabelText('Victory progress').querySelector('[data-path="dominance"] .tooltip-host');
    fireEvent.focus(host as Element);
    const text = document.getElementById(host?.getAttribute('aria-describedby') ?? '')?.textContent ?? '';
    for (const s of segs.slice(0, 3)) expect(text).toContain(s.name);
    expect(text).toContain(`% of ${String(Math.round(need * 100))}% needed`);
    if (tiny) expect(text).toContain("doesn't count");
  });

  it('the count of dominated segments equals the sim blocker count', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const ids = Object.keys(g.market.segments);
    const two = new Set(ids.slice(0, 2));
    const forced: GameState = {
      ...g,
      world: { ...g.world, era: 5 },
      market: { ...g.market, segmentShares: Object.fromEntries(ids.map((id) => [id, { ...(g.market.segmentShares[id] ?? {}), player: two.has(id) ? 0.9 : 0.01 }])) },
    };
    const n = dominanceSegments(forced).filter((s) => s.dominated).length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(BALANCE.victory.dominance.segments);
    const blocker = victoryPaths(forced).find((p) => p.path === 'dominance')?.blocker ?? '';
    expect(blocker).toContain(`${String(n)} of ${String(BALANCE.victory.dominance.segments)} segments`);
  });
});
