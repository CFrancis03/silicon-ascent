// People screen: sorting, filtering, bulk assign, research push / revert, and a 400-staff render check.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, rpRates } from '../../../sim';
import type { Employee, GameState, Role } from '../../../sim';
import { App } from '../../App';
import { useGameStore } from '../../store';
import { makeProduct } from '../../../sim/test-utils';
import { usePeopleUi } from './peopleStore';

function emp(over: Partial<Employee> & { id: string }): Employee {
  return {
    name: over.id, role: 'engineer', isFounder: false, skill: 50, specialty: 'software', salary: 500, morale: 70, burnout: 0, loyalty: 50,
    crunch: false, hiredTick: 0, rampWeeksLeft: 0, leaveWeeksLeft: 0, assignment: { kind: 'company' }, lastSalaryChangeTick: null, ...over,
  };
}

function game(extra: Employee[]): GameState {
  const g = createGame({ seed: 5, difficulty: 'normal' });
  return { ...g, company: { ...g.company, cash: 5_000_000, staff: [...g.company.staff, ...extra] } };
}

function open(g: GameState): void {
  act(() => {
    useGameStore.getState().loadGame(g);
    usePeopleUi.getState().reset();
    useGameStore.getState().setScreen('people');
  });
}
const cur = (): GameState => useGameStore.getState().game as GameState;
const grid = (): HTMLElement => screen.getByRole('grid', { name: 'Staff' });
const names = (): string[] =>
  within(grid()).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('gridcell')[1]?.textContent ?? '').filter((n) => !n.includes('founder'));
const chip = (name: string): HTMLElement => within(screen.getByRole('group', { name: 'Staff filters' })).getByRole('button', { name });
const selectAll = (): void => {
  fireEvent.click(screen.getByLabelText('Select all visible rows'));
};

