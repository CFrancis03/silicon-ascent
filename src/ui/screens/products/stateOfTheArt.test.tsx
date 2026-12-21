// M39 B/C UI: the designer's "State of the art" row and the product tooltips' service split.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../../../data';
import { createGame, productService } from '../../../sim';
import type { BusinessModel, GameState } from '../../../sim';
import { liveProduct, marketGame, runMarket } from '../../../sim/test-utils';
import { fmtMoneyExact } from '../../format';
import { useGameStore } from '../../store';
import { Products } from './Products';
import { serviceRows } from './serviceRows';
import { useProductsUi } from './uiStore';

function load(g: GameState): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    useProductsUi.getState().reset();
  });
}

/** A live subscription service with far more users than the team can serve, after one market week. */
function served(): GameState {
  const model: BusinessModel = 'subscription';
  const cat = gameData.categories.find((c) => c.kind === 'software' && c.businessModels.includes(model));
  if (!cat) throw new Error('no subscription category');
  const comps = cat.slots.filter((s) => s.required).map((s) => gameData.components.find((c) => c.slot === s.id && c.categories.includes(cat.id))?.id as string);
  const seg = gameData.segments.find((s) => !s.requiresUnlock && s.eras.some((e) => (e.categoryMix[cat.id] ?? 0) > 0));
  const era = (seg?.eras.findIndex((e) => (e.categoryMix[cat.id] ?? 0) > 0) ?? 0) + 1;
  const p = liveProduct({ id: 'svc-1', name: 'Cloudy', categoryId: cat.id, componentIds: comps, businessModel: model, price: 20, users: 5e5, targetSegmentId: seg?.id ?? '' });
  const g = marketGame(gameData, [p]);
  const low = { ...g, company: { ...g.company, functions: { ...g.company.functions, support: 1 } }, world: { ...g.world, era } };
  return runMarket(low, 1, gameData);
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('designer "State of the art" row', () => {
  it('shows the design against the bar, with a percentage and a breakdown', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    const row = screen.getByTestId('state-of-art');
    expect(row).toHaveTextContent('State of the art');
    expect(row).toHaveTextContent(/\d+%/);
    expect(row).toHaveTextContent(/your features score [\d,.]+; the bar is [\d,.]+\./);
    fireEvent.focus(within(row).getByText(/^\d+%$/));
    expect(screen.getByRole('tooltip')).toHaveTextContent('Best known required parts');
  });
});

describe('product tooltips split the service cost', () => {
  it('rows add up to the product cogs', () => {
    const g = served();
    const s = productService(g, 'svc-1');
    const p = g.products[0];
    if (!s || !p) throw new Error('no split');
    expect(s.base + s.outsourced + s.fees).toBeCloseTo(p.last.cogs, 6);
    expect(s.outsourced).toBeGreaterThan(0);
    expect(serviceRows(s).map(([, v]) => v)).toContain(fmtMoneyExact(s.outsourced));
  });

  it('the profit tooltip on the list shows base and outsourced support', () => {
    const g = served();
    load(g);
    render(<Products />);
    const list = screen.getByRole('region', { name: 'Product list' });
    const row = within(list).getByText('Cloudy').closest('tr') as HTMLElement;
    const margin = row.querySelectorAll('td')[4] as HTMLElement;
    fireEvent.focus(margin.querySelector('[tabindex], span') as HTMLElement);
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Service base (4% of revenue)');
    expect(tip).toHaveTextContent('Outsourced support');
  });
});
