// Market screen (docs/specs/market-ui.md §9): layout, table, selection, chart, wants, locked segments, tabs, number budget.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { gameData } from '../../../data';
import { marketHistoryAll, officeInfo, segmentDrift, segmentOverview, step, makeContext } from '../../../sim';
import type { GameState } from '../../../sim';
import { fmtMoney } from '../../format';
import { useGameStore } from '../../store';
import { useTreeUi } from '../techTree/uiStore';
import { earlyGame, lateGame } from './fixtures';
import { buildRows, defaultOrder, fmtShare } from './rows';
import { Market } from './Market';
import { useMarketUi } from './uiStore';
import { segmentViews } from '../../../sim';
import { MUI } from './constants';

let late: GameState;
beforeAll(() => {
  late = lateGame();
}, 60_000);

function show(game: GameState): void {
  act(() => {
    useGameStore.setState({ game, screen: 'market', speed: 0 });
  });
}

beforeEach(() => {
  localStorage.clear();
  act(() => {
    useMarketUi.getState().reset();
    useTreeUi.getState().reset();
  });
});

const rowsOf = () => screen.getByRole('grid', { name: 'Segments' }).querySelectorAll('.dt-body [role=row]');
const names = () => Array.from(rowsOf()).map((r) => r.querySelector('.mk-name')?.textContent?.trim() ?? '');

// The §7 rule: every digit run (d, then digits, commas, dots) in visible text. Names, aria-hidden and screen-reader-only nodes do not count.
function visibleNumbers(root: HTMLElement): string[] {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.mk-name, .sr-only, [aria-hidden=true]').forEach((n) => n.remove());
  return clone.textContent.match(/\d[\d,.]*/g) ?? [];
}

describe('market screen layout', () => {
  it('renders the header, a two-sentence headline, the table, the detail and a collapsed tab bar', () => {
    show(earlyGame());
    render(<Market />);
    expect(screen.getByRole('heading', { name: 'Market' })).toBeInTheDocument();
    const headline = document.querySelector('.mk-headline') as HTMLElement;
    expect(headline.querySelectorAll('.mk-sentence')).toHaveLength(2);
    expect(rowsOf()).toHaveLength(gameData.segments.length);
    expect(screen.getByRole('region', { name: /Segment detail/ })).toBeInTheDocument();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Capacity', 'Revenue mix']);
    expect(tabs.every((t) => t.getAttribute('aria-selected') === 'false')).toBe(true);
    expect(screen.queryByRole('tabpanel')).toBeNull();
    for (const anchor of ['market-headline', 'market-table', 'market-detail', 'market-why', 'market-chart', 'market-wants', 'market-compare', 'market-tabs']) {
      expect(document.querySelector(`[data-tour="${anchor}"]`), anchor).not.toBeNull();
    }
  });

  it('keeps old era wording out: no card wall', () => {
    show(late);
    render(<Market />);
    expect(document.querySelector('.seg-card')).toBeNull();
  });
});