const crew = (): Employee[] => [
  emp({ id: 'eng-a', skill: 30 }),
  emp({ id: 'eng-b', skill: 80, specialty: 'hardware' }),
  emp({ id: 'eng-c', skill: 55, specialty: 'hardware', morale: 10 }),
  emp({ id: 'sal-a', role: 'sales', specialty: null }),
  emp({ id: 'res-a', role: 'researcher', specialty: null, assignment: { kind: 'research', discipline: 'software' } }),
];

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('People table', () => {
  it('makes every column sortable and sorts', () => {
    render(<App />);
    open(game(crew()));
    const sortable = within(grid()).getAllByRole('button', { name: /^Sort by / });
    expect(sortable.length).toBe(15);
    fireEvent.click(within(grid()).getByRole('button', { name: /^Sort by Skill/ }));
    expect(names().filter((n) => n.startsWith('eng-'))).toEqual(['eng-a', 'eng-c', 'eng-b']);
    fireEvent.click(within(grid()).getByRole('button', { name: /^Sort by Skill/ }));
    expect(names().filter((n) => n.startsWith('eng-'))).toEqual(['eng-b', 'eng-c', 'eng-a']);
  });

  it('filters by role, specialty, bench and at-risk (OR within a group, AND across)', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Engineer'));
    expect(names().sort()).toEqual(['eng-a', 'eng-b', 'eng-c']);
    fireEvent.click(chip('Hardware'));
    expect(names().sort()).toEqual(['eng-b', 'eng-c']);
    fireEvent.click(chip('At risk of quitting'));
    expect(names()).toEqual(['eng-c']);
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    fireEvent.click(chip('Unassigned / bench'));
    expect(names()).not.toContain('res-a');
    expect(names()).not.toContain('sal-a');
    expect(names()).toContain('eng-a');
  });

  it('D13: specialty and research-assignment are separate, labelled chip groups', () => {
    render(<App />);
    open(game(crew()));
    const group = screen.getByRole('group', { name: 'Staff filters' });
    expect(within(group).getByText('Specialty:')).toBeInTheDocument();
    expect(within(group).getByText('Assigned to:')).toBeInTheDocument();
    // res-a is a researcher on Software: the Software research chip finds her, the Software specialty chip does not.
    fireEvent.click(chip('Software research'));
    expect(names()).toEqual(['res-a']);
  });

  it('D13: two products with one name are told apart in assignment labels', () => {
    render(<App />);
    const g = game([emp({ id: 'eng-x', assignment: { kind: 'product', productId: 'v2' } })]);
    const v1 = makeProduct({ id: 'v1', name: 'pc 1', stage: 'growth', version: { major: 4, minor: 4 } });
    const v2 = makeProduct({ id: 'v2', name: 'pc 1', stage: 'development', version: { major: 5, minor: 0 } });
    open({ ...g, products: [v1, v2] });
    expect(within(grid()).getByText('Product: pc 1 v5.0 (in development)')).toBeInTheDocument();
  });

  it('bulk-assigns a selection and reports the summary', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Engineer'));
    fireEvent.click(chip('Sales'));
    selectAll();
    fireEvent.click(screen.getByRole('button', { name: 'Set focus' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Set focus to' })).getByRole('button', { name: /^Hardware/ }));
    expect(cur().company.staff.find((e) => e.id === 'eng-a')?.assignment).toEqual({ kind: 'research', discipline: 'hardware' });
    expect(cur().company.staff.find((e) => e.id === 'sal-a')?.assignment).toEqual({ kind: 'company' });
    expect(screen.getByTestId('bulk-result').textContent ?? '').toMatch(/3 moved, .*1 skipped/);
  });

  it('greys out a focus nobody selected can take', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Sales'));
    selectAll();
    fireEvent.click(screen.getByRole('button', { name: 'Set focus' }));
    const item = within(screen.getByRole('group', { name: 'Set focus to' })).getByRole('button', { name: 'Hardware' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(item);
    expect(cur().company.staff.find((e) => e.id === 'sal-a')?.assignment).toEqual({ kind: 'company' });
  });

  it('toggles crunch for the selection and fires with a confirm', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Engineer'));
    selectAll();
    fireEvent.click(screen.getByRole('button', { name: 'Crunch on' }));
    expect(cur().company.staff.filter((e) => e.id.startsWith('eng-')).every((e) => e.crunch)).toBe(true);
    expect(screen.getByTestId('bulk-result').textContent).toMatch(/4 set to crunch on/);
    const before = cur().company.staff.length;
    fireEvent.click(screen.getByRole('button', { name: /^Fire 3/ }));
    expect(cur().company.staff.length).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: /Confirm: Fire 3/ }));
    expect(cur().company.staff.length).toBe(before - 3);
    expect(screen.getByTestId('bulk-result').textContent).toMatch(/3 fired, 1 skipped \(the founder/);
  });

  it('labels company-team managers as coordination, not bench, and a push leaves them put (L1)', () => {
    render(<App />);
    open(game([...crew(), emp({ id: 'mgr-a', role: 'manager', specialty: null })]));
    fireEvent.click(chip('Manager'));
    expect(within(grid()).getByText('Company (coordination)')).toBeInTheDocument();
    fireEvent.click(chip('Manager'));
    fireEvent.click(chip('Unassigned / bench'));
    expect(names()).not.toContain('mgr-a');
    fireEvent.click(chip('Unassigned / bench'));
    selectAll();
    const panel = screen.getByRole('region', { name: 'Research push' });
    expect(within(panel).getByTestId('push-held').textContent).toMatch(/^1 selected manager coordinates the company team \(sales, marketing, support, ops\) and stays put/);
    fireEvent.click(within(panel).getByRole('button', { name: 'Push to Hardware' }));
    expect(cur().company.staff.find((e) => e.id === 'mgr-a')?.assignment).toEqual({ kind: 'company' });
    expect(cur().company.staff.find((e) => e.id === 'eng-a')?.assignment).toEqual({ kind: 'research', discipline: 'hardware' });
  });

  it('pushes the selection to a discipline, previews RP, and reverts', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Engineer'));
    selectAll();
    const panel = screen.getByRole('region', { name: 'Research push' });
    fireEvent.change(within(panel).getByLabelText('Push discipline'), { target: { value: 'hardware' } });
    expect(within(panel).getByTestId('push-eligible')).toHaveTextContent('4');
    expect(Number(within(panel).getByTestId('push-current').textContent)).toBeCloseTo(rpRates(cur()).hardware, 1);
    expect(Number(within(panel).getByTestId('push-projected').textContent)).toBeGreaterThan(Number(within(panel).getByTestId('push-current').textContent));
    fireEvent.click(within(panel).getByRole('button', { name: 'Push to Hardware' }));
    const focus = (id: string) => cur().company.staff.find((e) => e.id === id)?.assignment;
    expect(focus('eng-a')).toEqual({ kind: 'research', discipline: 'hardware' });
    expect(usePeopleUi.getState().lastPush?.entries['eng-a']?.from).toEqual({ kind: 'company' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Revert push' }));
    expect(focus('eng-a')).toEqual({ kind: 'company' });
    expect(focus('eng-b')).toEqual({ kind: 'company' });
    expect(within(panel).getByRole('button', { name: 'Revert push' })).toBeDisabled();
  });

  it('acts only on selected rows that pass the filters, and says how many are hidden', () => {
    render(<App />);
    open(game(crew()));
    selectAll();
    fireEvent.click(chip('Engineer'));
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' })).toHaveTextContent(/\d+ selected \(\d+ hidden by filters\)/);
    expect(screen.getByTestId('selection-live')).toHaveTextContent(/hidden by filters/);
    expect(screen.getByTestId('dt-shown')).toHaveTextContent(/^\d+ of \d+ shown$/);
    fireEvent.click(screen.getByRole('button', { name: /^Fire 3/ }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm: Fire 3/ }));
    const ids = cur().company.staff.map((e) => e.id);
    expect(ids).not.toContain('eng-a');
    expect(ids).not.toContain('eng-b');
    expect(ids).not.toContain('eng-c');
    expect(ids).toEqual(expect.arrayContaining(['sal-a', 'res-a']));
    expect(grid()).toHaveFocus();
  });

  it('drops people who vanish from the selection after a tick', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Engineer'));
    selectAll();
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' })).toHaveTextContent(/^4 selected/);
    act(() => {
      const g = cur();
      useGameStore.setState({ game: { ...g, company: { ...g.company, staff: g.company.staff.filter((e) => e.id !== 'eng-a') } } });
    });
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' })).toHaveTextContent(/^3 selected/);
    expect(screen.getByRole('button', { name: /^Fire 2/ })).toBeInTheDocument();
  });

  it('closes the focus menu with Escape and returns focus', () => {
    render(<App />);
    open(game(crew()));
    selectAll();
    const trigger = screen.getByRole('button', { name: 'Set focus' });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('sets salary to market in one store update and skips the founder', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Engineer'));
    selectAll();
    const founderBefore = cur().company.staff.find((e) => e.isFounder)?.salary;
    let updates = 0;
    const unsub = useGameStore.subscribe((st, prev) => {
      if (st.game !== prev.game) updates++;
    });
    fireEvent.click(screen.getByRole('button', { name: 'Raise to market' }));
    unsub();
    expect(updates).toBe(1);
    expect(cur().company.staff.find((e) => e.isFounder)?.salary).toBe(founderBefore);
  });

  it('Raise to market never cuts pay; Reset to market is a separate confirmed choice (M9)', () => {
    render(<App />);
    open(game([emp({ id: 'poached', salary: 90_000 }), emp({ id: 'cheap', salary: 10 })]));
    fireEvent.click(chip('Engineer'));
    selectAll();
    const pay = (id: string): number => cur().company.staff.find((e) => e.id === id)?.salary ?? 0;
    fireEvent.click(screen.getByRole('button', { name: 'Raise to market' }));
    expect(pay('poached')).toBe(90_000);
    expect(pay('cheap')).toBeGreaterThan(10);
    expect(screen.getByTestId('bulk-result').textContent).toMatch(/paid above market left alone/);
    // The cut needs its own button and a confirmation.
    fireEvent.click(screen.getByRole('button', { name: /^Reset to market \(cuts 1\)/ }));
    expect(pay('poached')).toBe(90_000);
    fireEvent.click(screen.getByRole('button', { name: /^Confirm: Reset to market/ }));
    expect(pay('poached')).toBeLessThan(90_000);
  });

  it('a failing quiet dispatch leaves the game untouched and shows no toast', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Engineer'));
    selectAll();
    const real = useGameStore.getState().dispatchQuiet;
    act(() => {
      useGameStore.setState({ toasts: [], dispatchQuiet: () => ({ state: cur(), error: 'Nope, rejected.' }) });
    });
    const before = cur();
    fireEvent.click(screen.getByRole('button', { name: 'Crunch on' }));
    expect(cur()).toBe(before);
    expect(useGameStore.getState().toasts).toHaveLength(0);
    expect(screen.getByTestId('bulk-result').textContent).toMatch(/Nope, rejected/);
    useGameStore.setState({ dispatchQuiet: real });
  });

  it('summary strip RP comes from the Research selector', () => {
    render(<App />);
    open(game(crew()));
    const strip = screen.getByRole('region', { name: 'Staff summary' });
    expect(within(strip).getByTestId('rp-software')).toHaveTextContent(rpRates(cur()).software.toFixed(1));
    expect(within(strip).getByText('Bench')).toBeInTheDocument();
  });
});

