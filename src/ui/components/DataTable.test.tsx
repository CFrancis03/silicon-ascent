import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from './DataTable';
import type { Column, FilterChip } from './DataTable';
import { compareValues, filterRows, nextSort, rangeKeys, scrollToRow, sortRows, visibleWindow } from './dataTableLogic';

interface Row {
  id: string;
  name: string;
  role: 'eng' | 'sales' | 'research';
  skill: number;
  salary: number | null;
}

const ROLES = ['eng', 'sales', 'research'] as const;
const makeRows = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `e${String(i)}`,
    name: `Person ${String(i).padStart(3, '0')}`,
    role: ROLES[i % 3]!,
    skill: (i * 37) % 100,
    salary: i % 10 === 0 ? null : 1000 + i,
  }));

const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', cell: (r) => r.name, sortValue: (r) => r.name },
  { id: 'role', header: 'Role', cell: (r) => r.role, sortValue: (r) => r.role },
  { id: 'skill', header: 'Skill', cell: (r) => r.skill, sortValue: (r) => r.skill, align: 'right' },
  { id: 'salary', header: 'Salary', cell: (r) => r.salary ?? '-', sortValue: (r) => r.salary },
];
const chips: FilterChip<Row>[] = [
  { id: 'eng', label: 'Engineers', group: 'role', test: (r) => r.role === 'eng' },
  { id: 'sales', label: 'Sales', group: 'role', test: (r) => r.role === 'sales' },
  { id: 'skilled', label: 'Skill 50+', test: (r) => r.skill >= 50 },
];
const key = (r: Row) => r.id;

describe('dataTableLogic', () => {
  it('nextSort: click sets/flips one key, shift-click adds, flips, removes', () => {
    expect(nextSort([], 'a', false)).toEqual([{ id: 'a', dir: 'asc' }]);
    expect(nextSort([{ id: 'a', dir: 'asc' }], 'a', false)).toEqual([{ id: 'a', dir: 'desc' }]);
    expect(nextSort([{ id: 'a', dir: 'desc' }], 'a', false)).toEqual([{ id: 'a', dir: 'asc' }]);
    expect(nextSort([{ id: 'a', dir: 'asc' }, { id: 'b', dir: 'asc' }], 'a', false)).toEqual([{ id: 'a', dir: 'asc' }]);
    const two = nextSort([{ id: 'a', dir: 'asc' }], 'b', true);
    expect(two).toEqual([{ id: 'a', dir: 'asc' }, { id: 'b', dir: 'asc' }]);
    const flipped = nextSort(two, 'b', true);
    expect(flipped[1]).toEqual({ id: 'b', dir: 'desc' });
    expect(nextSort(flipped, 'b', true)).toEqual([{ id: 'a', dir: 'asc' }]);
  });

  it('compareValues sorts blanks last in both directions and strings naturally', () => {
    expect(compareValues(null, 1, 'asc')).toBe(1);
    expect(compareValues(null, 1, 'desc')).toBe(1);
    expect(compareValues(Number.NaN, 1, 'desc')).toBe(1);
    expect(compareValues('item 2', 'item 10', 'asc')).toBeLessThan(0);
    expect(compareValues(3, 2, 'desc')).toBeLessThan(0);
  });

  it('sortRows is stable and multi-key', () => {
    const rows = makeRows(30);
    const out = sortRows(rows, [{ id: 'role', dir: 'asc' }, { id: 'skill', dir: 'desc' }], (id) => columns.find((c) => c.id === id)?.sortValue);
    for (let i = 1; i < out.length; i++) {
      const a = out[i - 1]!;
      const b = out[i]!;
      expect(a.role <= b.role).toBe(true);
      if (a.role === b.role) expect(a.skill).toBeGreaterThanOrEqual(b.skill);
    }
    // No keys: original order.
    expect(sortRows(rows, [], () => undefined)).toEqual(rows);
  });

  it('filterRows ORs chips in one group and ANDs across groups', () => {
    const rows = makeRows(60);
    const both = filterRows(rows, chips, ['eng', 'sales']);
    expect(both.every((r) => r.role !== 'research')).toBe(true);
    expect(both).toHaveLength(40);
    const skilledEng = filterRows(rows, chips, ['eng', 'skilled']);
    expect(skilledEng.every((r) => r.role === 'eng' && r.skill >= 50)).toBe(true);
    expect(filterRows(rows, chips, [])).toHaveLength(60);
  });

  it('rangeKeys works in either direction and without an anchor', () => {
    const order = ['a', 'b', 'c', 'd', 'e'];
    expect(rangeKeys(order, 'b', 'd')).toEqual(['b', 'c', 'd']);
    expect(rangeKeys(order, 'd', 'b')).toEqual(['b', 'c', 'd']);
    expect(rangeKeys(order, null, 'c')).toEqual(['c']);
    expect(rangeKeys(order, 'zz', 'c')).toEqual(['c']);
  });

  it('visibleWindow and scrollToRow', () => {
    expect(visibleWindow(0, 320, 32, 400, 5)).toEqual({ start: 0, end: 16 });
    expect(visibleWindow(3200, 320, 32, 400, 5)).toEqual({ start: 95, end: 116 });
    expect(visibleWindow(99999, 320, 32, 400, 5).end).toBe(400);
    expect(visibleWindow(0, 320, 32, 0).end).toBe(0);
    expect(scrollToRow(0, 100, 320, 32)).toBe(0);
    expect(scrollToRow(20, 0, 320, 32, 32)).toBe(21 * 32 - 288);
    expect(scrollToRow(5, 0, 320, 32)).toBe(0);
  });
});

