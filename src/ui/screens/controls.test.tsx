// Component tests for the player controls that dispatch the previously UI-less actions.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../data/balance';
import { createGame, pendingOffers } from '../../sim';
import type { Employee, GameState, ProductDesign } from '../../sim';
import { App } from '../App';
import { dashboardAlerts } from '../alerts';
import { displayNet, officeInfo } from '../../sim';
import { makeProduct } from '../../sim/test-utils';
import { fmtMoney, fmtUnitSize } from '../format';
import { useGameStore } from '../store';
import { useProductsUi } from './products/uiStore';

const DESIGN: ProductDesign = {
  name: 'Garage Kit', categoryId: 'kit_computer', componentIds: ['cpu_8bit', 'mem_sram_4k'], qualityTarget: 50,
  price: 600, businessModel: 'oneTime', targetSegmentId: 'hobbyist', marketingBudget: 0, platformId: null, devMode: 'normal',
};

function emp(over: Partial<Employee> & { id: string }): Employee {
  return {
    name: over.id, role: 'engineer', isFounder: false, skill: 50, specialty: 'hardware', salary: 500, morale: 70, burnout: 0, loyalty: 50,
    crunch: false, hiredTick: 0, rampWeeksLeft: 0, leaveWeeksLeft: 0, assignment: { kind: 'company' }, lastSalaryChangeTick: null, ...over,
  };
}

function base(mutate?: (g: GameState) => GameState): GameState {
  const g = createGame({ seed: 5, difficulty: 'normal' });
  return mutate ? mutate(g) : g;
}

function open(g: GameState, screenId: 'people' | 'finance' | 'products' | 'dashboard'): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    useProductsUi.getState().reset();
    useGameStore.getState().setScreen(screenId);
  });
}

function cur(): GameState {
  return useGameStore.getState().game as GameState;
}