describe('Research push revert', () => {
  const focus = (id: string) => cur().company.staff.find((e) => e.id === id)?.assignment;
  const panel = (): HTMLElement => screen.getByRole('region', { name: 'Research push' });
  const push = (d: string): void => {
    fireEvent.change(within(panel()).getByLabelText('Push discipline'), { target: { value: d } });
    fireEvent.click(within(panel()).getByRole('button', { name: new RegExp(`^Push to ${d}`, 'i') }));
  };

  it('a manual refocus between pushes becomes the revert baseline', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Hardware'));
    selectAll();
    push('hardware');
    const sw = { kind: 'research', discipline: 'software' } as const;
    act(() => {
      useGameStore.getState().dispatch({ type: 'assign', employeeId: 'eng-b', assignment: sw });
    });
    push('hardware');
    expect(usePeopleUi.getState().lastPush?.entries['eng-b']?.from).toEqual(sw);
    expect(usePeopleUi.getState().lastPush?.entries['eng-c']?.from).toEqual({ kind: 'company' });
    fireEvent.click(within(panel()).getByRole('button', { name: 'Revert push' }));
    expect(focus('eng-b')).toEqual(sw);
    expect(focus('eng-c')).toEqual({ kind: 'company' });
  });

  it('reverts both of two pushes to different disciplines', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Hardware'));
    selectAll();
    push('hardware');
    expect(focus('eng-b')).toEqual({ kind: 'research', discipline: 'hardware' });
    fireEvent.click(chip('Hardware'));
    fireEvent.click(screen.getByLabelText('Select all visible rows'));
    fireEvent.click(screen.getByLabelText('Select all visible rows'));
    fireEvent.click(chip('Software'));
    selectAll();
    push('software');
    expect(focus('eng-a')).toEqual({ kind: 'research', discipline: 'software' });
    fireEvent.click(within(panel()).getByRole('button', { name: 'Revert push' }));
    expect(focus('eng-a')).toEqual({ kind: 'company' });
    expect(focus('eng-b')).toEqual({ kind: 'company' });
    expect(focus('eng-c')).toEqual({ kind: 'company' });
  });

  it('leaves people alone who moved again, and skips ones whose product is gone', () => {
    render(<App />);
    open(game(crew()));
    const hw = { kind: 'research', discipline: 'hardware' } as const;
    act(() => {
      useGameStore.getState().dispatch({ type: 'assignMany', employeeIds: ['eng-a', 'eng-b', 'eng-c'], assignment: hw });
      useGameStore.getState().dispatch({ type: 'assignMany', employeeIds: ['eng-b'], assignment: { kind: 'research', discipline: 'software' } });
      usePeopleUi.getState().setLastPush({
        tick: 0,
        entries: {
          'eng-a': { from: { kind: 'company' }, to: hw },
          'eng-b': { from: { kind: 'company' }, to: hw },
          'eng-c': { from: { kind: 'product', productId: 'retired-product' }, to: hw },
        },
      });
    });
    fireEvent.click(chip('Engineer'));
    selectAll();
    fireEvent.click(within(panel()).getByRole('button', { name: 'Revert push' }));
    expect(focus('eng-a')).toEqual({ kind: 'company' });
    expect(focus('eng-b')).toEqual({ kind: 'research', discipline: 'software' });
    expect(focus('eng-c')).toEqual(hw);
    expect(screen.getByTestId('bulk-result').textContent).toMatch(/1 moved back.*1 skipped.*1 left alone/);
  });

  it('resets the revert record and result message on new game and load', () => {
    render(<App />);
    open(game(crew()));
    const seed = (): void => {
      act(() => {
        usePeopleUi.getState().setLastPush({ tick: 0, entries: { x: { from: { kind: 'company' }, to: { kind: 'company' } } } });
        usePeopleUi.getState().setMessage({ kind: 'info', text: 'hi' });
      });
    };
    seed();
    act(() => useGameStore.getState().loadGame(game(crew())));
    expect(usePeopleUi.getState().lastPush).toBeNull();
    expect(usePeopleUi.getState().message).toBeNull();
    seed();
    act(() => {
      useGameStore.getState().newGame({ seed: 9, difficulty: 'normal' });
    });
    expect(usePeopleUi.getState().lastPush).toBeNull();
    expect(usePeopleUi.getState().message).toBeNull();
  });
});