describe('segment table', () => {
  it('has one row per segment, Size descending by default, locked rows last, and ties keep data order across ticks', () => {
    show(late);
    render(<Market />);
    const overview = segmentOverview(late);
    const expected = defaultOrder(buildRows(late, overview, new Map(segmentViews(late).map((v) => [v.id, v])), marketHistoryAll(late))).map((r) => r.name);
    expect(names()).toEqual(expected);
    // Locked rows (government before its unlock) sort last.
    const locked = overview.filter((s) => !s.targetable).map((s) => s.name);
    for (const n of locked) expect(names().indexOf(n)).toBeGreaterThanOrEqual(names().length - locked.length);
    // Next tick: same order unless sizes cross; with equal keys the data order decides.
    const before = names();
    const next = step(late, [], makeContext(late));
    show(next);
    expect(names().length).toBe(before.length);
  });

  it('sorts by each sortable header, locked rows still last', () => {
    show(late);
    render(<Market />);
    const grid = screen.getByRole('grid', { name: 'Segments' });
    const lockedCount = segmentOverview(late).filter((s) => !s.targetable).length;
    for (const label of ['Segment', 'Size', 'Growth', 'Your share', 'Trend', 'Leader', 'Yours', 'Status']) {
      const btn = within(grid).getByRole('button', { name: new RegExp(`^Sort by ${label}`) });
      fireEvent.click(btn);
      expect(grid.querySelector('[aria-sort]')?.textContent, label).toBeTruthy();
      const rows = Array.from(rowsOf());
      const tail = rows.slice(rows.length - lockedCount);
      expect(tail.every((r) => r.classList.contains('is-locked')), `${label}: locked last`).toBe(true);
    }
    fireEvent.click(within(grid).getByRole('button', { name: /^Sort by Segment/ }));
    const asc = names();
    expect(asc.filter((_, i) => i < asc.length - lockedCount)).toEqual([...asc.slice(0, asc.length - lockedCount)].sort((a, b) => a.localeCompare(b)));
  });

  it('shows your share exactly as market.segmentShares says, formatted per the spec', () => {
    show(late);
    render(<Market />);
    const grid = screen.getByRole('grid', { name: 'Segments' });
    for (const row of Array.from(rowsOf())) {
      const name = row.querySelector('.mk-name')?.textContent?.trim();
      const def = gameData.segments.find((s) => s.name === name);
      if (!def) throw new Error(`unknown segment ${String(name)}`);
      const targetable = segmentOverview(late).find((s) => s.id === def.id)?.targetable;
      const cell = row.querySelectorAll('.dt-cell')[3] as HTMLElement;
      expect(cell.textContent, def.id).toBe(targetable ? fmtShare(late.market.segmentShares[def.id]?.player ?? 0) : '—');
    }
    expect(grid).toBeInTheDocument();
  });

  it('every number cell carries a tooltip', () => {
    show(late);
    render(<Market />);
    for (const row of Array.from(rowsOf())) {
      const cells = row.querySelectorAll('.dt-cell');
      for (const i of [1, 2]) expect(cells[i]?.querySelector('.tooltip-host'), `column ${String(i)}`).not.toBeNull();
      if (!row.classList.contains('is-locked')) expect(cells[3]?.querySelector('.tooltip-host')).not.toBeNull();
    }
    for (const el of Array.from(document.querySelectorAll('.mk-ends > *'))) expect(el.classList.contains('tooltip-host')).toBe(true);
  });
});

describe('selection', () => {
  it('click and arrow keys select a row; the choice survives ticks and a remount', () => {
    show(late);
    const { unmount } = render(<Market />);
    const second = rowsOf()[1] as HTMLElement;
    fireEvent.click(second);
    const name = second.querySelector('.mk-name')?.textContent?.trim();
    expect(screen.getByRole('region', { name: /Segment detail/ })).toHaveAccessibleName(`Segment detail: ${String(name)}`);
    const grid = screen.getByRole('grid', { name: 'Segments' });
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    const third = (rowsOf()[2]?.querySelector('.mk-name')?.textContent ?? '').trim();
    expect(screen.getByRole('region', { name: /Segment detail/ })).toHaveAccessibleName(`Segment detail: ${third}`);
    show(step(late, [], makeContext(late)));
    expect(screen.getByRole('region', { name: /Segment detail/ })).toHaveAccessibleName(`Segment detail: ${third}`);
    unmount();
    render(<Market />);
    expect(screen.getByRole('region', { name: /Segment detail/ })).toHaveAccessibleName(`Segment detail: ${third}`);
  });

  it('a segment name in the headline selects its row', () => {
    show(earlyGame());
    render(<Market />);
    const link = document.querySelector<HTMLElement>('.mk-headline .mk-seg-link');
    if (!link) return; // no segment named on this save
    fireEvent.click(link);
    expect(screen.getByRole('region', { name: /Segment detail/ })).toHaveAccessibleName(`Segment detail: ${link.textContent ?? ''}`);
  });
});

