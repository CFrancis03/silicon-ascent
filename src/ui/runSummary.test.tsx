import { act, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, rulesHash } from '../sim';
import type { GameState } from '../sim';
import { GAME_VERSION } from '../sim/version';
import { Help } from './components/Help';
import { StartFooter } from './components/StartFooter';
import { ErrorBoundary } from './ErrorBoundary';
import { DEFAULT_FEEDBACK_URL, feedbackUrl, FEEDBACK_FIELD, RUN_SUMMARY_MAX_CHARS } from './config';
import { usePrefs } from './prefs';
import { buildRunSummary, SUMMARY_LABELS } from './runSummary';
import { ScoreScreen } from './screens/ScoreScreen';
import { useGameStore } from './store';

const SCORE = { outcome: 5000, wealth: 1, tech: 1, market: 1, speed: 1, subtotal: 5004, difficultyMult: 1, total: 12345, legacyPoints: 24, founderWealth: 1 };

function fixture(): GameState {
  const g = createGame({ seed: 123456, difficulty: 'hard', founderName: 'Xyzzy Founder' });
  return { ...g, tick: 990, company: { ...g.company, name: 'Zqx Unique Co', cash: 1_200_000 } };
}
function ended(kind: 'victory' | 'defeat'): GameState {
  const g = fixture();
  return {
    ...g,
    outcome: kind === 'victory' ? { kind: 'victory', path: 'marketCap', tick: 2893 } : { kind: 'defeat', reason: 'bankruptcy', tick: 475 },
    status: kind === 'victory' ? 'won' : 'lost',
    victory: { ...g.victory, score: SCORE, stats: { ...g.victory.stats, peakProgress: 0.5 } },
  };
}

beforeEach(() => {
  localStorage.clear();
  usePrefs.getState().reload();
  act(() => useGameStore.getState().quitToMenu());
});
afterEach(() => vi.unstubAllEnvs());

describe('buildRunSummary', () => {
  it('lists fixed labels for a running run', () => {
    const lines = buildRunSummary(fixture(), { names: false }).split('\n');
    expect(lines.map((l) => l.split(':')[0])).toEqual([
      'Silicon Ascent run summary', 'Version', 'Rules', 'Difficulty', 'Seed', 'Ranked', 'Start', 'Era', 'Date', 'Cash', 'Outcome', 'Path progress',
    ]);
    expect(lines).toContain(`Version: ${GAME_VERSION}`);
    expect(lines).toContain(`Rules: ${rulesHash()}`);
    expect(lines).toContain('Seed: 123456');
    expect(lines).toContain('Difficulty: hard');
    expect(lines).toContain('Outcome: running');
    expect(lines).toContain('Cash: $1.2M');
  });
  it('adds outcome, score and best progress on ended runs', () => {
    const v = buildRunSummary(ended('victory'), { names: false });
    expect(v).toContain('Outcome: Victory: Market cap (week 2893)');
    expect(v).toContain('Score: 12,345');
    expect(v).toContain('best 50%');
    expect(buildRunSummary(ended('defeat'), { names: false })).toContain('Outcome: Defeat: bankruptcy (week 475)');
  });
  it('leaves names out unless asked', () => {
    const g = ended('victory');
    const off = buildRunSummary(g, { names: false });
    expect(off).not.toContain('Zqx');
    expect(off).not.toContain('Xyzzy');
    const on = buildRunSummary(g, { names: true });
    expect(on).toContain('Company: Zqx Unique Co');
    expect(on).toContain('Founder: Xyzzy Founder');
  });
  it('only emits allowlisted labels and stays short', () => {
    for (const names of [false, true]) {
      const text = buildRunSummary(ended('defeat'), { names });
      expect(text.length).toBeLessThanOrEqual(RUN_SUMMARY_MAX_CHARS);
      for (const l of text.split('\n')) expect(SUMMARY_LABELS.some((x) => l.startsWith(x))).toBe(true);
    }
  });
});

describe('feedbackUrl', () => {
  it('builds a prefilled https link', () => {
    const u = new URL(feedbackUrl('Seed: 1', '[Feedback] v1, hard, era 2'));
    expect(u.origin + u.pathname).toBe(DEFAULT_FEEDBACK_URL);
    expect(u.searchParams.get('template')).toBe('feedback.yml');
    expect(u.searchParams.get('title')).toBe('[Feedback] v1, hard, era 2');
    expect(u.searchParams.get(FEEDBACK_FIELD.summary)).toBe('Seed: 1');
    expect(new URL(feedbackUrl()).searchParams.has(FEEDBACK_FIELD.summary)).toBe(false);
  });
  it('hides for unsafe or empty overrides', () => {
    vi.stubEnv('VITE_FEEDBACK_URL', 'javascript:alert(1)');
    expect(feedbackUrl()).toBe('');
    vi.stubEnv('VITE_FEEDBACK_URL', '');
    expect(feedbackUrl()).toBe('');
  });
  it('matches the issue template ids', () => {
    const yml = readFileSync('.github/ISSUE_TEMPLATE/feedback.yml', 'utf8');
    const ids = [...yml.matchAll(/^\s+id: (\S+)/gm)].map((m) => m[1]);
    expect(ids.sort()).toEqual(Object.values(FEEDBACK_FIELD).sort());
    expect(yml).toContain('labels: ["feedback"]');
  });
});

describe('controls', () => {
  it('copies the summary and toasts, or shows the textarea fallback', async () => {
    const g = ended('victory');
    act(() => useGameStore.getState().loadGame(g));
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ScoreScreen />);
    expect(screen.getByTestId('feedback-link').getAttribute('href')).toMatch(/^https:\/\/github\.com\/CFrancis03\/silicon-ascent\/issues\/new\?/);
    await act(() => Promise.resolve(fireEvent.click(screen.getByRole('button', { name: 'Copy run summary' }))));
    expect(writeText).toHaveBeenCalledWith(buildRunSummary(g, { names: false }));
    expect(useGameStore.getState().toasts.some((t) => t.text === 'Run summary copied')).toBe(true);
    writeText.mockRejectedValueOnce(new Error('no'));
    await act(() => Promise.resolve(fireEvent.click(screen.getByRole('button', { name: 'Copy run summary' }))));
    expect(screen.getByRole('textbox', { name: 'Run summary' })).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Include company and founder names' }));
    expect(usePrefs.getState().shareNames).toBe(true);
  });
  it('appears in Help (in game and on the menu), StartFooter and the error fallback', () => {
    const { unmount } = render(<StartFooter />);
    expect(screen.getByTestId('feedback-link').getAttribute('href')).not.toContain(FEEDBACK_FIELD.summary);
    unmount();
    act(() => useGameStore.getState().setHelp(true));
    const menu = render(<Help />);
    expect(screen.getByTestId('feedback-link')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Copy run summary' })).toBeNull();
    menu.unmount();
    act(() => useGameStore.getState().loadGame(fixture()));
    act(() => useGameStore.getState().setHelp(true));
    render(<Help />);
    expect(screen.getByRole('button', { name: 'Copy run summary' })).toBeTruthy();
    expect(screen.getByTestId('feedback-link').getAttribute('href')).toContain(FEEDBACK_FIELD.summary);
  });
  it('shows the link in the error fallback', () => {
    const Boom = (): never => {
      throw new Error('boom');
    };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByTestId('feedback-link')).toBeTruthy();
  });
});
