import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BarChart, StackedBar } from './BarChart';
import { indexAt, linePath, pctText, seriesColor, valueAt, yDomain } from './chartLogic';
import { Collapsible } from './Collapsible';
import { Tabs } from './Tabs';
import { TrendChart } from './TrendChart';
import { TOOLTIP_OPEN_MS, useTooltipStore } from './tooltipLogic';

describe('Tabs', () => {
  const items = [
    { id: 'a', label: 'Alpha', content: <p>Panel A</p> },
    { id: 'b', label: 'Beta', badge: 3, content: <p>Panel B</p> },
    { id: 'c', label: 'Gamma', disabled: true, content: <p>Panel C</p> },
    { id: 'd', label: 'Delta', content: <p>Panel D</p> },
  ];

  it('shows the first tab, switches on click, and links tab and panel', () => {
    render(<Tabs items={items} label="Views" />);
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel A');
    fireEvent.click(screen.getByRole('tab', { name: /Beta/ }));
    const tab = screen.getByRole('tab', { name: /Beta/ });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', tab.id);
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel B');
    expect(screen.queryByText('Panel A')).toBeNull();
  });

  it('arrow keys skip disabled tabs and wrap; Home/End jump; one tab stop', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} label="Views" defaultValue="b" onChange={onChange} />);
    const list = screen.getByRole('tablist', { name: 'Views' });
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('d');
    expect(screen.getByRole('tab', { name: 'Delta' })).toHaveFocus();
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('a');
    fireEvent.keyDown(list, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith('d');
    fireEvent.keyDown(list, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith('a');
    expect(screen.getAllByRole('tab').filter((t) => t.tabIndex === 0)).toHaveLength(1);
  });

  it('is controlled when value is given', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} label="Views" value="d" onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Alpha' }));
    expect(onChange).toHaveBeenCalledWith('a');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel D');
  });
});

describe('Collapsible', () => {
  it('toggles its body, keeps the summary visible, and reports aria-expanded', () => {
    render(
      <Collapsible title="Segments" summary="9 segments">
        <p>Body</p>
      </Collapsible>,
    );
    const btn = screen.getByRole('button', { name: /Segments/ });
    expect(btn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Body')).toBeInTheDocument();
    fireEvent.click(btn);
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Body')).toBeNull();
    expect(screen.getByText('9 segments')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3 })).toContainElement(btn);
  });

  it('can start closed and be controlled', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Collapsible title="T" open={false} onOpenChange={onOpenChange}>
        <p>Body</p>
      </Collapsible>,
    );
    fireEvent.click(screen.getByRole('button', { name: /T/ }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByText('Body')).toBeNull();
    rerender(
      <Collapsible title="T" open onOpenChange={onOpenChange}>
        <p>Body</p>
      </Collapsible>,
    );
    expect(screen.getByText('Body')).toBeInTheDocument();
  });
});

describe('chartLogic', () => {
  it('seriesColor cycles a fixed order of 8 slots', () => {
    expect(seriesColor(0)).toBe('var(--series-1)');
    expect(seriesColor(7)).toBe('var(--series-8)');
    expect(seriesColor(8)).toBe('var(--series-1)');
  });
  it('pctText', () => {
    expect(pctText(0.5)).toBe('50%');
    expect(pctText(0.025)).toBe('2.5%');
    expect(pctText(0)).toBe('0%');
  });
  it('valueAt right-aligns shorter series', () => {
    expect(valueAt([1, 2], 0, 4)).toBeUndefined();
    expect(valueAt([1, 2], 2, 4)).toBe(1);
    expect(valueAt([1, 2], 3, 4)).toBe(2);
    expect(valueAt([Number.NaN], 0, 1)).toBeUndefined();
  });
  it('yDomain spans all series, optionally includes zero, widens flat data', () => {
    expect(yDomain([[2, 5], [3, 9]])).toEqual({ min: 2, max: 9 });
    expect(yDomain([[2, 5]], true)).toEqual({ min: 0, max: 5 });
    const flat = yDomain([[4, 4]]);
    expect(flat.min).toBeLessThan(4);
    expect(flat.max).toBeGreaterThan(4);
    expect(yDomain([])).toEqual({ min: 0, max: 1 });
  });
  it('linePath maps the extremes to the box edges and breaks at gaps', () => {
    const d = linePath([0, 10], 2, { min: 0, max: 10 }, 100, 50, 0);
    expect(d).toBe('M0.0,50.0L100.0,0.0');
    const gap = linePath([1, Number.NaN, 3], 3, { min: 0, max: 4 }, 100, 40, 0);
    expect(gap.match(/M/g)).toHaveLength(2);
  });
  it('indexAt rounds to the nearest point and clamps', () => {
    expect(indexAt(0, 5)).toBe(0);
    expect(indexAt(0.49, 5)).toBe(2);
    expect(indexAt(1.5, 5)).toBe(4);
    expect(indexAt(-1, 5)).toBe(0);
    expect(indexAt(0.7, 1)).toBe(0);
  });
});