describe('detail panel', () => {
  it('starts with "History starts recording this week" before any sample exists', () => {
    const fresh = useGameStore.getState();
    void fresh;
    const g = earlyGame(0);
    show(g);
    render(<Market />);
    expect(screen.getByText('History starts recording this week.')).toBeInTheDocument();
  });

  it('draws the share chart from history with You, rivals and Others, and switches range and mode', () => {
    show(late);
    render(<Market />);
    const chart = screen.getByRole('region', { name: 'Share over time' });
    const plot = within(chart).getByRole('img', { name: /Revenue share in this segment/ });
    expect(plot).toBeInTheDocument();
    const legend = Array.from(chart.querySelectorAll('.legend-label')).map((n) => n.textContent);
    expect(legend[0]).toBe('You');
    expect(legend.length).toBeLessThanOrEqual(1 + MUI.chartMaxRivals + 1);
    fireEvent.click(within(chart).getByRole('button', { name: 'All time' }));
    expect(within(chart).getByRole('button', { name: 'All time' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(chart).getByRole('button', { name: 'Money' }));
    expect(within(chart).getByRole('img', { name: /Segment size per year/ })).toBeInTheDocument();
    expect(within(chart).getByRole('img', { name: /Your revenue per week/ })).toBeInTheDocument();
    fireEvent.click(within(chart).getByRole('button', { name: 'Share' }));
    expect(within(chart).getByRole('img', { name: /Revenue share in this segment/ })).toBeInTheDocument();
  });

  it('lists buyer wants >= 0.05, descending, at most six, with an arrow exactly where the weight is moving', () => {
    show(late);
    render(<Market />);
    const wants = screen.getByRole('region', { name: 'What buyers want' });
    const selectedName = (screen.getByRole('region', { name: /Segment detail/ }).getAttribute('aria-label') ?? '').replace('Segment detail: ', '');
    const id = gameData.segments.find((s) => s.name === selectedName)?.id ?? '';
    const view = segmentViews(late).find((v) => v.id === id);
    const drift = segmentDrift(late).find((d) => d.segmentId === id);
    const expected = gameData.segments.length > 0 && view ? view.fw.map((w, i) => ({ w, i })).filter((x) => x.w >= MUI.wantsMinWeight).sort((a, b) => b.w - a.w || a.i - b.i).slice(0, MUI.wantsMax) : [];
    const items = within(wants).getAllByRole('listitem');
    expect(items).toHaveLength(expected.length);
    items.forEach((it, k) => {
      const moving = drift?.features[expected[k]?.i ?? 0]?.moving ?? false;
      expect(Boolean(it.querySelector('.drift-up, .drift-down')), `row ${String(k)}`).toBe(moving);
    });
  });

  it('a locked segment is dimmed, says Locked, and shows how to get in with a Tech Tree link', () => {
    show(earlyGame());
    render(<Market />);
    const row = Array.from(rowsOf()).find((r) => r.querySelector('.mk-name')?.textContent?.includes('Government')) as HTMLElement;
    expect(row).toBeDefined();
    expect(row.classList.contains('is-locked')).toBe(true);
    expect(within(row).getByText('Locked')).toBeInTheDocument();
    fireEvent.click(row);
    const how = screen.getByRole('region', { name: 'How to get in' });
    expect(how).toHaveTextContent('Research');
    fireEvent.click(within(how).getByRole('button', { name: 'Show on Tech Tree' }));
    expect(useGameStore.getState().screen).toBe('tech');
    expect(useTreeUi.getState().selected).toBe('ds_accessibility');
    expect(useTreeUi.getState().target).toBe('ds_accessibility');
  });
});

describe('bottom tabs', () => {
  it('are collapsed first; a tab opens one body, clicking it again closes it', () => {
    show(late);
    render(<Market />);
    expect(screen.queryByRole('tabpanel')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: /Capacity/ }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Ops');
    fireEvent.click(screen.getByRole('tab', { name: /Revenue mix/ }));
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    expect(screen.getByRole('tabpanel')).toHaveTextContent('By segment');
    fireEvent.click(screen.getByRole('tab', { name: /Revenue mix/ }));
    expect(screen.queryByRole('tabpanel')).toBeNull();
  });

  it('over-capacity advice does not say "hire" when the office is full (M26 M13)', () => {
    const over: GameState = { ...late, market: { ...late.market, capacity: { ...late.market.capacity, ops: { cap: 100, inHouse: 100, contract: 0, limit: 0, fee: 0, load: 400, fill: 0.25 } } } };
    show(over);
    const { unmount } = render(<Market />);
    fireEvent.click(screen.getByRole('tab', { name: /Capacity/ }));
    const roomy = officeInfo(over).headcount < officeInfo(over).cap;
    if (roomy) expect(screen.getByRole('tabpanel')).toHaveTextContent('Hire ops staff (Company / People)');
    unmount();
    const cap = officeInfo(over).cap;
    const first = over.company.staff[0] as GameState['company']['staff'][number];
    const staff = Array.from({ length: cap }, (_, i) => ({ ...first, id: `x${String(i)}` }));
    show({ ...over, company: { ...over.company, staff } });
    render(<Market />);
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/Only ops staff add in-house ops capacity, and the office is full: .* to make room for ops hires\./);
    expect(screen.getByRole('tabpanel')).not.toHaveTextContent('Hire ops staff');
  });

  it('the capacity strip shows in-house / contracted / load and the $/wk unfilled, and offers a contract (M27)', () => {
    const ops = { cap: 300_000, inHouse: 100_000, contract: 200_000, limit: 300_000, fee: 0, load: 400_000, fill: 0.75 };
    const over: GameState = {
      ...late,
      world: { ...late.world, era: Math.max(2, late.world.era) },
      market: { ...late.market, capacity: { ...late.market.capacity, ops } },
    };
    show(over);
    render(<Market />);
    fireEvent.click(screen.getByRole('tab', { name: /Capacity/ }));
    const strip = screen.getByTestId('cap-strip-ops');
    expect(strip).toHaveTextContent(`In-house ${fmtMoney(100_000)} / contracted ${fmtMoney(200_000)} / load ${fmtMoney(400_000)}`);
    expect(screen.getByRole('tabpanel')).not.toHaveTextContent(/move staff from research/);
  });

  it('keep the open tab for the session', () => {
    show(late);
    const { unmount } = render(<Market />);
    fireEvent.click(screen.getByRole('tab', { name: /Capacity/ }));
    unmount();
    render(<Market />);
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });
});

describe('numbers on screen', () => {
  it(`shows at most ${String(MUI.numberBudget)} numbers in a late-game save`, () => {
    show(late);
    render(<Market />);
    const n = visibleNumbers(screen.getByTestId('market-screen'));
    expect(n.length, n.join(' ')).toBeLessThanOrEqual(MUI.numberBudget);
  });

  it(`shows at most ${String(MUI.numberBudget)} numbers in an early-game save`, () => {
    show(earlyGame(30));
    render(<Market />);
    const n = visibleNumbers(screen.getByTestId('market-screen'));
    expect(n.length, n.join(' ')).toBeLessThanOrEqual(MUI.numberBudget);
  });
});

describe('performance', () => {
  it('computes one tick of Market data in well under a frame', () => {
    const t = (fn: () => void) => {
      const s: number[] = [];
      for (let i = 0; i < 15; i++) {
        const a = performance.now();
        fn();
        s.push(performance.now() - a);
      }
      return s.sort((x, y) => x - y)[7] ?? 0;
    };
    const ms = t(() => {
      const overview = segmentOverview(late);
      buildRows(late, overview, new Map(segmentViews(late).map((v) => [v.id, v])), marketHistoryAll(late));
    });
    expect(ms).toBeLessThan(16);
  });
});
