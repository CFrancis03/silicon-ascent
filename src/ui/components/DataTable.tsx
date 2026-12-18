import { Fragment, memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { filterRows, nextSort, rangeKeys, scrollToRow, sortRows, visibleWindow } from './dataTableLogic';
import type { FilterChip, SortKey, SortValue } from './dataTableLogic';
import { Tooltip } from './Tooltip';

export type { FilterChip, SortKey, SortValue } from './dataTableLogic';

export interface Column<T> {
  id: string;
  header: ReactNode;
  /** Plain-text name for the header (used for aria labels when `header` is not a string). */
  label?: string;
  cell: (row: T) => ReactNode;
  /** Makes the column sortable. */
  sortValue?: (row: T) => SortValue;
  /** CSS grid track, e.g. `120px` or `minmax(0, 2fr)`. Default `minmax(0, 1fr)`. */
  width?: string;
  align?: 'left' | 'right' | 'center';
  /** Explains the column (tooltip on the header). */
  headerTip?: ReactNode;
}

export interface DataTableProps<T> {
  rows: readonly T[];
  columns: readonly Column<T>[];
  rowKey: (row: T) => string;
  /** Accessible name of the grid. */
  label: string;
  rowHeight?: number;
  /** Rows rendered above and below the visible window. */
  overscan?: number;
  /** Viewport height assumed before the first measurement (and in environments without layout). */
  initialHeight?: number;
  className?: string;
  style?: CSSProperties;

  /** Sort keys, primary first. Controlled when `sort` is given. */
  sort?: readonly SortKey[];
  defaultSort?: readonly SortKey[];
  onSortChange?: (sort: readonly SortKey[]) => void;

  filters?: readonly FilterChip<T>[];
  /** Active chip ids. Controlled when given. */
  activeFilters?: readonly string[];
  defaultActiveFilters?: readonly string[];
  onFiltersChange?: (ids: readonly string[]) => void;

  /** Adds a checkbox column and multi-select. */
  selectable?: boolean;
  /** Selected row keys. Controlled when given. */
  selected?: ReadonlySet<string>;
  onSelectionChange?: (keys: Set<string>) => void;
  /** Called with the keys of the rows that pass the active filters whenever they change (selection can include rows hidden by filters). */
  onVisibleKeysChange?: (keys: readonly string[]) => void;

  /** Enter (or double-click) on a row. */
  onRowActivate?: (row: T) => void;
  /** Called when the keyboard-active row changes. */
  onActiveChange?: (row: T | null) => void;
  rowClassName?: (row: T) => string | undefined;
  /** Highlights (and makes keyboard-active) the row with this key; controlled from outside when given. */
  activeRowKey?: string | null;
  /** Rows are grouped by this number ascending before any column sort (e.g. locked rows last); stable. */
  groupFirst?: (row: T) => number;
  /** Shown when no rows pass the filters. */
  empty?: ReactNode;
  /** Extra content on the toolbar row (right side), e.g. bulk actions. */
  toolbar?: ReactNode;
  /** Tutorial anchors (`data-tour`) for the whole table, its filter chip row and its header row. */
  tour?: string;
  tourFilters?: string;
  tourHead?: string;
}

function useControlled<V>(value: V | undefined, initial: V, onChange?: (v: V) => void): [V, (v: V) => void] {
  const [inner, setInner] = useState(initial);
  const current = value === undefined ? inner : value;
  const set = useCallback(
    (v: V) => {
      if (value === undefined) setInner(v);
      onChange?.(v);
    },
    [value, onChange],
  );
  return [current, set];
}


interface RowProps<T> {
  row: T;
  rowKey: string;
  index: number;
  id: string;
  columns: readonly Column<T>[];
  template: string;
  rowHeight: number;
  selectable: boolean;
  isSel: boolean;
  isActive: boolean;
  extraClass: string;
  onRowClick: (e: ReactMouseEvent, key: string, index: number) => void;
  onRowDouble: (e: ReactMouseEvent, row: T) => void;
  onCheck: (key: string, shift: boolean) => void;
}

/** One body row. Memoized so scrolling only renders the rows that enter the window, and a tick only the rows whose data changed. */
function RowImpl<T>(p: RowProps<T>) {
  const { row, rowKey: key, index: i } = p;
  return (
    <div
      id={p.id}
      role="row"
      aria-rowindex={i + 2}
      aria-selected={p.selectable ? p.isSel : undefined}
      className={`dt-row${p.isSel ? ' is-selected' : ''}${p.isActive ? ' is-active' : ''} ${p.extraClass}`}
      style={{ gridTemplateColumns: p.template, height: p.rowHeight }}
      onClick={(e) => p.onRowClick(e, key, i)}
      onDoubleClick={(e) => p.onRowDouble(e, row)}
    >
      {p.selectable && (
        <span className="dt-cell dt-check" role="gridcell">
          <input
            type="checkbox"
            tabIndex={-1}
            aria-label={`Select row ${String(i + 1)}`}
            checked={p.isSel}
            onChange={(e) => p.onCheck(key, (e.nativeEvent as MouseEvent).shiftKey)}
          />
        </span>
      )}
      {p.columns.map((c) => (
        <span key={c.id} className={`dt-cell align-${c.align ?? 'left'}`} role="gridcell">
          {c.cell(row)}
        </span>
      ))}
    </div>
  );
}
const Row = memo(RowImpl) as typeof RowImpl;

const NO_SORT: readonly SortKey[] = [];
const NO_FILTERS: readonly string[] = [];
const INTERACTIVE = 'button, a, input, select, textarea, summary, label, [role=button]';

/**
 * Sortable (shift-click for multi-sort), filterable, multi-select grid with a sticky header and virtualized rows.
 * Keyboard (when the grid has focus): arrows / Home / End / PageUp / PageDown move the active row,
 * Shift+arrows extend the selection, Space toggles the active row, Ctrl/Cmd+A selects every visible row,
 * Enter activates the row.
 */
export function DataTable<T>(props: DataTableProps<T>) {
  const {
    rows,
    columns,
    rowKey,
    label,
    rowHeight = 32,
    overscan = 6,
    initialHeight = 480,
    selectable = false,
    filters = [],
    onRowActivate,
    onActiveChange,
    rowClassName,
  } = props;
  const uid = useId();
  const [sort, setSort] = useControlled<readonly SortKey[]>(props.sort, props.defaultSort ?? NO_SORT, props.onSortChange);
  const [active, setActive] = useControlled<readonly string[]>(
    props.activeFilters,
    props.defaultActiveFilters ?? NO_FILTERS,
    props.onFiltersChange,
  );
  const [innerSel, setInnerSel] = useState<ReadonlySet<string>>(() => new Set());
  const selected = props.selected ?? innerSel;
  const onSelectionChange = props.onSelectionChange;
  const setSelected = useCallback(
    (next: Set<string>) => {
      if (props.selected === undefined) setInnerSel(next);
      onSelectionChange?.(next);
    },
    [props.selected, onSelectionChange],
  );

  const view = useMemo(() => {
    const byId = new Map(columns.map((c) => [c.id, c]));
    const sorted = sortRows(filterRows(rows, filters, active), sort, (id) => byId.get(id)?.sortValue);
    const group = props.groupFirst;
    if (!group) return sorted;
    return sorted
      .map((row, i) => ({ row, i, g: group(row) }))
      .sort((a, b) => a.g - b.g || a.i - b.i)
      .map((d) => d.row);
  }, [rows, columns, filters, active, sort, props.groupFirst]);
  const keys = useMemo(() => view.map(rowKey), [view, rowKey]);

  const onVisibleKeysChange = props.onVisibleKeysChange;
  useEffect(() => {
    onVisibleKeysChange?.(keys);
  }, [keys, onVisibleKeysChange]);

  const [innerActiveKey, setActiveKey] = useState<string | null>(null);
  const activeKey = props.activeRowKey === undefined ? innerActiveKey : props.activeRowKey;
  const [anchor, setAnchor] = useState<string | null>(null);
  const activeIndex = activeKey === null ? -1 : keys.indexOf(activeKey);

  // Virtual window.
  const scrollRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(initialHeight);
  const [headerH, setHeaderH] = useState(rowHeight);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientHeight > 0) setViewportH(el.clientHeight);
      const hh = headRef.current?.offsetHeight ?? 0;
      if (hh > 0) setHeaderH(hh);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { start, end } = visibleWindow(scrollTop, viewportH - headerH, rowHeight, view.length, overscan);

  const moveTo = (index: number): string | undefined => {
    const i = Math.max(0, Math.min(view.length - 1, index));
    const key = keys[i];
    if (key === undefined) return undefined;
    setActiveKey(key);
    onActiveChange?.(view[i] ?? null);
    const el = scrollRef.current;
    if (el) {
      const next = scrollToRow(i, el.scrollTop, el.clientHeight || viewportH, rowHeight, headerH);
      if (next !== el.scrollTop) {
        el.scrollTop = next;
        setScrollTop(next);
      }
    }
    return key;
  };

  const toggle = (key: string) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
    setAnchor(key);
  };
  const selectRange = (target: string, base: ReadonlySet<string> = selected) => {
    const next = new Set(base);
    for (const k of rangeKeys(keys, anchor ?? activeKey, target)) next.add(k);
    setSelected(next);
  };
  const visibleSelected = keys.reduce((n, k) => n + (selected.has(k) ? 1 : 0), 0);
  const allVisible = keys.length > 0 && visibleSelected === keys.length;
  const toggleAllVisible = () => {
    const next = new Set(selected);
    if (allVisible) for (const k of keys) next.delete(k);
    else for (const k of keys) next.add(k);
    setSelected(next);
  };

  const headCheck = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (headCheck.current) headCheck.current.indeterminate = visibleSelected > 0 && !allVisible;
  }, [visibleSelected, allVisible]);

  const onRowClick = (e: ReactMouseEvent, key: string, index: number) => {
    const target = e.target as HTMLElement;
    if (target.closest(INTERACTIVE)) return;
    setActiveKey(key);
    onActiveChange?.(view[index] ?? null);
    if (!selectable) return;
    if (e.shiftKey) selectRange(key);
    else if (e.ctrlKey || e.metaKey) toggle(key);
    else {
      setSelected(new Set([key]));
      setAnchor(key);
    }
  };

  // Row handlers read the latest closures through a ref so the memoized rows never see a new function.
  const live = useRef({ onRowClick, onRowActivate, selectRange, toggle });
  useLayoutEffect(() => {
    live.current = { onRowClick, onRowActivate, selectRange, toggle };
  });
  const onRowClickStable = useCallback((e: ReactMouseEvent, key: string, index: number) => live.current.onRowClick(e, key, index), []);
  const onRowDoubleStable = useCallback((e: ReactMouseEvent, row: T) => {
    if (!(e.target as HTMLElement).closest(INTERACTIVE)) live.current.onRowActivate?.(row);
  }, []);
  const onCheckStable = useCallback((key: string, shift: boolean) => {
    setActiveKey(key);
    if (shift) {
      live.current.selectRange(key);
      setAnchor(key);
    } else live.current.toggle(key);
  }, []);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const page = Math.max(1, Math.floor((viewportH - headerH) / rowHeight) - 1);
    const from = activeIndex < 0 ? -1 : activeIndex;
    let to: number;
    switch (e.key) {
      case 'ArrowDown': to = from + 1; break;
      case 'ArrowUp': to = from < 0 ? 0 : from - 1; break;
      case 'PageDown': to = from + page; break;
      case 'PageUp': to = from - page; break;
      case 'Home': to = 0; break;
      case 'End': to = view.length - 1; break;
      case ' ':
        if (selectable && activeKey !== null && activeIndex >= 0) toggle(activeKey);
        e.preventDefault();
        e.stopPropagation();
        return;
      case 'Enter': {
        const row = activeIndex >= 0 ? view[activeIndex] : undefined;
        if (row !== undefined && onRowActivate) {
          e.preventDefault();
          onRowActivate(row);
        }
        return;
      }
      case 'a':
      case 'A':
        if (selectable && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          setSelected(new Set([...selected, ...keys]));
        }
        return;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (view.length === 0) return;
    const key = moveTo(to);
    if (key === undefined) return;
    if (selectable && e.shiftKey) selectRange(key);
    else setAnchor(key);
  };

  const onHeaderClick = (e: ReactMouseEvent, id: string) => setSort(nextSort(sort, id, e.shiftKey));

  const template = `${selectable ? '34px ' : ''}${columns.map((c) => c.width ?? 'minmax(0, 1fr)').join(' ')}`;
  const toggleChip = (id: string) => setActive(active.includes(id) ? active.filter((x) => x !== id) : [...active, id]);
  const rowId = (i: number) => `${uid}-r${String(i)}`;

  return (
    <div className={`dt ${props.className ?? ''}`} style={props.style} data-tour={props.tour}>
      {(filters.length > 0 || selectable || props.toolbar) && (
        <div className="dt-toolbar">
          {filters.length > 0 && (
            <div className="dt-chips" role="group" aria-label={`${label} filters`} data-tour={props.tourFilters}>
              {filters.map((f, i) => (
                <Fragment key={f.id}>
                  {f.groupLabel !== undefined && filters[i - 1]?.group !== f.group && <span className="dt-chip-group muted">{f.groupLabel}</span>}
                  <button type="button" className="chip" aria-pressed={active.includes(f.id)} onClick={() => toggleChip(f.id)}>
                    {f.label}
                  </button>
                </Fragment>
              ))}
              {active.length > 0 && (
                <button type="button" className="link dt-clear" onClick={() => setActive([])}>
                  Clear filters
                </button>
              )}
            </div>
          )}
          {filters.length > 0 && (
            <span className="sr-only" role="status" aria-live="polite" data-testid="dt-shown">
              {`${String(view.length)} of ${String(rows.length)} shown`}
            </span>
          )}
          <span className="dt-count muted" aria-live={filters.length > 0 ? undefined : 'polite'}>
            {view.length === rows.length ? `${String(rows.length)} rows` : `${String(view.length)} of ${String(rows.length)} rows`}
            {selectable && selected.size > 0 ? ` · ${String(selected.size)} selected` : ''}
          </span>
          {props.toolbar}
        </div>
      )}
      <div
        ref={scrollRef}
        className="dt-scroll"
        role="grid"
        aria-label={label}
        aria-rowcount={view.length + 1}
        aria-colcount={columns.length + (selectable ? 1 : 0)}
        aria-multiselectable={selectable || undefined}
        aria-activedescendant={activeIndex >= start && activeIndex < end ? rowId(activeIndex) : undefined}
        tabIndex={0}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          if (e.target === e.currentTarget && activeIndex < 0 && view.length > 0) moveTo(Math.floor(e.currentTarget.scrollTop / rowHeight));
        }}
      >
        <div ref={headRef} className="dt-head" role="row" aria-rowindex={1} style={{ gridTemplateColumns: template }} data-tour={props.tourHead}>
          {selectable && (
            <span className="dt-cell dt-check" role="columnheader">
              <input
                ref={headCheck}
                type="checkbox"
                aria-label="Select all visible rows"
                checked={allVisible}
                disabled={keys.length === 0}
                onChange={toggleAllVisible}
              />
            </span>
          )}
          {columns.map((c) => {
            const at = sort.findIndex((k) => k.id === c.id);
            const key = at >= 0 ? sort[at] : undefined;
            const ariaSort = at === 0 && key ? (key.dir === 'asc' ? 'ascending' : 'descending') : undefined;
            const name = c.label ?? (typeof c.header === 'string' ? c.header : c.id);
            const head = c.sortValue ? (
              <button
                type="button"
                className="dt-sort"
                aria-label={`Sort by ${name}${key ? (key.dir === 'asc' ? ', ascending' : ', descending') : ''}`}
                onClick={(e) => onHeaderClick(e, c.id)}
              >
                <span className="dt-head-label">{c.header}</span>
                {key && (
                  <span className="dt-sort-mark" aria-hidden="true">
                    {key.dir === 'asc' ? '▲' : '▼'}
                    {sort.length > 1 ? <sub>{at + 1}</sub> : null}
                  </span>
                )}
              </button>
            ) : (
              <span className="dt-head-label">{c.header}</span>
            );
            return (
              <span key={c.id} className={`dt-cell dt-th align-${c.align ?? 'left'}`} role="columnheader" aria-sort={ariaSort}>
                {c.headerTip ? (
                  <Tooltip content={c.headerTip} variant="control">
                    {head}
                  </Tooltip>
                ) : (
                  head
                )}
              </span>
            );
          })}
        </div>
        {view.length === 0 ? (
          <div className="dt-empty muted" role="row">
            <span role="gridcell">{props.empty ?? 'No rows match.'}</span>
          </div>
        ) : (
          <div className="dt-body" role="rowgroup" style={{ height: view.length * rowHeight }}>
            <div style={{ transform: `translateY(${String(start * rowHeight)}px)` }}>
              {view.slice(start, end).map((row, j) => {
                const i = start + j;
                const key = keys[i]!;
                return (
                  <Row<T>
                    key={key}
                    row={row}
                    rowKey={key}
                    index={i}
                    id={rowId(i)}
                    columns={columns}
                    template={template}
                    rowHeight={rowHeight}
                    selectable={selectable}
                    isSel={selected.has(key)}
                    isActive={i === activeIndex}
                    extraClass={rowClassName?.(row) ?? ''}
                    onRowClick={onRowClickStable}
                    onRowDouble={onRowDoubleStable}
                    onCheck={onCheckStable}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