describe('People table at 400 staff', () => {
  const roles: Role[] = ['engineer', 'researcher', 'designer', 'sales', 'manager', 'ops'];
  const big = (): Employee[] =>
    Array.from({ length: 400 }, (_, i) => emp({ id: `p${String(i).padStart(3, '0')}`, role: roles[i % roles.length] ?? 'engineer', specialty: i % 3 === 0 ? 'hardware' : 'software', skill: (i * 7) % 100 }));

  it('renders only a window of rows, quickly, and re-renders a tick quickly', () => {
    const g = game(big());
    const t0 = performance.now();
    render(<App />);
    open(g);
    const first = performance.now() - t0;
    expect(within(grid()).getAllByRole('row').length).toBeLessThan(60);
    expect(screen.getByText(/401 rows/)).toBeInTheDocument();
    const t1 = performance.now();
    for (let i = 0; i < 5; i++) act(() => useGameStore.getState().tick());
    const perTick = (performance.now() - t1) / 5;
    // Generous bounds for jsdom/CI; the Playwright frame-time check is the strict one.
    expect(first).toBeLessThan(4000);
    expect(perTick).toBeLessThan(500);
  });
});

describe('dispatchBatch and push baselines', () => {
  it('dispatchBatch skips failures, notifies once per applied action and matches sequential dispatch', async () => {
    const { onPlayerAction } = await import('../../store');
    const actions = [
      { type: 'setSalary', employeeId: 'eng-a', salary: 900 },
      { type: 'setSalary', employeeId: 'nobody', salary: 900 },
      { type: 'setSalary', employeeId: 'eng-b', salary: 700 },
    ] as const;
    open(game(crew()));
    const seen: string[] = [];
    const off = onPlayerAction((a) => seen.push(a.type));
    let updates = 0;
    const unsub = useGameStore.subscribe((s, p) => {
      if (s.game !== p.game) updates++;
    });
    const results = useGameStore.getState().dispatchBatch([...actions]);
    unsub();
    off();
    expect(results.map((r) => r?.error === null)).toEqual([true, false, true]);
    expect(updates).toBe(1);
    expect(seen).toEqual(['setSalary', 'setSalary']);
    const batched = cur();

    open(game(crew()));
    for (const a of actions) useGameStore.getState().dispatchQuiet(a);
    expect(cur()).toEqual(batched);
  });


  it('notes the refocus ramp in the assignment dropdown and warns about underpaid staff (F18, F5)', () => {
    open(game([emp({ id: 'a', salary: 50 }), emp({ id: 'b', salary: 50 }), emp({ id: 'c', salary: 50 })]));
    render(<App />);
    const sel = screen.getByLabelText('Assignment for a');
    const texts = within(sel).getAllByRole('option').map((o) => o.textContent ?? '');
    expect(texts.some((t) => /wk at 50% output/.test(t))).toBe(true);
    expect(screen.getByText(/3 people are paid under 90% of the market rate/)).toBeInTheDocument();
  });
});

