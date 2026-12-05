// People screen: sorting, filtering, bulk assign, research push / revert, and a 400-staff render check.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, rpRates } from '../../../sim';
import type { Employee, GameState, Role } from '../../../sim';
import { App } from '../../App';
import { useGameStore } from '../../store';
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

  it('bulk-assigns a selection and reports the summary', () => {
    render(<App />);
    open(game(crew()));
    fireEvent.click(chip('Engineer'));
    fireEvent.click(chip('Sales'));
    selectAll();
    fireEvent.click(screen.getByRole('button', { name: 'Set focus' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^Hardware/ }));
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
    const item = screen.getByRole('menuitem', { name: 'Hardware' });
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
    expect(usePeopleUi.getState().lastPush?.previous['eng-a']).toEqual({ kind: 'company' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Revert push' }));
    expect(focus('eng-a')).toEqual({ kind: 'company' });
    expect(focus('eng-b')).toEqual({ kind: 'company' });
    expect(within(panel).getByRole('button', { name: 'Revert push' })).toBeDisabled();
  });

  it('summary strip RP comes from the Research selector', () => {
    render(<App />);
    open(game(crew()));
    const strip = screen.getByRole('region', { name: 'Staff summary' });
    expect(within(strip).getByTestId('rp-software')).toHaveTextContent(rpRates(cur()).software.toFixed(1));
    expect(within(strip).getByText('Bench')).toBeInTheDocument();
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
