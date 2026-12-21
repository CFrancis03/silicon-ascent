// UI side of the M39 chunk 3 review: under market.service support over capacity is never shown as turned-away demand,
// and a served support product's per-sale economics include the outsourced service (m39-living-market.md §C).
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { capacityUtilization, createGame, fulfillmentRate } from '../sim';
import type { ChannelCapacity, GameState } from '../sim';
import { emptyMarketResult } from '../sim/products';
import { makeProduct } from '../sim/test-utils';
import { fmtPct } from './format';
import { usePrefs } from './prefs';
import { capacityStatus } from './screens/market/tabStatus';
import { ProductDetailPanel } from './screens/products/ProductDetail';
import { useGameStore } from './store';
import { tipById } from './tutorial/tips';

const SUB = gameData.categories.find((c) => c.kind === 'software' && c.businessModels.includes('subscription'));
if (!SUB) throw new Error('no subscription category');

const served: ChannelCapacity = { cap: 100, inHouse: 100, contract: 0, limit: 0, fee: 0, load: 5000, fill: 1, outsourced: 0.98, serviceCost: 3000, outsourcedCost: 2940 };

function game(): GameState {
  const g = createGame({ seed: 5, difficulty: 'normal' });
  const p = makeProduct({
    id: 's', name: 'Cloud One', categoryId: SUB?.id ?? '', componentIds: [], businessModel: 'subscription', price: 100,
    stage: 'maturity', launchedTick: 0, users: 1000, last: { ...emptyMarketResult(), demand: 5000, revenue: 2000, cogs: 1000 },
  });
  return { ...g, products: [p], market: { ...g.market, capacity: { ...g.market.capacity, support: served } } };
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});
afterEach(cleanup);

describe('review 2: support over capacity', () => {
  it('raises no turned-away badge and no capacity tip', () => {
    const g = game();
    expect(capacityUtilization(g).channels.support.utilization).toBeGreaterThan(1);
    const status = capacityStatus(capacityUtilization(g));
    expect(status.level).toBeNull();
    expect(status.issues).toEqual([]);
    const tip = tipById('capacity');
    expect(tip?.level ? tip.level(g) : 'missing').toBeNull();
  });
});

describe('review 5: product screen', () => {
  it.each(['simple', 'detailed'] as const)('%s view: shows the team coverage, not a support shortfall', (view) => {
    act(() => {
      useGameStore.getState().loadGame(game());
      usePrefs.getState().setView(view);
    });
    render(<ProductDetailPanel productId="s" />);
    if (view === 'simple') fireEvent.click(screen.getByRole('button', { name: /More/ }));
    const section = screen.getByRole('region', { name: 'Channel capacity', hidden: true });
    expect(section).toHaveTextContent('2% in-house');
    expect(section).not.toHaveTextContent('Utilization');
    expect(screen.queryByRole('meter', { name: 'Channel utilization', hidden: true })).toBeNull();
  });

  it('the service rate the screen uses is far above the flat 4% when most users are outsourced', () => {
    expect(fulfillmentRate(game(), 's').rate).toBeGreaterThan(0.3);
    expect(fmtPct(fulfillmentRate(game(), 's').rate)).not.toBe(fmtPct(0.04));
  });
});
