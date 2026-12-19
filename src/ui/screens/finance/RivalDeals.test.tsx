import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createGame, makeContext } from '../../../sim';
import type { GameState } from '../../../sim';
import { RivalDeals } from './RivalDeals';

function game(cash: number): GameState {
  const g = createGame({ seed: 8, difficulty: 'normal' });
  return {
    ...g,
    company: { ...g.company, cash },
    rivals: g.rivals.map((r) => ({ ...r, valuation: 4e10 })),
    research: { ...g.research, unlocked: { ...g.research.unlocked, features: [...g.research.unlocked.features, 'acquisitions'] } },
  };
}

describe('RivalDeals (M20, L12)', () => {
  it('formats the cash shortfall with fmtMoney, never a raw dollar count', () => {
    const g = game(5e9);
    render(<RivalDeals g={g} ctx={makeContext(g)} />);
    const list = screen.getByRole('list', { name: 'Acquisition options' });
    expect(list.textContent).toMatch(/Not enough cash: the deal needs \$[\d.]+[BT\d]* \(the price net of their cash\) and you have \$5(\.0+)?B/);
    expect(list.textContent).not.toMatch(/\$\d{1,3}(,\d{3}){3,}/);
  });

  it('collapses rivals that never sell into one line that leads with the rule', () => {
    const g = game(5e12);
    render(<RivalDeals g={g} ctx={makeContext(g)} />);
    const list = screen.getByRole('list', { name: 'Acquisition options' });
    expect(within(list).getAllByText(/Can't be bought, at any price:/)).toHaveLength(1);
    expect(list.textContent).not.toMatch(/Unavailable: .* can't be bought/);
  });

  it('shows the price against your valuation and cash, and a confirm with revenue, net cost and equity', () => {
    const g = game(5e12);
    render(<RivalDeals g={g} ctx={makeContext(g)} />);
    const list = screen.getByRole('list', { name: 'Acquisition options' });
    expect(list.textContent).toMatch(/your valuation/);
    expect(list.textContent).toMatch(/of your cash/);
    fireEvent.click(within(list).getAllByRole('button', { name: /^Acquire / })[0] as HTMLElement);
    expect(within(list).getAllByRole('button', { name: /^Acquire \S/ }).length).toBeGreaterThan(0);
    const box = screen.getByRole('group', { name: /Confirm Acquire/ });
    expect(box.textContent).toMatch(/net cost is/);
    expect(box.textContent).toMatch(/revenue/);
    expect(box.textContent).toMatch(/Market cap|Combined segment|research team/);
    // M27 §2: value now and after, booked pro forma.
    expect(box.textContent).toMatch(/(Market cap|Valuation) \$[\d.,]+[kKMBT]? now, about \$[\d.,]+[kKMBT]? after \(pro forma/);
  });
});