describe('hire button tooltip (M24 F2)', () => {
  it('shows the fee now, the weekly cost and the runway after hiring', () => {
    render(<App />);
    const g = game([]);
    const cand = { id: 'c1', name: 'Grace Hopper', role: 'researcher' as const, skill: 50, specialty: null, askSalary: 400, expiresTick: 100 };
    open({ ...g, company: { ...g.company, cash: 80_000, candidates: [cand] } });
    const row = screen.getByText('Grace Hopper').closest('tr') as HTMLElement;
    fireEvent.focus(within(row).getByRole('button', { name: 'Hire' }).parentElement as HTMLElement);
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent(/Fee, paid now.*\$1,600/);
    expect(tip).toHaveTextContent(/Weekly cost.*\+\$4\d\d\/wk/);
    expect(tip).toHaveTextContent(/Runway after hiring/);
  });
});

describe('planSalaryToMarket (M9)', () => {
  const rows = [
    { id: 'low', salary: 100, marketSalary: 200, isFounder: false },
    { id: 'high', salary: 900, marketSalary: 300, isFounder: false },
    { id: 'ok', salary: 300, marketSalary: 300, isFounder: false },
    { id: 'boss', salary: 0, marketSalary: 400, isFounder: true },
  ];
  it('raise mode only raises; reset mode also cuts', async () => {
    const { planSalaryToMarket } = await import('./staffLogic');
    const raise = planSalaryToMarket(rows, 'raise');
    expect(raise).toMatchObject({ raiseCost: 100, cutSaving: 0, keptAbove: 1, atMarket: 1, founders: 1 });
    expect(raise.cuts).toHaveLength(0);
    const reset = planSalaryToMarket(rows, 'reset');
    expect(reset.cuts).toEqual([{ id: 'high', from: 900, to: 300 }]);
    expect(reset).toMatchObject({ cutSaving: 600, keptAbove: 0 });
  });
});