describe('BarChart / StackedBar', () => {
  beforeEach(() => useTooltipStore.setState({ openId: null, pinned: false }));

  it('scales bars to the largest value and formats values', () => {
    const { container } = render(
      <BarChart
        label="Revenue"
        format={(v) => `$${String(v)}`}
        data={[
          { id: 'a', label: 'A', value: 50 },
          { id: 'b', label: 'B', value: 100, tip: 'B breakdown' },
          { id: 'c', label: 'C', value: -5 },
        ]}
      />,
    );
    expect(screen.getByRole('list', { name: 'Revenue' })).toBeInTheDocument();
    const widths = [...container.querySelectorAll<HTMLElement>('.bar-fill')].map((el) => el.style.width);
    expect(widths).toEqual(['50%', '100%', '0%']);
    expect(screen.getByText('$100').closest('.tooltip-host')).not.toBeNull();
    expect(screen.getByText('$50').closest('.tooltip-host')).toBeNull();
  });

  it('stacked bar: shares of the total, empty remainder, legend lists every value', () => {
    vi.useFakeTimers();
    const { container } = render(
      <StackedBar
        label="Share"
        format={(v) => `${String(v)}u`}
        total={200}
        segments={[
          { id: 'me', label: 'You', value: 50 },
          { id: 'r', label: 'Rival', value: 100 },
          { id: 'z', label: 'Zero', value: 0 },
        ]}
      />,
    );
    const segs = [...container.querySelectorAll<HTMLElement>('.stack-seg')];
    expect(segs.map((s) => s.style.width)).toEqual(['25%', '50%']);
    expect(segs[0]!.style.background).toBe('var(--series-1)');
    expect(screen.getByRole('img', { name: /You 50u \(25%\), Rival 100u \(50%\)/ })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    fireEvent.mouseEnter(segs[1]!);
    act(() => {
      vi.advanceTimersByTime(TOOLTIP_OPEN_MS + 10);
    });
    expect(screen.getByRole('tooltip')).toHaveTextContent('Rival 100u (50%)');
    vi.useRealTimers();
  });
});

describe('TrendChart', () => {
  const series = [
    { id: 'cash', label: 'Cash', values: [1, 2, 3, 4, 5] },
    { id: 'rev', label: 'Revenue', values: [10, 20] },
  ];

  it('draws one path per series, labels the latest values, and shows a legend for 2+ series', () => {
    const { container } = render(<TrendChart series={series} label="Money" format={(v) => `$${String(v)}`} />);
    expect(container.querySelectorAll('path')).toHaveLength(2);
    expect(screen.getByRole('img', { name: 'Money. Latest: Cash $5, Revenue $20' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Cash', 'Revenue']);
  });

  it('hover readout lists every series at the pointer, with gaps as a dash', () => {
    const { container } = render(<TrendChart series={series} label="Money" format={(v) => `$${String(v)}`} xLabel={(i) => `Week ${String(i)}`} />);
    const plot = container.querySelector<HTMLElement>('.trend-plot')!;
    plot.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 72, right: 400, bottom: 72, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerMove(plot, { clientX: 0 });
    const readout = screen.getByRole('status');
    expect(readout).toHaveTextContent('Week 0');
    expect(readout).toHaveTextContent('Cash$1');
    expect(readout).toHaveTextContent('Revenue—');
    fireEvent.pointerMove(plot, { clientX: 400 });
    expect(screen.getByRole('status')).toHaveTextContent('Revenue$20');
    expect(container.querySelectorAll('.trend-dot')).toHaveLength(2);
    fireEvent.pointerLeave(plot);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keyboard: focus shows the latest point, arrows move, Escape hides', () => {
    const { container } = render(<TrendChart series={series} label="Money" />);
    const plot = container.querySelector<HTMLElement>('.trend-plot')!;
    fireEvent.focus(plot);
    expect(screen.getByRole('status')).toHaveTextContent('Cash5');
    fireEvent.keyDown(plot, { key: 'ArrowLeft' });
    expect(screen.getByRole('status')).toHaveTextContent('Cash4');
    fireEvent.keyDown(plot, { key: 'Home' });
    expect(screen.getByRole('status')).toHaveTextContent('Cash1');
    fireEvent.keyDown(plot, { key: 'Escape' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('handles empty and single-point series', () => {
    render(<TrendChart series={[{ id: 'x', label: 'X', values: [] }]} label="Empty" />);
    expect(screen.getByRole('img', { name: 'Empty. Latest: X no data' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
