import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, makeContext, step } from '../../../sim';
import type { Employee, GameState, ProductDesign } from '../../../sim';
import { dashboardAlerts } from '../../alerts';
import { useGameStore } from '../../store';
import { Products } from './Products';
import { useProductsUi } from './uiStore';

const DESIGN: ProductDesign = {
  name: 'Garage Kit',
  categoryId: 'kit_computer',
  componentIds: ['cpu_8bit', 'mem_sram_4k'],
  qualityTarget: 50,
  price: 600,
  businessModel: 'oneTime',
  targetSegmentId: 'hobbyist',
  marketingBudget: 0,
  platformId: null,
  devMode: 'normal',
};

/** Build state by stepping the sim: design a product with the founder, then run until it sells. */
function launched(): GameState {
  const g = createGame({ seed: 3, difficulty: 'normal' });
  const ctx = makeContext(g);
  let s = step(g, [{ type: 'designProduct', design: DESIGN, team: ['emp-1'] }], ctx);
  for (let i = 0; i < 40; i++) s = step(s, [], ctx);
  return s;
}

function load(g: GameState): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    useProductsUi.getState().reset();
  });
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('products screen', () => {
  it('lists a launched product with stage and revenue', () => {
    const g = launched();
    expect(g.products[0]?.stage).not.toBe('development');
    load(g);
    render(<Products />);
    const list = screen.getByRole('region', { name: 'Product list' });
    expect(within(list).getByText('Garage Kit')).toBeInTheDocument();
    expect(within(list).getByText(g.products[0]?.stage as string)).toBeInTheDocument();
    fireEvent.click(within(list).getByText('Garage Kit'));
    expect(screen.getByRole('region', { name: /Details: Garage Kit/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Attractiveness by segment' })).toBeInTheDocument();
  });

  it('designer creates a product that is in development; preview reacts to price', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    const quote = screen.getByTestId('quote');
    const before = quote.textContent;
    // Raise the price a lot: the margin / share quote must change.
    const price = screen.getByLabelText(/^Price/);
    fireEvent.change(price, { target: { value: '5000' } });
    expect(screen.getByTestId('quote').textContent).not.toBe(before);
    fireEvent.change(price, { target: { value: '600' } });
    // Free engineers are pre-selected; emptying the team disables Start and warns.
    const member = screen.getByLabelText(/\(engineer/);
    expect(member).toBeChecked();
    fireEvent.click(member);
    expect(screen.getByRole('button', { name: 'Start development' })).toBeDisabled();
    expect(screen.getByText(/Select at least one team member/)).toBeInTheDocument();
    fireEvent.click(member);
    fireEvent.click(screen.getByRole('button', { name: 'Start development' }));
    const g = useGameStore.getState().game as GameState;
    expect(g.products).toHaveLength(1);
    expect(g.products[0]?.stage).toBe('development');
    expect(screen.getByRole('region', { name: /Details: / })).toBeInTheDocument();
  });

  it('explains an invalid design instead of silently disabling', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    fireEvent.change(screen.getByLabelText('Product name'), { target: { value: '' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Give the product a name.');
    expect(screen.getByRole('button', { name: 'Start development' })).toBeDisabled();
  });

  it('new-version designer says the old version retires and compares v1 now with v2 at launch (F8)', () => {
    const g = launched();
    load(g);
    act(() => useProductsUi.getState().openDesigner(g.products[0]?.id));
    render(<Products />);
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent(/retires Garage Kit/);
    expect(note).toHaveTextContent(/70% of its awareness and buyers move over/);
    expect(screen.getByRole('table', { name: 'Old version now against new version at launch' })).toBeInTheDocument();
  });

  it('typing a marketing budget previews where awareness settles and the revenue then (F14)', () => {
    const g = launched();
    load(g);
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    const input = screen.getByLabelText(/Marketing \(\$\/week\)/);
    const text = (): string => screen.getByRole('region', { name: 'Price and marketing' }).textContent ?? '';
    fireEvent.change(input, { target: { value: '100' } });
    const low = /awareness settles near (\d+)%/.exec(text());
    fireEvent.change(input, { target: { value: '20000' } });
    const high = /awareness settles near (\d+)%/.exec(text());
    expect(low).not.toBeNull();
    expect(high).not.toBeNull();
    expect(Number(high?.[1])).toBeGreaterThan(Number(low?.[1]));
    expect(text()).toMatch(/est\. revenue then/);
  });

  it('names the best segment instead of 0% share when the target segment stopped buying the category (L24)', () => {
    const g = launched();
    const p = g.products[0] as GameState['products'][number];
    // Students do not buy operating systems in era 1; the product still sells to hobbyists.
    const moved = { ...p, categoryId: 'os', targetSegmentId: 'students', last: { ...p.last, shareBySegment: { hobbyist: 0.294, home: 0.2 } } };
    load({ ...g, world: { ...g.world, eraProgress: 0 }, products: [moved] });
    render(<Products />);
    const list = screen.getByRole('region', { name: 'Product list' });
    expect(within(list).getByTestId('share-elsewhere').textContent).toBe('29.4% in Hobbyists');
    fireEvent.click(within(list).getByText('Garage Kit'));
    expect(screen.getByText('Share (Hobbyists)')).toBeInTheDocument();
  });

  it('typing a price previews units, revenue and profit against the current price before applying it (M17)', () => {
    const g = launched();
    load(g);
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    expect(screen.queryByTestId('price-preview')).toBeNull();
    const input = screen.getByLabelText(/^Price \/unit/);
    fireEvent.change(input, { target: { value: '900' } });
    const preview = screen.getByTestId('price-preview');
    expect(preview.textContent).toMatch(/^At \$900: [\d.,k]+ units\/wk, revenue \$[\d.,kM]+\/wk, profit -?\$[\d.,kM]+\/wk \(now \$600: /);
    // Nothing was applied: the product still sells at the old price.
    expect((useGameStore.getState().game as GameState).products[0]?.price).toBe(600);
  });

  it('a price that the preview says loses over half the revenue asks to confirm first (M39 #8)', () => {
    load(launched());
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    const input = screen.getByLabelText(/^Price \/unit/);
    fireEvent.change(input, { target: { value: '3000' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply' })[0] as HTMLElement);
    const box = screen.getByTestId('price-confirm');
    expect(box).toHaveTextContent(/loses \d+% of revenue/);
    expect((useGameStore.getState().game as GameState).products[0]?.price).toBe(600);
    fireEvent.click(within(box).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByTestId('price-confirm')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply' })[0] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: /^Confirm: apply/ }));
    expect((useGameStore.getState().game as GameState).products[0]?.price).toBe(3000);
  });

  it('a small price change applies without a confirm (M39 #8)', () => {
    load(launched());
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    fireEvent.change(screen.getByLabelText(/^Price \/unit/), { target: { value: '590' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply' })[0] as HTMLElement);
    expect(screen.queryByTestId('price-confirm')).toBeNull();
    expect((useGameStore.getState().game as GameState).products[0]?.price).toBe(590);
  });

  it('quotes revenue on the market path with a ramp, not pool x share (M1)', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    expect(screen.getByTestId('quote-revenue').textContent).toMatch(/week 1 about \$[\d.,k]+, about \$[\d.,k]+ after 13 weeks/);
  });

  it('pre-ticks a small crew, never the company-team managers, and quotes the RP it takes from research (M3, L1)', () => {
    const g0 = createGame({ seed: 3, difficulty: 'normal' });
    const mk = (id: string, role: Employee['role'], skill: number, assignment: Employee['assignment']): Employee => ({
      id, name: id, role, isFounder: false, skill, specialty: null, salary: 500, morale: 70, burnout: 0, loyalty: 50,
      crunch: false, hiredTick: 0, rampWeeksLeft: 0, leaveWeeksLeft: 0, assignment, lastSalaryChangeTick: null,
    });
    const research = { kind: 'research', discipline: 'hardware' } as const;
    const extra = [
      mk('eng-lo', 'engineer', 20, research),
      mk('eng-hi', 'engineer', 90, research),
      mk('eng-mid', 'engineer', 75, research),
      mk('des-a', 'designer', 50, { kind: 'research', discipline: 'design' }),
      mk('boss', 'manager', 60, { kind: 'company' }),
    ];
    const ctx = makeContext(g0);
    let g: GameState = { ...g0, company: { ...g0.company, cash: 5e6, staff: [...g0.company.staff, ...extra] } };
    for (let i = 0; i < 3; i++) g = step(g, [], ctx);
    load(g);
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    const box = (id: string): HTMLElement => screen.getByLabelText(new RegExp(`^${id} \\(`));
    // No idle engineer: it borrows the two best engineers and one designer from research, not everyone.
    expect(box('eng-hi')).toBeChecked();
    expect(box('eng-mid')).toBeChecked();
    expect(box('eng-lo')).not.toBeChecked();
    expect(box('des-a')).toBeChecked();
    // The manager coordinates the company team: labelled so, and never pre-ticked.
    expect(box('boss')).not.toBeChecked();
    expect(box('boss').parentElement?.textContent).toMatch(/now: Company \(coordination\)/);
    const cost = screen.getByTestId('quote-team-cost');
    expect(cost.textContent).toMatch(/^Research [\d.]+ -> [\d.]+ RP\/wk \(3 of this team leave research(; \+[\d.]+ RP\/wk passive on the product)?\); 3 people ramp for 4 wk\./);
    const [, now, after] = /Research ([\d.]+) -> ([\d.]+)/.exec(cost.textContent ?? '') ?? [];
    expect(Number(after)).toBeLessThan(Number(now));
    // Ticking the manager names the coordination they provide.
    fireEvent.click(box('boss'));
    expect(screen.getByTestId('quote-team-cost').textContent).toMatch(/1 manager coordinates the company team \(sales, marketing, support, ops\)/);
  });

  it('names the passive RP when borrowing from an over-stretched research team (play-test screenshot)', () => {
    const g0 = createGame({ seed: 3, difficulty: 'normal' });
    const mk = (id: string, skill: number): Employee => ({
      id, name: id, role: 'engineer', isFounder: false, skill, specialty: 'hardware', salary: 500, morale: 70, burnout: 0, loyalty: 50,
      crunch: false, hiredTick: 0, rampWeeksLeft: 0, leaveWeeksLeft: 0, assignment: { kind: 'research', discipline: 'hardware' }, lastSalaryChangeTick: null,
    });
    // 40 hardware engineers on Hardware research and no manager: the team is far past its coordination span, and
    // engineers on a product still add passive RP in their specialty.
    const crowd = Array.from({ length: 40 }, (_, i) => mk(`eng-${String(i)}`, 50 + (i % 7)));
    const ctx = makeContext(g0);
    let g: GameState = { ...g0, company: { ...g0.company, cash: 5e7, staff: [...g0.company.staff, ...crowd] } };
    for (let i = 0; i < 3; i++) g = step(g, [], ctx);
    load(g);
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    const cost = screen.getByTestId('quote-team-cost');
    const [, now, after] = /Research ([\d.]+) -> ([\d.]+)/.exec(cost.textContent ?? '') ?? [];
    // Seats (held-fixes.md A4): losing people never raises a research team's output, so the quote names the movers'
    // passive RP on the product, and any rise is at most that.
    const [, passive] = /\(2 of this team leave research; \+([\d.]+) RP\/wk passive on the product/.exec(cost.textContent ?? '') ?? [];
    expect(Number(passive)).toBeGreaterThan(0);
    expect(Number(after) - Number(now)).toBeLessThanOrEqual(Number(passive) + 0.1);
  });

  it('a new version kept on its own team quotes no research change (play-test screenshot)', () => {
    load(launched());
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    fireEvent.click(screen.getByRole('button', { name: 'New version...' }));
    expect(screen.getByTestId('quote-team-cost').textContent).toMatch(/^Nobody changes team: research stays at [\d.]+ RP\/wk\.$/);
  });

  it('warns that an update with no team will not progress; the list keeps the revenue and flags the stall (M8, L15)', () => {
    const g0 = launched();
    const g: GameState = { ...g0, company: { ...g0.company, staff: g0.company.staff.map((e) => ({ ...e, assignment: { kind: 'research', discipline: 'hardware' } })) } };
    load(g);
    render(<Products />);
    const list = (): HTMLElement => screen.getByRole('region', { name: 'Product list' });
    fireEvent.click(within(list()).getByText('Garage Kit'));
    fireEvent.click(screen.getByRole('button', { name: 'Release update' }));
    expect(screen.getByTestId('no-team-warning').textContent).toMatch(/No team: nobody works on Garage Kit, so this will not progress/);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm: Release update' }));
    const after = useGameStore.getState().game as GameState;
    expect(after.products[0]?.update).not.toBeNull();
    const row = within(list()).getByText('Garage Kit').closest('tr') as HTMLElement;
    const income = (after.products[0]?.last.revenue ?? 0) + (after.products[0]?.last.feeRevenue ?? 0);
    expect(income).toBeGreaterThan(0);
    expect(row.textContent).toMatch(/\$[\d.,k]+/);
    expect(row.textContent).toMatch(/update: 0% stalled/);
    expect(dashboardAlerts(after).find((a) => a.id === 'build-stalled')?.text).toMatch(/^No engineer works on Garage Kit: its update is stalled at 0% and will not progress/);
  });

  it('shows why launch quality is below target and one margin vocabulary (F19, F22)', () => {
    load(createGame({ seed: 3, difficulty: 'normal' }));
    render(<Products />);
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    const note = screen.getByTestId('quality-shortfall');
    expect(note.textContent).toMatch(/below target: no designers \(coverage 0%\)/);
    expect(screen.getByText(/unit margin .* before fulfillment/)).toBeInTheDocument();
  });

  it('unit margin reconciles with fulfillment and lists cost multipliers in the tooltip (F22)', () => {
    const g = launched();
    load({ ...g, events: { ...g.events, activeMods: [{ eventId: 'shortage_test', key: 'unitCost', op: 'mul', value: 1.3, untilTick: g.tick + 6 }] } });
    render(<Products />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Product list' })).getByText('Garage Kit'));
    expect(screen.getAllByText('Unit cost').length).toBeGreaterThan(0);
    expect(screen.getByText(/unit margin \$.* \(\d+%\) after unit cost and fulfillment/)).toBeInTheDocument();
    expect(screen.getByText('Net margin (after marketing)')).toBeInTheDocument();
  });
});
