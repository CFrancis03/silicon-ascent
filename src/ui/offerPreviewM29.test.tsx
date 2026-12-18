// M29 E5 / D9 / L7: rival offers show the same computed previews as events: equity worth and the 50% line, the star's pay,
// the technology a cross-license gives away, and a settle amount equal to its bracket.
import { act, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { createGame } from '../sim';
import type { GameState } from '../sim';
import { makeEmployee } from '../sim/test-utils';
import { OfferBanner } from './components/OfferBanner';
import { useGameStore } from './store';

function offerGame(eventId: string, amount: number): GameState {
  const g = createGame({ seed: 4, difficulty: 'hard' });
  const rival = g.rivals[0];
  const tech = gameData.techTree.find((n) => n.type === 'tech' && !n.starting && rival && rival.owned[n.id] === undefined && rival.locked[n.id] === undefined);
  if (!rival) throw new Error('no rival');
  return {
    ...g,
    company: { ...g.company, staff: [...g.company.staff, makeEmployee({ id: 'star', name: 'Ana', role: 'engineer', skill: 80, salary: 21_000 })] },
    finance: { ...g.finance, founderEquity: 0.502, valuation: 11.9e12 },
    research: { ...g.research, owned: { ...g.research.owned, ...(tech ? { [tech.id]: 5 } : {}) } },
    events: { ...g.events, pending: { id: 'p', eventId, params: { rivalId: rival.id, employeeId: 'star', productId: null, amount }, queuedTick: g.tick, expiresTick: null, firedTick: g.tick, autoResolveTick: g.tick + 4, major: false } },
  };
}

describe('offer previews (M29 E5, D9, L7)', () => {
  it('retention equity shows its dollar value, the stake after and the 50% warning', () => {
    act(() => useGameStore.getState().loadGame(offerGame('star_poached', 254_860)));
    render(<OfferBanner />);
    const lists = screen.getAllByRole('list');
    const text = lists.map((l) => l.textContent ?? '').join('\n');
    expect(text).toMatch(/Founder equity 50\.2% -> 49\.\d% \(0\.\d% sold, worth about \$[\d.]+[BT] at today's \$11\.9T valuation\); below 50% the board can fire you/);
    expect(text).toMatch(/Ana \(engineer, skill 80, \$21k\/wk\) leaves for /);
  });

  it('the patent suit settle text and bracket agree, and cross-license names the technology', () => {
    act(() => useGameStore.getState().loadGame(offerGame('patent_suit', 25_684_174)));
    render(<OfferBanner />);
    const settle = screen.getAllByText(/Cash -\$30\.\d+M\./)[0];
    expect(settle).toBeDefined();
    const row = settle?.closest('.offer-choice');
    expect(row?.textContent).toMatch(/\[-\$30\.\d+M\]/);
    expect(row?.textContent).not.toMatch(/\$25\.7M/);
    const cross = within(screen.getByRole('alertdialog')).getByText(/Give .* one of your technologies/).closest('.offer-choice');
    expect(cross?.textContent).toMatch(/gains your technology "/);
    expect(cross?.textContent).not.toMatch(/Unavailable/);
  });
});
