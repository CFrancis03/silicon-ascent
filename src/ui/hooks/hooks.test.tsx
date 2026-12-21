// M37 hooks UI (hooks-m37.md §9 cases 8 and 11): the year card flow, the goal bar, the samples, the bests lines.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../../data/balance';
import { createGame, newProfile } from '../../sim';
import type { GameState, GoalCandidate } from '../../sim';
import { App } from '../App';
import { useFeelUi } from '../feel/feelStore';
import { PREFS_KEY, usePrefs } from '../prefs';
import { useProfileStore } from '../profile/profileStore';
import { useGameStore } from '../store';
import { useTutorialStore } from '../tutorial/tutorialStore';
import { isPlayedWeek, pushSamples, useGoalPace } from './goalPace';
import { bestsText, bucketName, claimableGoal, etaText, gradeLegend, moneyChange, pctChange, pointsChange, rankChange, shareText, stallLever, yearSpan } from './hooksText';
import { EndBests } from './Bests';
import { yearCardDue } from './yearCardFlow';

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
  act(() => useFeelUi.setState({ eraCard: null, yearCard: null, launch: null }));
  act(() => usePrefs.setState({ yearCard: 'yearly', showGoalBar: true }));
});

const at = (g: GameState, tick: number, over: Partial<GameState> = {}): GameState => ({ ...g, tick, ...over });

describe('yearCardDue (§3.1, §9.8)', () => {
  const g = createGame({ seed: 1, difficulty: 'normal' });

  it('fires on the played step onto a year end', () => {
    expect(yearCardDue(at(g, 51), at(g, 52), 'yearly', false)).toBe(52);
    expect(yearCardDue(at(g, 519), at(g, 520), 'yearly', false)).toBe(520);
    expect(yearCardDue(at(g, 50), at(g, 51), 'yearly', false)).toBeNull();
  });

  it('not on a load or a jump, not for another seed, not when the run ended that tick', () => {
    expect(yearCardDue(at(g, 40), at(g, 52), 'yearly', false)).toBeNull();
    expect(yearCardDue(at(g, 52), at(g, 52), 'yearly', false)).toBeNull();
    expect(yearCardDue(at(g, 51), { ...at(g, 52), seed: g.seed + 1 }, 'yearly', false)).toBeNull();
    expect(yearCardDue(at(g, 51), at(g, 52, { status: 'lost' }), 'yearly', false)).toBeNull();
  });

  it('under minWeeks played: no card (a start off the grid)', () => {
    const late = { ...g, meta: { ...g.meta, startTick: 30 } };
    expect(yearCardDue(at(late, 51), at(late, 52), 'yearly', false)).toBeNull();
    expect(yearCardDue(at(late, 103), at(late, 104), 'yearly', false)).toBe(104);
  });

  it('setting off: never; every 5 years: years 5, 10, ...; an open tutorial step: never', () => {
    expect(yearCardDue(at(g, 51), at(g, 52), 'off', false)).toBeNull();
    expect(yearCardDue(at(g, 51), at(g, 52), 'every5', false)).toBeNull();
    expect(yearCardDue(at(g, 259), at(g, 260), 'every5', false)).toBe(260);
    expect(yearCardDue(at(g, 519), at(g, 520), 'every5', false)).toBe(520);
    expect(yearCardDue(at(g, 51), at(g, 52), 'yearly', true)).toBeNull();
  });
});