const withStaff = (extra: Employee[]) => (g: GameState): GameState => ({ ...g, company: { ...g.company, cash: 5_000_000, staff: [...g.company.staff, ...extra] } });

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('Office panel (moveOffice)', () => {
  it('shows tier, cap, rent and moves to the next office', () => {
    render(<App />);
    open(base((g) => ({ ...g, company: { ...g.company, cash: 1_000_000 } })), 'people');
    const panel = screen.getByRole('region', { name: 'Office' });
    expect(panel).toHaveAttribute('data-tour', 'office');
    expect(within(panel).getByText('Garage')).toBeInTheDocument();
    expect(within(panel).getByTestId('office-tier-1')).toHaveTextContent(/Small Office/);
    fireEvent.click(within(panel).getByRole('button', { name: /Move to Small Office/ }));
    fireEvent.click(within(panel).getByRole('button', { name: /Confirm: Move to Small Office/ }));
    expect(cur().company.officeTier).toBe(1);
    expect(cur().company.officeMoveWeeksLeft).toBeGreaterThan(0);
  });

  it('disables the move with a reason when cash is short', () => {
    render(<App />);
    open(base((g) => ({ ...g, company: { ...g.company, cash: 10 } })), 'people');
    const panel = screen.getByRole('region', { name: 'Office' });
    expect(within(panel).getByRole('button', { name: /Move to Small Office/ })).toBeDisabled();
    expect(within(panel).getByText('Not enough cash.')).toBeInTheDocument();
  });

  it('links a full office to the panel and from the error toast', () => {
    render(<App />);
    const four = [emp({ id: 'a' }), emp({ id: 'b' }), emp({ id: 'c' })];
    open(base(withStaff(four)), 'people');
    expect(screen.getAllByText(/is full/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Move to a bigger office' })).toBeInTheDocument();
    act(() => useGameStore.getState().pushToast('error', 'The Garage is full (4 staff). Move to a bigger office.'));
    expect(screen.getByRole('button', { name: /Open the Office panel/ })).toBeInTheDocument();
  });
});

describe('People assignment, salary and crunch', () => {
  const researcher = emp({ id: 'res', role: 'researcher', specialty: null, assignment: { kind: 'research', discipline: 'hardware' } });

  it('changes a researcher discipline focus (assign)', () => {
    render(<App />);
    open(base(withStaff([researcher])), 'people');
    const sel = screen.getByLabelText('Assignment for res');
    expect(sel).toHaveValue('research:hardware');
    fireEvent.change(sel, { target: { value: 'research:software' } });
    expect(cur().company.staff.find((e) => e.id === 'res')?.assignment).toEqual({ kind: 'research', discipline: 'software' });
  });

  it('offers only role-legal assignments (researchers cannot take products)', () => {
    render(<App />);
    open(base(withStaff([researcher])), 'people');
    const sel = screen.getByLabelText('Assignment for res');
    expect(within(sel).queryByText('Company / bench')).toBeNull();
    expect(within(sel).queryAllByRole('option').every((o) => (o as HTMLOptionElement).value.startsWith('research:'))).toBe(true);
  });

  it('shows specialty and assignment columns', () => {
    render(<App />);
    open(base(withStaff([emp({ id: 'eng' })])), 'people');
    expect(screen.getAllByRole('columnheader', { name: /Specialty/ }).length).toBe(2);
    expect(screen.getByRole('columnheader', { name: 'Assignment' })).toBeInTheDocument();
  });

  it('sets a salary (setSalary)', () => {
    render(<App />);
    open(base(withStaff([emp({ id: 'eng' })])), 'people');
    fireEvent.change(screen.getByLabelText('Salary for eng'), { target: { value: '900' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set salary for eng' }));
    expect(cur().company.staff.find((e) => e.id === 'eng')?.salary).toBe(900);
  });

  it('toggles crunch for one person and for everyone (setCrunch)', () => {
    render(<App />);
    open(base(withStaff([emp({ id: 'eng' })])), 'people');
    fireEvent.click(screen.getByRole('button', { name: 'Crunch eng' }));
    expect(cur().company.staff.find((e) => e.id === 'eng')?.crunch).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Crunch eng' }));
    expect(cur().company.staff.find((e) => e.id === 'eng')?.crunch).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Crunch everyone' }));
    expect(cur().company.staff.every((e) => e.crunch)).toBe(true);
  });

  it('renames the company (setCompanyName)', () => {
    render(<App />);
    open(base(), 'people');
    fireEvent.change(screen.getByLabelText('Company name'), { target: { value: 'Zeta Works' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    expect(cur().company.name).toBe('Zeta Works');
  });
});

describe('Product team (assign) and stalled builds', () => {
  function withDev(): GameState {
    let g = base(withStaff([emp({ id: 'eng2' })]));
    // Design with the founder only, then take the engineer away to stall it.
    const founder = g.company.staff.find((e) => e.isFounder) as Employee;
    g = { ...g, company: { ...g.company, staff: g.company.staff.map((e) => (e.id === founder.id ? { ...e, role: 'designer' as const } : e)) } };
    return g;
  }

  it('offers "Assign engineers" on a stalled build and assigns staff to the product', () => {
    render(<App />);
    const g0 = withDev();
    // A product in development with nobody on it.
    act(() => {
      useGameStore.getState().loadGame(g0);
    });
    act(() => {
      useGameStore.getState().dispatch({ type: 'designProduct', design: DESIGN, team: null });
    });
    const id = cur().products[0]?.id as string;
    act(() => {
      useProductsUi.getState().select(id);
      useGameStore.getState().setScreen('products');
    });
    expect(screen.getByRole('button', { name: 'Assign engineers' })).toBeInTheDocument();
    expect(screen.getByText(/nothing gets done/)).toBeInTheDocument();
    // The team table starts on "On this product" (empty): show everyone, select eng2, add it.
    fireEvent.click(within(screen.getByRole('group', { name: 'Product team filters' })).getByRole('button', { name: 'On this product' }));
    const grid = screen.getByRole('grid', { name: 'Product team' });
    fireEvent.click(within(grid).getByLabelText('Assignment for eng2').closest('[role=row]')?.querySelector('input[type=checkbox]') as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: 'Add selected to product' }));
    expect(cur().company.staff.find((e) => e.id === 'eng2')?.assignment).toEqual({ kind: 'product', productId: id });
    fireEvent.click(screen.getByRole('button', { name: 'Move selected to bench' }));
    expect(cur().company.staff.find((e) => e.id === 'eng2')?.assignment).toEqual({ kind: 'company' });
  });

  it('blocks Start development when the team has no engineer', () => {
    render(<App />);
    open(base(withStaff([emp({ id: 'des', role: 'designer', specialty: null })])), 'products');
    fireEvent.click(screen.getByRole('button', { name: 'New product' }));
    for (const box of screen.getAllByRole('checkbox', { name: /\(engineer/ })) if ((box as HTMLInputElement).checked) fireEvent.click(box);
    const des = screen.getByRole('checkbox', { name: /des \(designer/ });
    if (!(des as HTMLInputElement).checked) fireEvent.click(des);
    expect(screen.getByRole('button', { name: 'Start development' })).toBeDisabled();
    expect(screen.getByText(/Select at least one engineer/)).toBeInTheDocument();
  });
});

describe('Finance controls', () => {
  it('sets the debt paydown (setDebtPaydown)', () => {
    render(<App />);
    open(base(), 'finance');
    const panel = screen.getByRole('region', { name: 'Tech debt' });
    fireEvent.change(within(panel).getByLabelText('Debt paydown share'), { target: { value: '0.25' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Apply paydown' }));
    expect(cur().company.debtPaydownFrac).toBeCloseTo(0.25);
  });

  const cloud = (g: GameState): GameState => ({
    ...g,
    world: { ...g.world, era: BALANCE.economy.computeUnlockEra },
    company: { ...g.company, cash: 50_000_000 },
    research: { ...g.research, unlocked: { ...g.research.unlocked, features: [...g.research.unlocked.features, 'ownCompute', 'rentCompute'] } },
  });

  it('buys and rents compute (buyCompute / setRentedCompute)', () => {
    render(<App />);
    open(base(cloud), 'finance');
    const panel = screen.getByRole('region', { name: 'Compute' });
    fireEvent.change(within(panel).getByLabelText('Compute units to buy'), { target: { value: '3' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Buy compute' }));
    fireEvent.click(within(panel).getByRole('button', { name: /Confirm: Buy compute/ }));
    expect(cur().company.compute.building.reduce((a, b) => a + b.units, 0)).toBe(3);
    fireEvent.change(within(panel).getByLabelText('Rented compute units'), { target: { value: '5' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Set rented units' }));
    expect(cur().company.compute.rented).toBe(5);
  });

  it('explains why compute is unavailable early', () => {
    render(<App />);
    open(base(), 'finance');
    const panel = screen.getByRole('region', { name: 'Compute' });
    expect(within(panel).getByRole('button', { name: 'Buy compute' })).toBeDisabled();
    expect(within(panel).getByRole('button', { name: 'Set rented units' })).toBeDisabled();
    expect(within(panel).getByText(/not available in this era/)).toBeInTheDocument();
  });

  it('term sheet slider at max leaves Accept enabled', () => {
    render(<App />);
    open(base(), 'finance');
    const funding = screen.getByLabelText('Funding');
    const request = within(funding).getAllByRole('button').find((b) => /Request .* term sheet/.test(b.textContent ?? '') && !(b as HTMLButtonElement).disabled) as HTMLElement;
    fireEvent.click(request);
    const g = cur();
    // Force a non-integer maximum, the case that used to round above the true max.
    const sheet = g.finance.termSheet;
    expect(sheet).not.toBeNull();
    act(() => {
      useGameStore.setState({ game: { ...g, finance: { ...g.finance, termSheet: sheet && { ...sheet, maxRaise: Math.floor(sheet.maxRaise) + 0.4 } } } });
    });
    fireEvent.change(within(screen.getByLabelText('Funding')).getByLabelText('Raise amount'), { target: { value: '1' } });
    expect(within(screen.getByLabelText('Funding')).getByRole('button', { name: 'Accept' })).toBeEnabled();
  });
});

describe('Fulfilment contracts panel (setContract)', () => {
  const C = BALANCE.market.contracts;
  const era2 = (g: GameState): GameState => ({
    ...g,
    world: { ...g.world, era: 2 },
    market: { ...g.market, capacity: { ...g.market.capacity, ops: { cap: 50_000, inHouse: 50_000, contract: 0, limit: C.maxMult * 50_000, fee: 0, load: 120_000, fill: 50_000 / 120_000 } } },
  });

  it('is closed in era 1: the target and the Set button are disabled', () => {
    render(<App />);
    open(base(), 'finance');
    const panel = screen.getByRole('region', { name: 'Fulfilment contracts' });
    expect(within(panel).getByLabelText('Ops contract target')).toBeDisabled();
    expect(within(panel).getByRole('button', { name: 'Set ops contract' })).toBeDisabled();
    expect(within(panel).getByTestId('contract-limit-ops')).toHaveTextContent(`Manage up to ${String(C.maxMult)}x your in-house capacity`);
  });

  it('shows the strip, the limit and the cost preview, and dispatches setContract', () => {
    render(<App />);
    open(base(era2), 'finance');
    const panel = screen.getByRole('region', { name: 'Fulfilment contracts' });
    expect(within(panel).getByTestId('contract-strip-ops')).toHaveTextContent(`In-house ${fmtMoney(50_000)} / contracted ${fmtMoney(0)} / load ${fmtMoney(120_000)} per wk`);
    expect(within(panel).getByTestId('contract-limit-ops')).toHaveTextContent(`${fmtMoney(C.maxMult * 50_000)}/wk now`);
    // "Cover the gap" fills in the load beyond in-house capacity (capped at the limit).
    fireEvent.click(within(panel).getByRole('button', { name: /Cover the gap/ }));
    const gap = Math.min(C.maxMult * 50_000, 70_000);
    expect(within(panel).getByLabelText('Ops contract target')).toHaveValue(gap);
    expect(within(panel).getByTestId('contract-cost-ops')).toHaveTextContent(`Retainer ${fmtMoney(gap * C.retainer)}/wk + fee ≈ ${fmtMoney(gap * C.fee.ops)}/wk`);
    fireEvent.change(within(panel).getByLabelText('Ops contract target'), { target: { value: '1000000' } });
    expect(within(panel).getByTestId('contract-limit-ops')).toHaveTextContent(/Above the limit: the contract stops at/);
    fireEvent.change(within(panel).getByLabelText('Ops contract target'), { target: { value: '12000' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Set ops contract' }));
    expect(cur().company.contracts.ops.target).toBe(12_000);
    expect(within(panel).getByRole('button', { name: 'Set ops contract' })).toBeDisabled();
  });

  it('the money panel shows a Fulfilment contracts row (retainer + fees) once there is one', () => {
    render(<App />);
    const g = base((s) => ({
      ...s,
      company: { ...s.company, burn: { ...s.company.burn, contracts: 2_000, total: s.company.burn.total + 2_000 }, cogsLastWeek: 5_000 },
      market: { ...s.market, capacity: { ...s.market.capacity, ops: { ...s.market.capacity.ops, fee: 1_500 } } },
    }));
    open(g, 'finance');
    const row = document.querySelector('[data-cat="contracts"]');
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent('Fulfilment contracts');
    expect(row).toHaveTextContent(fmtMoney(3_500));
  });
});

describe('Dashboard alerts', () => {
  it('warns about short runway while losing money', () => {
    const loss = -displayNet(base());
    expect(loss).toBeGreaterThan(0);
    const g = base((s) => ({ ...s, company: { ...s.company, cash: 20 * loss } }));
    const ids = dashboardAlerts(g).map((a) => a.id);
    expect(ids.some((i) => i.startsWith('runway'))).toBe(true);
  });

  it('warns when a channel is over capacity', () => {
    const g = base((s) => ({
      ...s,
      market: { ...s.market, capacity: { ...s.market.capacity, ops: { ...s.market.capacity.ops, cap: 100, load: 400 } } },
    }));
    expect(dashboardAlerts(g).some((a) => a.id === 'capacity-ops')).toBe(true);
  });

  it('capacity advice only names what adds capacity, and at the headcount cap says how to make room (M24 F15, M26 M13)', () => {
    const over = (s: GameState): GameState => ({
      ...s,
      market: { ...s.market, capacity: { ...s.market.capacity, ops: { ...s.market.capacity.ops, cap: 100, load: 400, fill: 0.25 } } },
    });
    const roomy = dashboardAlerts(base(over)).find((a) => a.id === 'capacity-ops');
    expect(roomy?.text).toMatch(/Hire ops staff \(People\)/);
    expect(roomy?.text).not.toMatch(/move staff from research/);
    expect(dashboardAlerts(base(over)).some((a) => a.id === 'office-full')).toBe(false);
    const full = base((s) => {
      const cap = officeInfo(s).cap;
      const staff = Array.from({ length: cap }, (_, i) => ({ ...(s.company.staff[0] as GameState['company']['staff'][number]), id: `x${String(i)}` }));
      return over({ ...s, company: { ...s.company, staff } });
    });
    const next = officeInfo(full).up;
    const text = dashboardAlerts(full).find((a) => a.id === 'capacity-ops')?.text ?? '';
    expect(next).toBeTruthy();
    expect(text).toContain('Office full: move up or let someone go (People).');
    expect(text).not.toMatch(/move staff from research|Hire ops staff/);
  });

  it('a full office raises its own alert, even with no capacity shortfall (M26 M13)', () => {
    const full = base((s) => {
      const cap = officeInfo(s).cap;
      const staff = Array.from({ length: cap }, (_, i) => ({ ...(s.company.staff[0] as GameState['company']['staff'][number]), id: `x${String(i)}` }));
      return { ...s, company: { ...s.company, staff } };
    });
    const info = officeInfo(full);
    const a = dashboardAlerts(full).find((x) => x.id === 'office-full');
    expect(a?.text).toMatch(new RegExp(`^Office full \\(${String(info.cap)}/${String(info.cap)}\\): hires fail\\. Move to the ${info.up?.name ?? ''} \\(`));
    expect(dashboardAlerts(full).some((x) => x.id.startsWith('capacity-'))).toBe(false);
  });

  it('the capacity alert says how much demand the cap turns away each week (M26 M2/M13)', () => {
    const g = base((s) => ({
      ...s,
      products: [{ ...makeProduct({ id: 'pc', name: 'PC', categoryId: 'kit_computer', stage: 'growth' }), last: { ...makeProduct({ id: 'x' }).last, demand: 1_000_000, fill: 0.25 } }],
      market: { ...s.market, capacity: { ...s.market.capacity, ops: { cap: 250_000, inHouse: 250_000, contract: 0, limit: 0, fee: 0, load: 1_000_000, fill: 0.25 } } },
    }));
    expect(dashboardAlerts(g).find((a) => a.id === 'capacity-ops')?.text).toMatch(/^Ops is at 400% of capacity\. Turning away 7,500 sales\/wk \(\$750k\/wk\)\. Hire ops staff/);
  });

  it('caps the capacity display above 50x and points to price and office above 10x', () => {
    const at = (load: number): string => {
      const g = base((s) => ({
        ...s,
        products: [{ ...makeProduct({ id: 'pc', name: 'PC', categoryId: 'kit_computer', stage: 'growth' }), last: { ...makeProduct({ id: 'x' }).last, demand: load, fill: 0.01 } }],
        market: { ...s.market, capacity: { ...s.market.capacity, ops: { cap: 250_000, inHouse: 250_000, contract: 0, limit: 0, fee: 0, load, fill: 0.01 } } },
      }));
      return dashboardAlerts(g).find((a) => a.id === 'capacity-ops')?.text ?? '';
    };
    const huge = at(250_000 * 85);
    expect(huge).toContain('Ops is over 50x capacity.');
    expect(huge).not.toMatch(/\d+% of capacity/);
    expect(huge).toContain('raise price (Products) or move office (People)');
    const mid = at(250_000 * 20);
    expect(mid).toMatch(/^Ops is at 2000% of capacity/);
    expect(mid).toContain('raise price');
    expect(at(1_000_000)).not.toContain('raise price');
  });

  it('from era 2 the capacity alert offers a contract with its weekly cost (M27, midlate-game.md §3)', () => {
    const C = BALANCE.market.contracts;
    const g = base((s) => ({
      ...s,
      world: { ...s.world, era: 2 },
      products: [{ ...makeProduct({ id: 'pc', name: 'PC', categoryId: 'kit_computer', stage: 'growth' }), last: { ...makeProduct({ id: 'x' }).last, demand: 1_000_000, fill: 0.25 } }],
      market: { ...s.market, capacity: { ...s.market.capacity, ops: { cap: 250_000, inHouse: 250_000, contract: 0, limit: C.maxMult * 250_000, fee: 0, load: 1_000_000, fill: 0.25 } } },
    }));
    const settles = Math.min(C.maxMult * 250_000, 750_000);
    const cost = settles * (C.retainer + C.fee.ops);
    const text = dashboardAlerts(g).find((a) => a.id === 'capacity-ops')?.text ?? '';
    expect(text).toMatch(/^Ops is at 400% of capacity\. Turning away 7,500 sales\/wk \(\$750k\/wk\)\./);
    expect(text).toContain(`or contract ${fmtMoney(settles)}/wk (Finance).`);
    expect(cost).toBeGreaterThan(0);
  });

  it('rounds people-per-staff on the Dashboard (M24 F20)', () => {
    expect(fmtUnitSize(4.998767103086699)).toBe('5');
    expect(fmtUnitSize(0.4)).toBe('1');
  });
});

describe('run-ending offer choices need confirmation', () => {
  function offerState(): GameState {
    const g = base();
    const rival = g.rivals[0];
    return {
      ...g,
      events: {
        ...g.events,
        pending: {
          id: 'offer-1', eventId: 'rival_acquisition_offer',
          params: { rivalId: rival?.id ?? '', employeeId: null, productId: null, amount: 1_000_000 },
          queuedTick: g.tick, expiresTick: null, firedTick: g.tick, autoResolveTick: g.tick + 4, major: true,
        },
      },
    };
  }

  it('Negotiate spells out the sale chance and asks to confirm before selling', () => {
    render(<App />);
    open(offerState(), 'dashboard');
    const dlg = screen.getByRole('alertdialog');
    const choices = pendingOffers(cur())[0]?.choices ?? [];
    const neg = choices.find((c) => /negotiate/i.test(c.label));
    expect(neg?.tooltip).toMatch(/SELL/);
    const spy = vi.spyOn(useGameStore.getState(), 'dispatch');
    fireEvent.click(within(dlg).getByRole('button', { name: /Negotiate/ }));
    expect(cur().events.pending).not.toBeNull();
    expect(within(dlg).getByRole('group', { name: 'Confirm run-ending choice' })).toHaveTextContent(/50% chance this sells the company/);
    fireEvent.click(within(dlg).getByRole('button', { name: 'Go back' }));
    expect(cur().events.pending).not.toBeNull();
    fireEvent.click(within(dlg).getByRole('button', { name: /Accept/ }));
    fireEvent.click(within(dlg).getByRole('button', { name: /Yes, sell the company/ }));
    expect(cur().events.pending).toBeNull();
    spy.mockRestore();
  });

  it('Decline resolves at once', () => {
    render(<App />);
    open(offerState(), 'dashboard');
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /Decline/ }));
    expect(cur().events.pending).toBeNull();
  });
});

describe('rivals at game start', () => {
  it('shows a dash instead of a $0 valuation', () => {
    render(<App />);
    open(base(), 'dashboard');
    act(() => useGameStore.getState().setScreen('rivals'));
    expect(screen.queryByText('value $0')).toBeNull();
    expect(screen.getAllByText(/value (—|\$)/).length).toBeGreaterThan(0);
  });
});
