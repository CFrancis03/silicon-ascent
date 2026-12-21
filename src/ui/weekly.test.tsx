import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { createGame, newProfile, weekStartMs, weeklyChallenge } from '../sim';
import type { GameState, WeeklyRecord } from '../sim';
import { useMenuStore } from './menuStore';
import { useProfileStore } from './profile/profileStore';
import { WeeklyCard, WeeklyCardView } from './screens/newGame/WeeklyCard';
import { useGameStore } from './store';
import { bestText, formatCountdown, pastWeekRows, sprintOfChallenge, sprintStartChanges, startEffectTitle, twistsOf, weekClock, weeklyBanReason, weeklyEffectTitle, weeklyVerdict } from './weekly';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function weekWith(pred: (ids: string[]) => boolean): number {
  for (let w = 0; w < 400; w += 1) if (pred(weeklyChallenge(w).mutatorIds)) return w;
  throw new Error('no week found');
}

function rec(over: Partial<WeeklyRecord> = {}): WeeklyRecord {
  return { scenarioId: 'garage-1978', mutatorIds: [], difficulty: 'normal', attempts: 2, finished: 1, best: { score: 18234, outcome: { kind: 'victory', path: 'marketCap', tick: 900 }, runId: 7 }, bonusPaid: false, sprint: null, ...over };
}

describe('countdown', () => {
  it('formats days, hours and minutes', () => {
    expect(formatCountdown(3 * DAY + 4 * HOUR + 12 * MIN + 5000)).toBe('3d 4h 12m');
    expect(formatCountdown(4 * HOUR + 12 * MIN)).toBe('4h 12m');
    expect(formatCountdown(30_000)).toBe('1m');
    expect(formatCountdown(0)).toBe('now');
    expect(formatCountdown(-5)).toBe('now');
  });
  it('counts to the next Monday 00:00 UTC', () => {
    const e = BALANCE.weekly.epochMs;
    const c = weekClock(e + 3 * DAY + 20 * HOUR);
    expect(c.w).toBe(0);
    expect(c.nextMs).toBe(weekStartMs(1));
    expect(formatCountdown(c.untilMs)).toBe('3d 4h 0m');
  });
});

describe('twists', () => {
  it('lists the name and one line for each id', () => {
    const t = twistsOf(['bootstrapped', 'cash-only']);
    expect(t.map((x) => x.name)).toEqual(['Bootstrapped', 'Cash only']);
    expect(t[0]?.text).toMatch(/venture rounds/);
    expect(twistsOf(['gone'])[0]?.name).toBe('gone');
  });
  it('titles a weekly effect and ignores other events', () => {
    expect(weeklyEffectTitle('weekly:stagflation')).toBe('Weekly twist: Stagflation');
    expect(weeklyEffectTitle('some-event')).toBeNull();
  });
});

describe('the card', () => {
  const w = weekWith((ids) => ids.length === 2);
  const c = weeklyChallenge(w);
  const base = { w, challenge: c, record: undefined, untilMs: 2 * DAY + 3 * HOUR + 9 * MIN, readOnly: false, error: null, onPlay: () => undefined };
  it('shows scenario, twists, difficulty, Ironman, countdown and a Play button', () => {
    const onPlay = vi.fn();
    render(<WeeklyCardView {...base} onPlay={onPlay} />);
    const card = screen.getByRole('region', { name: 'This week' });
    for (const t of twistsOf(c.mutatorIds)) {
      expect(within(card).getByText(t.name)).toBeInTheDocument();
      expect(within(card).getByText(t.text, { exact: false })).toBeInTheDocument();
    }
    expect(within(card).getByText(new RegExp(`^${c.difficulty}$`, "i"))).toBeInTheDocument();
    expect(within(card).getByText('Ironman')).toBeInTheDocument();
    expect(within(card).getByText('Standard loadout')).toBeInTheDocument();
    expect(screen.getByTestId('weekly-countdown')).toHaveTextContent('2d 3h 9m');
    expect(screen.getByTestId('weekly-best')).toHaveTextContent('Not played');
    expect(card).toHaveTextContent(`+${String(BALANCE.weekly.bonusLp)} LP on first finish`);
    fireEvent.click(screen.getByRole('button', { name: 'Play this week' }));
    expect(onPlay).toHaveBeenCalledOnce();
  });
  it('shows the personal best and a claimed bonus', () => {
    render(<WeeklyCardView {...base} record={rec({ bonusPaid: true })} />);
    expect(screen.getByTestId('weekly-best')).toHaveTextContent('18,234');
    expect(screen.getByRole('region', { name: 'This week' })).toHaveTextContent('Legacy bonus claimed');
  });
  it('before the epoch shows the start date and no button', () => {
    render(<WeeklyCardView {...base} w={-1} challenge={null} untilMs={DAY} />);
    expect(screen.getByRole('region', { name: 'This week' })).toHaveTextContent(/Weekly challenges start .*2026/);
    expect(screen.queryByRole('button', { name: 'Play this week' })).toBeNull();
  });
});