describe('year card flow (§3.1, §9.8)', () => {
  it('pauses on the step to week 52 and Continue restores the speed', () => {
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(at(g, 51)));
    act(() => useGameStore.getState().setSpeed(2));
    act(() => useGameStore.setState({ game: at(g, 52) }));
    const card = screen.getByTestId('year-card');
    expect(card).toHaveTextContent('Year 1');
    expect(card).toHaveTextContent('Graded from your second full year');
    expect(useGameStore.getState().speed).toBe(0);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.queryByTestId('year-card')).toBeNull();
    expect(useGameStore.getState().speed).toBe(2);
  });

  it('no card on a load at a year end', () => {
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(at(g, 104)));
    expect(screen.queryByTestId('year-card')).toBeNull();
  });

  it('with the era card on the same tick: the era card first, then the year card, then the speed back', () => {
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(at(g, 259)));
    act(() => useGameStore.getState().setSpeed(4));
    act(() => useGameStore.setState({ game: at(g, 260, { world: { ...g.world, era: 2 } }) }));
    expect(screen.getByTestId('era-card')).toBeTruthy();
    expect(screen.queryByTestId('year-card')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.queryByTestId('era-card')).toBeNull();
    expect(screen.getByTestId('year-card')).toHaveTextContent('Year 5');
    expect(useGameStore.getState().speed).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.queryByTestId('year-card')).toBeNull();
    expect(useGameStore.getState().speed).toBe(4);
  });

  it('setting off: no pause; the Finance link still opens it without pausing', () => {
    act(() => usePrefs.getState().setYearCard('off'));
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')).toMatchObject({ yearCard: 'off' });
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(at(g, 51)));
    act(() => useGameStore.getState().setSpeed(1));
    act(() => useGameStore.setState({ game: at(g, 52) }));
    expect(screen.queryByTestId('year-card')).toBeNull();
    expect(useGameStore.getState().speed).toBe(1);
    act(() => useGameStore.getState().setScreen('finance'));
    fireEvent.click(screen.getByTestId('finance-last-year'));
    expect(screen.getByTestId('year-card')).toBeTruthy();
    expect(useGameStore.getState().speed).toBe(1);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByTestId('year-card')).toBeNull();
    expect(useGameStore.getState().speed).toBe(1);
  });

  it('an open tutorial step suppresses the card', () => {
    render(<App />);
    const g = createGame({ seed: 1, difficulty: 'normal' });
    act(() => useGameStore.getState().loadGame(at(g, 51)));
    act(() => useTutorialStore.getState().begin(1));
    act(() => useGameStore.setState({ game: at(useGameStore.getState().game as GameState, 52) }));
    expect(screen.queryByTestId('year-card')).toBeNull();
    act(() => useTutorialStore.getState().detach());
  });

  it('prefs: an unknown value reads as every year; the goal bar defaults on', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ yearCard: 'monthly' }));
    act(() => usePrefs.getState().reload());
    expect(usePrefs.getState().yearCard).toBe('yearly');
    expect(usePrefs.getState().showGoalBar).toBe(true);
  });
});

describe('goal bar (§2, §9.11)', () => {
  it('shows one line with the garage goal and Go; hidden when switched off', () => {
    render(<App />);
    act(() => useGameStore.getState().loadGame(createGame({ seed: 1, difficulty: 'normal' })));
    const bar = screen.getByTestId('goal-bar');
    expect(bar).toHaveTextContent('Next');
    expect(screen.getByTestId('goal-bar-label').textContent?.split(/\s+/).length).toBeLessThanOrEqual(ALERTS.hooks.goal.maxLabelWords);
    expect(bar.getAttribute('data-goal')).toMatch(/^garage:/);
    expect(screen.getByTestId('goal-bar-eta')).toHaveTextContent('—');
    act(() => usePrefs.getState().setShowGoalBar(false));
    expect(screen.queryByTestId('goal-bar')).toBeNull();
  });

  it('samples: one per candidate per played week, newest samplesMax kept, old keys dropped; cleared on a load', () => {
    const c = (key: string, paced: number): GoalCandidate => ({ key, source: 'victory', label: key, meter: paced, paced, holdLeft: 0, exactEta: null, stalled: false, path: null, eraWindow: null, screen: 'dashboard', focus: null });
    let s = pushSamples({}, [c('a', 0.1), c('b', 0.2)], 1);
    for (let t = 2; t <= 40; t++) s = pushSamples(s, [c('a', t / 100)], t);
    expect(Object.keys(s)).toEqual(['a']);
    expect(s['a']).toHaveLength(ALERTS.hooks.goal.samplesMax);
    expect(s['a']?.at(-1)).toEqual({ tick: 40, v: 0.4 });
    const g = createGame({ seed: 1, difficulty: 'normal' });
    expect(isPlayedWeek(at(g, 5), at(g, 6))).toBe(true);
    expect(isPlayedWeek(at(g, 5), at(g, 8))).toBe(false);
    expect(isPlayedWeek(at(g, 5), { ...at(g, 6), seed: 9 })).toBe(false);
    render(<App />);
    act(() => useGameStore.getState().loadGame(at(g, 5)));
    act(() => useGameStore.setState({ game: at(g, 6) }));
    expect(Object.keys(useGoalPace.getState().samples).length).toBeGreaterThan(0);
    act(() => useGameStore.getState().loadGame(at(g, 30)));
    expect(useGoalPace.getState().samples).toEqual({});
  });
});