describe('L27 leftovers', () => {
  it('Hire buttons are disabled with the reason when the office is full', () => {
    render(<App />);
    const filler = Array.from({ length: 4 }, (_, i) => emp({ id: `f-${String(i)}` }));
    const base = game(filler);
    const cand = { id: 'c-1', name: 'Cand One', role: 'engineer' as const, skill: 60, specialty: 'software' as const, askSalary: 500, expiresTick: 999 };
    open({ ...base, company: { ...base.company, officeTier: 0, staff: [...base.company.staff].slice(0, 4), candidates: [cand] } });
    const row = screen.getByText('Cand One').closest('tr') as HTMLElement;
    expect(within(row).getByRole('button', { name: 'Hire' })).toBeDisabled();
    // With room, the same button is enabled.
    open({ ...base, company: { ...base.company, officeTier: 2, candidates: [cand] } });
    expect(within(screen.getByText('Cand One').closest('tr') as HTMLElement).getByRole('button', { name: 'Hire' })).toBeEnabled();
  });

  it('the candidate table no longer prints "Accepts 100%" on every row', () => {
    render(<App />);
    open(game([]));
    expect(screen.queryByRole('columnheader', { name: 'Accepts' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'Lowest offer' })).toBeInTheDocument();
  });

  it('a bulk-action result does not follow you to another screen', () => {
    render(<App />);
    open(game(crew()));
    act(() => usePeopleUi.getState().setMessage({ kind: 'info', text: 'Push reverted: 3 moved back.' }));
    expect(screen.getByTestId('bulk-result')).toHaveTextContent('Push reverted');
    act(() => useGameStore.getState().setScreen('products'));
    expect(usePeopleUi.getState().message).toBeNull();
    expect(screen.queryByText(/Push reverted/)).toBeNull();
  });
});