const bodyRows = () => screen.getAllByRole('row').filter((r) => r.getAttribute('aria-rowindex') !== '1');
const names = () => bodyRows().map((r) => within(r).getAllByRole('gridcell')[0]!.textContent);

describe('DataTable', () => {
  it('virtualizes: 400 rows render only a window, and scrolling moves it', () => {
    render(<DataTable rows={makeRows(400)} columns={columns} rowKey={key} label="Staff" initialHeight={320} rowHeight={32} overscan={4} />);
    const grid = screen.getByRole('grid', { name: 'Staff' });
    expect(grid).toHaveAttribute('aria-rowcount', '401');
    expect(bodyRows().length).toBeLessThan(30);
    expect(names()[0]).toBe('Person 000');
    grid.scrollTop = 32 * 200;
    fireEvent.scroll(grid);
    expect(bodyRows().length).toBeLessThan(30);
    expect(names()).toContain('Person 200');
    expect(names()).not.toContain('Person 000');
  });

  it('sorts by any column, flips on a second click, and multi-sorts with shift-click', () => {
    render(<DataTable rows={makeRows(12)} columns={columns} rowKey={key} label="Staff" />);
    fireEvent.click(screen.getByRole('button', { name: /^Sort by Skill/ }));
    const skills = () => bodyRows().map((r) => Number(within(r).getAllByRole('gridcell')[2]!.textContent));
    expect(skills()).toEqual([...skills()].sort((a, b) => a - b));
    expect(screen.getByRole('columnheader', { name: /Skill/ })).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(screen.getByRole('button', { name: /^Sort by Skill/ }));
    expect(skills()).toEqual([...skills()].sort((a, b) => b - a));

    fireEvent.click(screen.getByRole('button', { name: /^Sort by Role/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Sort by Salary/ }), { shiftKey: true });
    const rows = bodyRows().map((r) => within(r).getAllByRole('gridcell').map((c) => c.textContent));
    for (let i = 1; i < rows.length; i++) {
      const [, ra, , sa] = rows[i - 1]!;
      const [, rb, , sb] = rows[i]!;
      expect(ra! <= rb!).toBe(true);
      if (ra === rb && sa !== '-' && sb !== '-') expect(Number(sa)).toBeLessThanOrEqual(Number(sb));
      if (ra === rb && sa === '-') expect(sb).toBe('-'); // blanks last within the group
    }
  });

  it('filter chips narrow the rows and report the count', () => {
    render(<DataTable rows={makeRows(30)} columns={columns} rowKey={key} label="Staff" filters={chips} />);
    fireEvent.click(screen.getByRole('button', { name: 'Engineers' }));
    expect(screen.getByRole('button', { name: 'Engineers' })).toHaveAttribute('aria-pressed', 'true');
    expect(bodyRows().every((r) => within(r).getAllByRole('gridcell')[1]!.textContent === 'eng')).toBe(true);
    expect(screen.getByText(/10 of 30 rows/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText(/30 rows/)).toBeInTheDocument();
  });

  it('multi-select: checkbox toggle, shift-range, select-all-visible respects filters', () => {
    const onSel = vi.fn();
    function Harness() {
      const [sel, setSel] = useState<ReadonlySet<string>>(new Set());
      return (
        <DataTable
          rows={makeRows(30)}
          columns={columns}
          rowKey={key}
          label="Staff"
          filters={chips}
          selectable
          selected={sel}
          onSelectionChange={(s) => {
            setSel(s);
            onSel(s);
          }}
        />
      );
    }
    render(<Harness />);
    const box = (i: number) => screen.getByRole('checkbox', { name: `Select row ${String(i)}` });
    fireEvent.click(box(2));
    fireEvent.click(box(5), { shiftKey: true });
    expect([...(onSel.mock.lastCall![0] as Set<string>)].sort()).toEqual(['e1', 'e2', 'e3', 'e4']);
    fireEvent.click(box(3));
    expect((onSel.mock.lastCall![0] as Set<string>).has('e2')).toBe(false);

    const all = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Select all visible rows' });
    expect(all.indeterminate).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Sales' }));
    fireEvent.click(all);
    const sel = onSel.mock.lastCall![0] as Set<string>;
    // Every sales row plus the earlier picks; no engineer or research row that wasn't picked before.
    expect([...sel].filter((k) => Number(k.slice(1)) % 3 === 1)).toHaveLength(10);
    expect(sel.has('e0')).toBe(false);
    expect(all.checked).toBe(true);
    fireEvent.click(all);
    expect([...(onSel.mock.lastCall![0] as Set<string>)].sort()).toEqual(['e3']);
  });

  it('keyboard: arrows move, Space toggles without pausing the game, Shift+arrow extends, Ctrl+A, Enter activates', () => {
    const onActivate = vi.fn();
    const onSel = vi.fn();
    const windowKey = vi.fn();
    window.addEventListener('keydown', windowKey);
    render(<DataTable rows={makeRows(10)} columns={columns} rowKey={key} label="Staff" selectable onSelectionChange={onSel} onRowActivate={onActivate} />);
    const grid = screen.getByRole('grid');
    grid.focus();
    fireEvent.focus(grid);
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    const active = document.getElementById(grid.getAttribute('aria-activedescendant')!)!;
    expect(within(active).getAllByRole('gridcell')[1]!.textContent).toBe('Person 002');
    fireEvent.keyDown(grid, { key: ' ' });
    expect([...(onSel.mock.lastCall![0] as Set<string>)]).toEqual(['e2']);
    expect(windowKey).not.toHaveBeenCalled();
    fireEvent.keyDown(grid, { key: 'ArrowDown', shiftKey: true });
    fireEvent.keyDown(grid, { key: 'ArrowDown', shiftKey: true });
    expect([...(onSel.mock.lastCall![0] as Set<string>)].sort()).toEqual(['e2', 'e3', 'e4']);
    fireEvent.keyDown(grid, { key: 'Enter' });
    expect((onActivate.mock.lastCall![0] as Row).id).toBe('e4');
    fireEvent.keyDown(grid, { key: 'End' });
    fireEvent.keyDown(grid, { key: 'Enter' });
    expect((onActivate.mock.lastCall![0] as Row).id).toBe('e9');
    fireEvent.keyDown(grid, { key: 'a', ctrlKey: true });
    expect((onSel.mock.lastCall![0] as Set<string>).size).toBe(10);
    window.removeEventListener('keydown', windowKey);
  });

  it('row click selects one, ctrl-click toggles, clicks on controls inside a row are left alone', () => {
    const onSel = vi.fn();
    const cols: Column<Row>[] = [...columns, { id: 'act', header: 'Act', cell: (r) => <button type="button">Go {r.id}</button> }];
    render(<DataTable rows={makeRows(5)} columns={cols} rowKey={key} label="Staff" selectable onSelectionChange={onSel} />);
    fireEvent.click(screen.getByText('Person 001'));
    expect([...(onSel.mock.lastCall![0] as Set<string>)]).toEqual(['e1']);
    fireEvent.click(screen.getByText('Person 003'), { ctrlKey: true });
    expect([...(onSel.mock.lastCall![0] as Set<string>)].sort()).toEqual(['e1', 'e3']);
    const calls = onSel.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Go e4' }));
    expect(onSel.mock.calls.length).toBe(calls);
  });

  it('shows the empty state when filters match nothing', () => {
    const none: FilterChip<Row>[] = [{ id: 'none', label: 'Nobody', test: () => false }];
    render(<DataTable rows={makeRows(5)} columns={columns} rowKey={key} label="Staff" filters={none} defaultActiveFilters={['none']} empty="No staff match." />);
    expect(screen.getByText('No staff match.')).toBeInTheDocument();
  });
});