describe('text helpers', () => {
  it('etas, deltas and rank moves read with signs, never colour', () => {
    expect([etaText(null), etaText('stalled'), etaText('too-slow'), etaText(0), etaText(12), etaText(130)]).toEqual(['—', 'stalled', 'too slow', 'this week', '~12 wk', '~2.5 yr']);
    expect(pctChange(118, 100)).toBe('+18%');
    expect(pctChange(90, 100)).toBe('−10%');
    expect(pctChange(5, 0)).toBe('new');
    expect(pctChange(5, null)).toBe('');
    expect(moneyChange(-2000, 1000)).toBe('−$3k');
    expect(pointsChange(0.12, 0.1)).toBe('+2.00 pts (+20%)');
    expect(pointsChange(0.0014, 0.002)).toBe('−0.06 pts (−30%)');
    expect(pointsChange(0.1, 0.1)).toBe('same');
    expect(shareText(0.0014)).toBe('0.14%');
    expect(shareText(0.25)).toBe('25.0%');
    expect(rankChange({ now: 2, prev: 4, of: 6, ahead: 'Apex' })).toBe('▲2 (behind Apex)');
    expect(rankChange({ now: 3, prev: 2, of: 6, ahead: 'Apex' })).toBe('▼1 (behind Apex)');
    expect(rankChange({ now: 1, prev: 1, of: 6, ahead: null })).toBe('same');
    expect(rankChange({ now: 2, prev: null, of: 6, ahead: 'Apex' })).toBe('behind Apex');
  });

  it('bests lines', () => {
    expect(bucketName('hard', 'garage-1978')).toBe('Hard · Garage');
    expect(bestsText(null)).toBeNull();
    expect(bestsText({ score: { value: 18234, runId: 1 }, fastestWin: { weeks: 1622, runId: 1, path: 'legacy' }, peakValue: { value: 1.2e12, runId: 1 } })).toBe('Best 18,234 · Fastest win 31.2 yrs · Peak $1.2T');
  });
});

describe('bests on the start screen (§4.4)', () => {
  it('shows every difficulty of the scenario, marks the selected one, and the next perk', () => {
    const p = { ...newProfile('p'), lp: 10, bests: { 'normal:garage-1978': { score: { value: 4321, runId: 1 }, fastestWin: null, peakValue: null }, 'hard:garage-1978': { score: { value: 240, runId: 2 }, fastestWin: null, peakValue: null } } };
    localStorage.setItem('silicon-ascent:profile', JSON.stringify(p));
    act(() => useProfileStore.getState().reload());
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^New game$/ }));
    expect(screen.getByTestId('start-best-normal')).toHaveTextContent('Normal: Best 4,321');
    expect(screen.getByTestId('start-best-hard')).toHaveTextContent('Hard: Best 240');
    expect(screen.getByTestId('start-best-brutal')).toHaveTextContent('no finished run');
    expect(screen.getByTestId('start-best-normal')).toHaveAttribute('aria-current', 'true');
    expect(screen.getByTestId('next-perk')).toHaveTextContent('Next perk: 5 LP to Seed Money');
    fireEvent.click(screen.getByRole('radio', { name: /hard/i }));
    expect(screen.getByTestId('start-best-hard')).toHaveAttribute('aria-current', 'true');
  });
});

