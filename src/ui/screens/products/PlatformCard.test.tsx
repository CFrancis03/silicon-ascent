import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createGame } from '../../../sim';
import type { GameState } from '../../../sim';
import { liveProduct } from '../../../sim/test-utils';
import { HostComparisonTable, PlatformCard } from './PlatformCard';
import { hostOptionText } from './platformText';
import { hostComparison } from '../../../sim';

function game(): GameState {
  const g = createGame({ seed: 4, difficulty: 'normal' });
  const c = { targetSegmentId: 'hobbyist' };
  return {
    ...g,
    products: [
      liveProduct({ ...c, id: 'os1', name: 'OS One', categoryId: 'os', installedBase: 71_700 }),
      liveProduct({ ...c, id: 'gm', name: 'Game A', categoryId: 'game', platformId: 'os1', users: 50 }),
    ],
  };
}

describe('PlatformCard (M10)', () => {
  it('shows installed base, hosted products and share on the platform itself', () => {
    render(<PlatformCard game={game()} productId="os1" />);
    const card = screen.getByRole('region', { name: 'Platform' });
    expect(within(card).getByText('Installed base')).toBeInTheDocument();
    expect(within(card).getByText('71.7k')).toBeInTheDocument();
    expect(within(within(card).getByRole('table', { name: 'Hosted products' })).getByText('Game A')).toBeInTheDocument();
  });

  it('renders nothing for a non-platform product', () => {
    const { container } = render(<PlatformCard game={game()} productId="gm" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('host comparison lists base, fee and your products, and the port option text carries them', () => {
    const g = game();
    const rows = hostComparison(g, 'gm');
    render(<HostComparisonTable rows={rows} selected="" />);
    const table = screen.getByRole('table', { name: 'Host comparison' });
    expect(within(table).getByText('OS One (current)')).toBeInTheDocument();
    expect(within(table).getByText('1 of 1')).toBeInTheDocument();
    expect(hostOptionText(rows[0]!)).toMatch(/base 71\.7k.*fee 0%.*your products 1\/1/);
  });
});