describe('sprint start changes', () => {
  const sprintFor = (scenarioId: string): number => {
    for (let w = 0; w < 400; w += 1) if (weeklyChallenge(w).scenarioId === scenarioId) return w;
    throw new Error('no week found');
  };
  const lines = (id: string): string[] => sprintStartChanges(id, sprintOfChallenge(weeklyChallenge(sprintFor(id)))).map((c) => c.text);
  it('says what the data changes, in plain words', () => {
    expect(lines('pocket-2007')).toEqual(['Ad revenue halved for the whole sprint.']);
    expect(lines('crash-2001')).toEqual(['Starts with 8 extra technologies already researched.', 'Ops capacity doubled for the whole sprint.']);
    for (const t of lines('crash-2001').concat(lines('pocket-2007'))) expect(t.split(/\s+/).length).toBeLessThanOrEqual(20);
  });
  it('names every granted technology in the breakdown', () => {
    const scn = gameData.scenarios.find((s) => s.id === 'crash-2001');
    const techs = sprintStartChanges('crash-2001', sprintOfChallenge(weeklyChallenge(sprintFor('crash-2001'))))[0];
    expect(techs?.rows).toHaveLength(scn?.sprintStart?.ownedTechs.length ?? -1);
    for (const [name] of techs?.rows ?? []) expect(name).not.toContain('_');
  });
  it('is empty without start changes or outside a sprint', () => {
    expect(sprintStartChanges('garage-1978', { endTick: 520 })).toEqual([]);
    expect(sprintStartChanges('crash-2001', null)).toEqual([]);
  });
  it('shows on the card only for scenarios that have them', () => {
    const view = (id: string) => {
      const w = sprintFor(id);
      return <WeeklyCardView w={w} challenge={weeklyChallenge(w)} record={undefined} untilMs={DAY} readOnly={false} error={null} onPlay={() => undefined} />;
    };
    const { rerender } = render(view('pocket-2007'));
    expect(screen.getByTestId('weekly-start')).toHaveTextContent('Ad revenue halved for the whole sprint.');
    const none = gameData.scenarios.find((s) => !s.sprintStart && BALANCE.weekly.scenarioPool.includes(s.id));
    rerender(view(none?.id ?? ''));
    expect(screen.queryByTestId('weekly-start')).toBeNull();
  });
  it('titles the start rules in Active effects instead of showing their id', () => {
    expect(startEffectTitle('scenario:pocket-2007', 'adRevenue', true)).toBe('Weekly sprint start');
    expect(startEffectTitle('scenario:web-1995', 'brandConsumer', true)).toMatch(/ start$/);
    expect(startEffectTitle('weekly:stagflation', 'adRevenue', true)).toBeNull();
  });
});

describe('Play starts the challenge', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(BALANCE.weekly.epochMs + 9 * DAY);
    localStorage.clear();
    act(() => {
      useGameStore.getState().quitToMenu();
      useMenuStore.setState({ tab: 'play' });
      useProfileStore.getState().reload();
    });
  });
  afterEach(() => vi.useRealTimers());
  it('uses the week index, seed and difficulty, counts the attempt and keeps the tag', () => {
    render(<WeeklyCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Play this week' }));
    const c = weeklyChallenge(1);
    const g = useGameStore.getState().game as GameState;
    expect(g.seed).toBe(c.seed);
    expect(g.difficulty).toBe(c.difficulty);
    expect(g.meta.scenarioId).toBe(c.scenarioId);
    expect(g.meta.weekly?.weekIndex).toBe(1);
    expect(g.meta.ironman).toBe(true);
    expect(useProfileStore.getState().profile.weekly['1']?.attempts).toBe(1);
  });
});

describe('banned action reasons', () => {
  const mk = (id: string): GameState => {
    const w = weekWith((ids) => ids.includes(id));
    const c = weeklyChallenge(w);
    return createGame({ seed: c.seed, difficulty: c.difficulty, scenarioId: c.scenarioId, weekly: w });
  };
  it('names the twist for rounds, loans and listing', () => {
    expect(weeklyBanReason(mk('bootstrapped'), 'rounds')).toBe('Bootstrapped: no venture rounds this week');
    expect(weeklyBanReason(mk('cash-only'), 'loans')).toBe('Cash only: no loans this week');
    const p = mk('patient-capital');
    expect(weeklyBanReason(p, 'ipo')).toMatch(/^Patient capital: no listing before era \d/);
  });
  it('is null for other kinds and for normal runs', () => {
    expect(weeklyBanReason(mk('bootstrapped'), 'loans')).toBeNull();
    expect(weeklyBanReason(createGame({ seed: 1, difficulty: 'normal' }), 'rounds')).toBeNull();
  });
});

describe('best score and new best', () => {
  it('says new best when the run holds the record, below when it does not', () => {
    expect(weeklyVerdict(rec(), 7, 18234)).toEqual({ kind: 'new-best', best: 18234 });
    expect(weeklyVerdict(rec(), 8, 9000)).toEqual({ kind: 'below', best: 18234, score: 9000 });
    expect(weeklyVerdict(rec({ best: null }), 8, 9000)).toEqual({ kind: 'none' });
    expect(weeklyVerdict(undefined, null, 1)).toEqual({ kind: 'none' });
  });
  it('writes the best line', () => {
    expect(bestText(undefined)).toBe('Not played');
    expect(bestText(rec({ best: null }))).toBe('Not finished');
    expect(bestText(rec())).toMatch(/^18,234 · Won/);
  });
});

describe('past weeks', () => {
  it('marks at most the last 8 unplayed weeks and shows stored records', () => {
    const p = newProfile('t');
    p.weekly = { '3': rec({ scenarioId: 'web-1995', mutatorIds: ['stagflation'] }), '40': rec() };
    const rows = pastWeekRows(p, 20);
    expect(rows.map((r) => r.w)).toEqual([19, 18, 17, 16, 15, 14, 13, 12, 3]);
    expect(rows[0]?.best).toBe('Not played');
    expect(rows.at(-1)?.best).toMatch(/^18,234/);
    expect(rows.at(-1)?.twists).toEqual(['Stagflation']);
    expect(pastWeekRows(p, 0)).toEqual([]);
  });
});