describe('playtest M39 display fixes', () => {
  it('#17 a run that ended in week 0 is not shown as a new best', () => {
    const g0 = createGame({ seed: 3, difficulty: 'normal' });
    const prof = { ...newProfile('p1'), history: [{ runId: 1, scenarioId: g0.meta.scenarioId, difficulty: 'normal' as const, traitId: 'x', outcome: { kind: 'defeat' as const, reason: 'sold' as const, tick: g0.meta.startTick }, score: 1035, lpFromScore: 2, lpFromAchievements: 0, newAchievements: [], weekIndex: null, lpFromWeekly: 0, bestBefore: { score: null, winWeeks: null, peakValue: null } }] };
    act(() => useProfileStore.setState({ profile: prof, readOnly: false }));
    const g = { ...g0, status: 'sold', meta: { ...g0.meta, profileId: prof.id, runId: 1 }, outcome: { kind: 'defeat', reason: 'sold', tick: g0.meta.startTick } } as unknown as GameState;
    render(<EndBests g={g} />);
    expect(screen.getByTestId('bests-too-short')).toHaveTextContent('Not counted for bests');
    expect(screen.queryByText(/new best/)).toBeNull();
  });

  it('#6 the goal bar shows a claimable milestone with a Claim button', () => {
    render(<App />);
    const g = createGame({ seed: 7, difficulty: 'normal' });
    const ms = g.victory.milestones;
    const M = BALANCE.victory.milestones;
    const status = { ...ms.status, marketCap: ms.status.marketCap.map((x, i) => (M.fromEra + i === 2 ? ('met' as const) : x)) };
    act(() => useGameStore.getState().loadGame({ ...g, world: { ...g.world, era: 2 }, victory: { ...g.victory, milestones: { ...ms, status, era: 2 } } }));
    expect(screen.getByTestId('goal-bar').getAttribute('data-goal')).toBe('claim:marketCap:2');
    expect(screen.getByTestId('goal-bar-label')).toHaveTextContent(/^Claim: Market Cap era 2 → bar −\d+%, \+8 weeks of research \(rivals angry\)$/);
    expect(within(screen.getByTestId('goal-bar')).getByRole('button', { name: /Claim era 2/ })).toBeTruthy();
  });

  it('#5 the grade legend is read from the knobs', () => {
    const b = ALERTS.hooks.year.bands;
    const t = gradeLegend(b);
    expect(t).toContain(`A from ${b.A.toFixed(2)}`);
    expect(t).toContain(`B ${b.B.toFixed(2)}`);
    expect(t).toContain(`C −${Math.abs(b.C).toFixed(2)}`);
    expect(t).toContain(`D −${Math.abs(b.D).toFixed(2)}`);
    expect(t).not.toContain('0.55, B 0.25');
  });

  it('#12 year labels are 52-week windows named as such', () => {
    expect(yearSpan(52, 'Oct 2023')).toBe('52 weeks ending Oct 2023');
    expect(yearSpan(30, 'Jun 1978')).toBe('30 weeks ending Jun 1978 (part year)');
  });

  it('#6 a claimable milestone beats a waiting goal, and a stalled goal names a lever', () => {
    const g = createGame({ seed: 1, difficulty: 'normal' });
    expect(claimableGoal(g)).toBeNull();
    expect(stallLever({ source: 'milestone', path: 'moonshot' })).toMatch(/raise research/);
    expect(stallLever({ source: 'era', path: null })).toMatch(/raise research/);
    expect(stallLever({ source: 'victory', path: 'dominance' })).toMatch(/ship a product/);
  });
});
