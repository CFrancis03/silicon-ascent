import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Hint, Tooltip } from './Tooltip';
import { placeBubble, TOOLTIP_CLOSE_MS, TOOLTIP_OPEN_MS, useTooltipStore } from './tooltipLogic';

const view = { width: 1000, height: 600 };

describe('placeBubble', () => {
  it('sits below the host when it fits', () => {
    const p = placeBubble({ left: 100, top: 100, bottom: 120, width: 40 }, { width: 200, height: 100 }, view);
    expect(p.top).toBe(126);
    expect(p.left).toBe(100);
  });
  it('flips above when there is no room below', () => {
    const p = placeBubble({ left: 100, top: 500, bottom: 520, width: 40 }, { width: 200, height: 150 }, view);
    expect(p.top).toBe(500 - 6 - 150);
  });
  it('clamps horizontally to the right edge', () => {
    const p = placeBubble({ left: 950, top: 100, bottom: 120, width: 40 }, { width: 300, height: 50 }, view);
    expect(p.left).toBe(1000 - 8 - 300);
  });
  it('clamps to the left margin and caps height when too tall', () => {
    const p = placeBubble({ left: -50, top: 300, bottom: 320, width: 40 }, { width: 200, height: 900 }, view);
    expect(p.left).toBe(8);
    expect(p.top).toBeGreaterThanOrEqual(8);
    expect(p.maxHeight).toBeLessThanOrEqual(600);
  });
});

describe('placeBubble edge cases', () => {
  it('stays inside the bottom edge when a host sits at the very bottom with little room above', () => {
    const p = placeBubble({ left: 100, top: 40, bottom: 590, width: 40 }, { width: 200, height: 120 }, view);
    expect(p.top + Math.min(120, p.maxHeight)).toBeLessThanOrEqual(600 - 8);
    expect(p.top).toBeGreaterThanOrEqual(8);
  });
});

describe('Tooltip behaviour', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useTooltipStore.setState({ openId: null, pinned: false });
  });
  afterEach(() => vi.useRealTimers());

  it('opens after hover intent and closes after the grace period', () => {
    render(<Tooltip content="tip">value</Tooltip>);
    const host = screen.getByText('value');
    fireEvent.mouseEnter(host);
    act(() => { vi.advanceTimersByTime(TOOLTIP_OPEN_MS - 10); });
    expect(screen.queryByRole('tooltip')).toBeNull();
    act(() => { vi.advanceTimersByTime(20); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('tip');
    fireEvent.mouseLeave(host);
    act(() => { vi.advanceTimersByTime(TOOLTIP_CLOSE_MS - 10); });
    expect(screen.queryByRole('tooltip')).not.toBeNull();
    act(() => { vi.advanceTimersByTime(20); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('a keyboard-focused tooltip survives the scroll that brings its host into view; a hovered one closes', () => {
    render(<Tooltip content="tip" variant="value">value</Tooltip>);
    const host = screen.getByText('value').closest('.tooltip-host') as HTMLElement;
    act(() => { host.focus(); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('tip');
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(screen.queryByRole('tooltip')).not.toBeNull();
    act(() => { host.blur(); });
    fireEvent.mouseEnter(host);
    act(() => { vi.advanceTimersByTime(TOOLTIP_OPEN_MS + 10); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('tip');
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('stays open when the pointer moves onto the bubble', () => {
    render(<Tooltip content="tip">value</Tooltip>);
    const host = screen.getByText('value');
    fireEvent.mouseEnter(host);
    act(() => { vi.advanceTimersByTime(TOOLTIP_OPEN_MS + 1); });
    fireEvent.mouseLeave(host);
    fireEvent.mouseEnter(screen.getByRole('tooltip'));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.queryByRole('tooltip')).not.toBeNull();
  });

  it('pins on click, ignores mouseleave, closes on outside pointerdown', () => {
    render(<Tooltip content="tip">value</Tooltip>);
    const host = screen.getByText('value');
    fireEvent.click(host);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.mouseLeave(host);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.queryByRole('tooltip')).not.toBeNull();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('closes on Escape', () => {
    render(<Tooltip content="tip">value</Tooltip>);
    fireEvent.click(screen.getByText('value'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('only one tooltip is open at a time', () => {
    render(<><Tooltip content="one">a</Tooltip><Tooltip content="two">b</Tooltip></>);
    fireEvent.click(screen.getByText('a'));
    fireEvent.click(screen.getByText('b'));
    expect(screen.getAllByRole('tooltip')).toHaveLength(1);
    expect(screen.getByRole('tooltip')).toHaveTextContent('two');
  });

  it('clicking a wrapped button does not pin', () => {
    const onClick = vi.fn();
    render(<Hint reason="why"><button onClick={onClick}>go</button></Hint>);
    fireEvent.click(screen.getByText('go'));
    expect(onClick).toHaveBeenCalled();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('Hint with no reason renders the child alone', () => {
    const { container } = render(<Hint reason=""><button>go</button></Hint>);
    expect(container.querySelector('.tooltip-host')).toBeNull();
  });
});
