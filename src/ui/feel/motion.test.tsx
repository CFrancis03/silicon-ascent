import { act, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { categories } from '../../data/categories';
import { createGame } from '../../sim';
import type { ProductState } from '../../sim';
import { useGameStore } from '../store';
import { CategoryIcon } from './categoryIcons';
import { CountUp } from './CountUp';
import { shouldAnimate } from './countUpLogic';
import { ICON_KINDS, iconKind } from './iconKinds';
import { LaunchCard } from './LaunchCard';
import { useFeelUi } from './feelStore';
import { launchCardText } from './useFeelCues';

const money = (n: number): string => `$${Math.round(n)}`;

describe('count-up rule', () => {
  it('animates big changes and paused changes, snaps small, fast and reduced ones', () => {
    expect(shouldAnimate(100, 110, 1, false)).toBe(true);
    expect(shouldAnimate(100, 101, 1, false)).toBe(false);
    expect(shouldAnimate(100, 101, 0, false)).toBe(true);
    expect(shouldAnimate(100, 200, 4, false)).toBe(false);
    expect(shouldAnimate(100, 200, 1, true)).toBe(false);
  });
});

describe('CountUp', () => {
  let cb: FrameRequestCallback | null = null;
  beforeEach(() => {
    cb = null;
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
      cb = f;
      return 1;
    });
    act(() => useGameStore.getState().loadGame(createGame({ seed: 3, difficulty: 'normal' })));
    act(() => useGameStore.getState().setSpeed(1));
  });
  afterEach(() => vi.unstubAllGlobals());
  it('counts on a 10% jump and snaps on a 1% change', () => {
    const { rerender, container } = render(<CountUp value={1000} format={money} />);
    expect(container.textContent).toBe('$1000');
    rerender(<CountUp value={1010} format={money} />);
    expect(container.textContent).toBe('$1010');
    rerender(<CountUp value={1200} format={money} />);
    expect(container.textContent).toBe('$1010');
    act(() => cb?.(performance.now() + 10_000));
    expect(container.textContent).toBe('$1200');
  });
  it('snaps under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const { rerender, container } = render(<CountUp value={1000} format={money} />);
    rerender(<CountUp value={2000} format={money} />);
    expect(container.textContent).toBe('$2000');
  });
});

describe('launch moment', () => {
  it('maps every category to one of 12 icons', () => {
    expect(ICON_KINDS).toHaveLength(12);
    for (const c of categories) expect(ICON_KINDS).toContain(iconKind(c.id));
    const { container } = render(<CategoryIcon categoryId="pc" />);
    expect(container.querySelector('svg')).toBeTruthy();
  });
  it('words one launch, a version and several launches', () => {
    const p = { id: 'p1', name: 'Zed', categoryId: 'pc', version: { major: 1, minor: 0 } } as ProductState;
    expect(launchCardText([{ ...p, version: { major: 1, minor: 0 } }])?.sub).toBe('Launched');
    expect(launchCardText([{ ...p, version: { major: 3, minor: 0 } }])?.sub).toBe('v3 launched');
    expect(launchCardText([p, p])?.title).toBe('2 products launched');
    expect(launchCardText([])).toBeNull();
  });
  it('shows then hides the card', () => {
    vi.useFakeTimers();
    render(<LaunchCard />);
    act(() => useFeelUi.getState().showLaunch({ categoryId: 'pc', title: 'Zed 1', sub: 'Launched' }));
    expect(screen.getByTestId('launch-card').textContent).toContain('Zed 1');
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(screen.queryByTestId('launch-card')).toBeNull();
    vi.useRealTimers();
  });
});

describe('motion.css', () => {
  it('keeps every animation inside a no-preference block', () => {
    const css = readFileSync('src/ui/feel/motion.css', 'utf8');
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*\n\}\n?/, '');
    expect(outside).not.toMatch(/animation|@keyframes|transition/);
  });
});
