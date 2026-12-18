// Pure helpers behind DataTable: sorting, filtering, range selection and the virtual window. No React here.

export type SortDir = 'asc' | 'desc';
export interface SortKey {
  id: string;
  dir: SortDir;
}
export type SortValue = number | string | boolean | null | undefined;

/** A filter chip. Chips in the same `group` are OR'ed; different groups (and ungrouped chips) are AND'ed. */
export interface FilterChip<T> {
  id: string;
  label: string;
  group?: string;
  /** Shown once, as a small label before the first chip of the group (what the chips filter by). */
  groupLabel?: string;
  test: (row: T) => boolean;
}

/**
 * Header click. Plain click: sort by this column only (asc, or flip if it already is the only key).
 * Shift-click: add the column as a further key; again flips it to desc; a third time removes it.
 */
export function nextSort(sort: readonly SortKey[], id: string, multi: boolean): SortKey[] {
  const at = sort.findIndex((k) => k.id === id);
  if (!multi) {
    const only = sort.length === 1 && at === 0;
    return [{ id, dir: only && sort[0]?.dir === 'asc' ? 'desc' : 'asc' }];
  }
  if (at < 0) return [...sort, { id, dir: 'asc' }];
  if (sort[at]?.dir === 'asc') return sort.map((k, i) => (i === at ? { id, dir: 'desc' as const } : k));
  return sort.filter((_, i) => i !== at);
}

function isBlank(v: SortValue): boolean {
  return v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));
}

/** One shared collator: `localeCompare(b, undefined, options)` builds a fresh one per call, which dominated sorting 240+ rows every tick. */
const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Compares two sort values; blanks always sort last whatever the direction. */
export function compareValues(a: SortValue, b: SortValue, dir: SortDir): number {
  const ba = isBlank(a);
  const bb = isBlank(b);
  if (ba || bb) return ba === bb ? 0 : ba ? 1 : -1;
  let c: number;
  if (typeof a === 'string' && typeof b === 'string') c = COLLATOR.compare(a, b);
  else c = Number(a) - Number(b);
  return dir === 'asc' ? c : -c;
}

/** Stable multi-key sort. Keys whose column has no `sortValue` are ignored. */
export function sortRows<T>(
  rows: readonly T[],
  sort: readonly SortKey[],
  valueOf: (id: string) => ((row: T) => SortValue) | undefined,
): T[] {
  const keys = sort.flatMap((k) => {
    const fn = valueOf(k.id);
    return fn ? [{ fn, dir: k.dir }] : [];
  });
  if (keys.length === 0) return rows.slice();
  const decorated = rows.map((row, i) => ({ row, i, v: keys.map((k) => k.fn(row)) }));
  decorated.sort((a, b) => {
    for (let k = 0; k < keys.length; k++) {
      const c = compareValues(a.v[k], b.v[k], keys[k]!.dir);
      if (c !== 0) return c;
    }
    return a.i - b.i;
  });
  return decorated.map((d) => d.row);
}

export function filterRows<T>(rows: readonly T[], chips: readonly FilterChip<T>[], active: readonly string[]): T[] {
  const on = chips.filter((c) => active.includes(c.id));
  if (on.length === 0) return rows.slice();
  const groups = new Map<string, FilterChip<T>[]>();
  for (const c of on) {
    const g = c.group ?? `#${c.id}`;
    groups.set(g, [...(groups.get(g) ?? []), c]);
  }
  const sets = [...groups.values()];
  return rows.filter((r) => sets.every((set) => set.some((c) => c.test(r))));
}

/** Keys from `anchor` to `target` inclusive, in display order. Falls back to just `target` if the anchor is gone. */
export function rangeKeys(order: readonly string[], anchor: string | null, target: string): string[] {
  const b = order.indexOf(target);
  if (b < 0) return [];
  const a = anchor === null ? -1 : order.indexOf(anchor);
  if (a < 0) return [target];
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  return order.slice(lo, hi + 1);
}

/** Rows to render for a scroll position: [start, end) with overscan, clamped to the row count. */
export function visibleWindow(
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  count: number,
  overscan = 6,
): { start: number; end: number } {
  const first = Math.floor(Math.max(0, scrollTop) / rowHeight);
  const shown = Math.ceil(Math.max(viewportHeight, rowHeight) / rowHeight) + 1;
  const start = Math.max(0, first - overscan);
  const end = Math.min(count, first + shown + overscan);
  return { start: Math.min(start, end), end };
}

/** scrollTop that brings row `index` fully into view (unchanged if it already is). */
export function scrollToRow(index: number, scrollTop: number, viewportHeight: number, rowHeight: number, headerHeight = 0): number {
  const top = index * rowHeight;
  const bottom = top + rowHeight;
  const visibleH = Math.max(rowHeight, viewportHeight - headerHeight);
  if (top < scrollTop) return top;
  if (bottom > scrollTop + visibleH) return bottom - visibleH;
  return scrollTop;
}
