import { describe, expect, it } from 'vitest';
import { inheritStaffIndex, staffIdsUnique, staffIndexOf } from './staffIndex';
import type { Employee } from './types';

function roster(ids: readonly string[]): Employee[] {
  return ids.map((id) => ({ id }) as Employee);
}

const many = (n: number, prefix = 'emp'): string[] => Array.from({ length: n }, (_, i) => `${prefix}-${String(i)}`);

describe('staffIndexOf', () => {
  it('matches findIndex on small and large rosters, hits and misses', () => {
    for (const ids of [many(5), many(200), [...many(100), 'emp-7', ...many(3, 'x')]]) {
      const staff = roster(ids);
      for (const id of [...ids, 'nope', '', 'emp-7']) expect(staffIndexOf(staff, id)).toBe(staff.findIndex((e) => e.id === id));
    }
  });

  it('returns -1 for non-string ids', () => {
    const staff = roster(many(100));
    expect(staffIndexOf(staff, undefined)).toBe(-1);
    expect(staffIndexOf(staff, 3)).toBe(-1);
  });

  it('notices a roster edited in place (length change or a swapped entry)', () => {
    const staff = roster(many(100));
    expect(staffIndexOf(staff, 'emp-99')).toBe(99);
    staff.push({ id: 'late' } as Employee);
    expect(staffIndexOf(staff, 'late')).toBe(100);
    staff[3] = staff[50] as Employee;
    staff[50] = { id: 'emp-3' } as Employee;
    expect(staffIndexOf(staff, 'emp-50')).toBe(3);
    expect(staffIndexOf(staff, 'emp-3')).toBe(50);
  });

  it('an inherited index serves a same-ids copy', () => {
    const staff = roster(many(100));
    expect(staffIndexOf(staff, 'emp-40')).toBe(40);
    const copy = staff.slice();
    copy[40] = { id: 'emp-40', name: 'changed' } as Employee;
    inheritStaffIndex(staff, copy);
    expect(staffIndexOf(copy, 'emp-40')).toBe(40);
    expect(copy[staffIndexOf(copy, 'emp-40')]).toBe(copy[40]);
  });
});

describe('staffIdsUnique', () => {
  it('is true only for an indexed roster without repeated ids', () => {
    const unique = roster(many(100));
    expect(staffIdsUnique(unique)).toBe(false); // not indexed yet
    staffIndexOf(unique, 'emp-1');
    expect(staffIdsUnique(unique)).toBe(true);
    const repeated = roster([...many(100), 'emp-5']);
    staffIndexOf(repeated, 'emp-5');
    expect(staffIdsUnique(repeated)).toBe(false);
    expect(staffIndexOf(repeated, 'emp-5')).toBe(5);
  });
});
