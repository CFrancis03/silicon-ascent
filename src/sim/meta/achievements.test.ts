// progression.md §10.7: achievement evaluation (one fixture per condition kind, tick timing, filters, budget).
import nodeProcess from 'node:process';
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { makeContext } from '../context';
import { createGame } from '../create';
import { achievementsSystem } from '../systems/achievements';
import { endRun } from '../systems/victory';
import { TEST_DATA, deepFreeze, makeEmployee, runTicks, withCompany } from '../test-utils';
import type { AchCondition, AchievementDef, GameData, GameState } from '../types';
import { achConditionHolds, achievementIndex, achievementTiming, makeEnv, runStat } from './achievements';
import { applyRunToProfile, beginRun, newProfile } from './profile';

const PERF_SLACK = nodeProcess.env.PERF_STRICT === '1' ? 1 : 3;

function ach(id: string, condition: AchCondition, over: Partial<AchievementDef> = {}): AchievementDef {
  return { id, name: id, description: '', hidden: false, storyOk: true, lpReward: 1, unlocksScenario: null, scenarios: null, condition, ...over };
}

const twoStaff: AchCondition = { kind: 'state', cond: { kind: 'stat', stat: 'staff', op: '>=', value: 2 } };
const won: AchCondition = { kind: 'outcome', victory: 'any', defeat: null };

function data(list: AchievementDef[]): GameData {
  return { ...TEST_DATA, achievements: list };
}

const ctxOf = (s: GameState, d: GameData) => ({ data: d, balance: BALANCE, diff: DIFFICULTY[s.difficulty] });

describe('condition kinds', () => {
  const d = data([]);
  const s0 = createGame({ seed: 1, difficulty: 'hard' }, d);
  const holds = (c: AchCondition, s: GameState = s0, profile: Parameters<typeof makeEnv>[2] = null): boolean =>
    achConditionHolds(c, makeEnv(s, ctxOf(s, d), profile));

  it('state (EventCondition via conditionHolds / statValue)', () => {
    expect(holds(twoStaff)).toBe(false);
    const hired = withCompany(s0, { staff: [...s0.company.staff, makeEmployee({ id: 'e2' })] });
    expect(holds(twoStaff, hired)).toBe(true);
    expect(holds({ kind: 'state', cond: { kind: 'era', min: 1, max: 1 } })).toBe(true);
  });

  it('runStat', () => {
    const s = { ...s0, victory: { ...s0.victory, stats: { ...s0.victory.stats, peakValuation: 2e9 } } };
    expect(holds({ kind: 'runStat', stat: 'peakValuation', op: '>=', value: 1e9 }, s)).toBe(true);
    expect(holds({ kind: 'runStat', stat: 'peakValuation', op: '>=', value: 1e9 })).toBe(false);
    expect(runStat(s0, 'startYear', ctxOf(s0, d))).toBe(1978);
    expect(runStat({ ...s0, tick: 60 }, 'weeksPlayed', ctxOf(s0, d))).toBe(60);
    expect(runStat(s0, 'minCashTracked', ctxOf(s0, d))).toBe(s0.company.cash);
  });

  it('outcome, endStat (end) and difficulty, scenario', () => {
    const ctx = ctxOf(s0, d);
    const victory = endRun(s0, { kind: 'victory', path: 'legacy', tick: 10 }, ctx);
    const bankrupt = endRun(s0, { kind: 'defeat', reason: 'bankruptcy', tick: 10 }, ctx);
    expect(holds(won)).toBe(false);
    expect(holds(won, victory)).toBe(true);
    expect(holds({ kind: 'outcome', victory: 'legacy', defeat: null }, victory)).toBe(true);
    expect(holds({ kind: 'outcome', victory: 'marketCap', defeat: null }, victory)).toBe(false);
    expect(holds({ kind: 'outcome', victory: null, defeat: 'bankruptcy' }, bankrupt)).toBe(true);
    expect(holds({ kind: 'outcome', victory: null, defeat: 'bankruptcy' }, victory)).toBe(false);
    expect(holds({ kind: 'endStat', stat: 'score', op: '>=', value: 1 }, victory)).toBe(true);
    expect(holds({ kind: 'endStat', stat: 'score', op: '>=', value: 1 })).toBe(false);
    expect(holds({ kind: 'endStat', stat: 'founderWealth', op: '<=', value: 0 }, bankrupt)).toBe(true);
    expect(holds({ kind: 'difficulty', min: 'hard' })).toBe(true);
    expect(holds({ kind: 'difficulty', min: 'brutal' })).toBe(false);
    expect(holds({ kind: 'scenario', id: BALANCE.meta.defaultScenarioId })).toBe(true);
    expect(holds({ kind: 'scenario', id: 'web-1995' })).toBe(false);
    // The run tick of an ended run is the outcome tick (step advances the clock after endRun).
    expect(runStat({ ...victory, tick: 11 }, 'tick', ctxOf(s0, d))).toBe(10);
  });

  it('profile, all, any', () => {
    const stats = { finished: 10, distinctPaths: 1, scenarioWins: 0, lifetimeLp: 5 };
    expect(holds({ kind: 'profile', stat: 'finished', value: 10 }, s0, stats)).toBe(true);
    expect(holds({ kind: 'profile', stat: 'distinctPaths', value: 4 }, s0, stats)).toBe(false);
    expect(holds({ kind: 'profile', stat: 'finished', value: 1 })).toBe(false); // no profile during a run
    expect(holds({ kind: 'all', of: [{ kind: 'difficulty', min: 'normal' }, twoStaff] })).toBe(false);
    expect(holds({ kind: 'any', of: [{ kind: 'difficulty', min: 'normal' }, twoStaff] })).toBe(true);
  });

  it('timing is derived from the condition tree', () => {
    expect(achievementTiming(twoStaff)).toBe('tick');
    expect(achievementTiming({ kind: 'all', of: [twoStaff, { kind: 'scenario', id: 'x' }, { kind: 'difficulty', min: 'hard' }] })).toBe('tick');
    expect(achievementTiming({ kind: 'all', of: [won, twoStaff] })).toBe('end');
    expect(achievementTiming({ kind: 'endStat', stat: 'score', op: '>=', value: 1 })).toBe('end');
    expect(achievementTiming({ kind: 'profile', stat: 'finished', value: 1 })).toBe('profile');
    const idx = achievementIndex(gameData);
    expect(idx.tick.length + idx.end.length + idx.profile.length).toBe(gameData.achievements.length);
    expect(idx.byId.get('smoking-crater')?.hidden).toBe(true);
  });
});

describe('per-tick step (pipeline step 11)', () => {
  const list = [
    ach('hire', twoStaff),
    ach('win', won),
    ach('pro', { kind: 'all', of: [{ kind: 'difficulty', min: 'normal' }, twoStaff] }, { storyOk: false }),
    // Holds from the start: pre-satisfied, never earned (§4.2).
    ach('normal-plus', { kind: 'difficulty', min: 'normal' }),
  ];
  const d = data(list);
  const N = BALANCE.meta.achievementCheckWeeks;
  const hire = (s: GameState, tick: number): GameState => withCompany({ ...s, tick }, { staff: [...s.company.staff, makeEmployee({ id: 'e2' })] });

  it('earns a tick achievement on the first check tick at or after the condition holds, once', () => {
    let s = createGame({ seed: 1, difficulty: 'normal' }, d);
    expect(s.meta.preSatisfied).toEqual(['normal-plus']);
    const ctx = makeContext(s, d);
    s = achievementsSystem(s, ctx);
    expect(s.meta.earned).toEqual([]);
    expect(s.meta.nextAchievementCheck).toBe(N);
    s = hire(s, 1);
    for (let t = 1; t < N; t++) s = achievementsSystem({ ...s, tick: t }, ctx);
    expect(s.meta.earned).toEqual([]);
    s = achievementsSystem({ ...s, tick: N }, ctx);
    expect(s.meta.earned).toEqual([
      { id: 'hire', tick: N },
      { id: 'pro', tick: N },
    ]);
    for (let t = N + 1; t <= 4 * N; t++) s = achievementsSystem({ ...s, tick: t }, ctx);
    expect(s.meta.earned.length).toBe(2);
    // End achievements never appear in meta.earned.
    expect(s.meta.earned.some((e) => e.id === 'win')).toBe(false);
  });

  it('tracks min cash, max tech debt and peak staff every tick, without mutating its input', () => {
    const s0 = createGame({ seed: 1, difficulty: 'normal' }, d);
    const ctx = makeContext(s0, d);
    const s1 = achievementsSystem(deepFreeze(withCompany({ ...s0, tick: 1 }, { cash: -5, techDebt: 30 })), ctx);
    expect(s1.meta.track).toEqual({ minCash: -5, maxTechDebt: 30, peakStaff: 1 });
    const s2 = achievementsSystem(withCompany({ ...s1, tick: 2 }, { cash: 100, techDebt: 10 }), ctx);
    expect(s2.meta.track).toEqual({ minCash: -5, maxTechDebt: 30, peakStaff: 1 });
  });

  it('Story skips achievements that are not storyOk', () => {
    const s0 = createGame({ seed: 1, difficulty: 'story' }, d);
    const s = achievementsSystem(hire(s0, 0), makeContext(s0, d));
    expect(s.meta.earned.map((e) => e.id)).toEqual(['hire']);
  });

  it('runs inside step and stays within its budget (≈45 conditions × 875 checks ≤ 5 ms)', () => {
    // 45 conditions shaped like the shipped list (stats, runStats, eras, all-combos).
    const many: AchievementDef[] = [];
    for (let i = 0; i < 45; i++) {
      const c: AchCondition =
        i % 3 === 0
          ? { kind: 'state', cond: { kind: 'stat', stat: 'staff', op: '>=', value: 1000 + i } }
          : i % 3 === 1
            ? { kind: 'runStat', stat: 'peakValuation', op: '>=', value: 1e15 + i }
            : { kind: 'all', of: [{ kind: 'state', cond: { kind: 'year', min: 2100, max: 2200 } }, { kind: 'runStat', stat: 'startYear', op: '<=', value: 1998 }] };
      many.push(ach(`a${i}`, c));
    }
    const big = { ...gameData, achievements: many };
    const start = createGame({ seed: 3, difficulty: 'hard' }, big);
    const mid = runTicks(start, 200, makeContext(start, big));
    const ctx = makeContext(mid, big);
    // Best of three passes: a full parallel test run can stall one pass (PERF_SLACK = 3× unless PERF_STRICT=1).
    let best = Infinity;
    let s = mid;
    for (let pass = 0; pass < 3; pass++) {
      const t0 = performance.now();
      s = mid;
      for (let i = 0; i < 875; i++) s = achievementsSystem({ ...s, meta: { ...s.meta, nextAchievementCheck: 0 } }, ctx);
      best = Math.min(best, performance.now() - t0);
    }
    expect(s.meta.earned).toEqual([]);
    expect(best).toBeLessThan(5 * PERF_SLACK);
  });
});

describe('§10.7: end achievements stay out of meta.earned; hidden flags are kept', () => {
  it('a real run (garage and scenarios) only ever records tick achievements, also after the run ends', () => {
    const idx = achievementIndex(gameData);
    const tickIds = new Set(idx.tick.map((a) => a.id));
    for (const scenarioId of ['garage-1978', 'beige-box-1986', 'cloud-2016']) {
      const s0 = createGame({ seed: 5, difficulty: 'normal', scenarioId });
      const ctx = makeContext(s0);
      // A hire so the garage earns something too.
      let s = runTicks(withCompany(s0, { staff: [...s0.company.staff, makeEmployee({ id: 'hire-1' })] }), 120, ctx);
      s = endRun(s, { kind: 'victory', path: 'legacy', tick: s.tick }, ctx);
      // The achievements step after the end adds nothing.
      const after = achievementsSystem({ ...s, meta: { ...s.meta, nextAchievementCheck: 0 } }, ctx);
      expect(after.meta.earned).toEqual(s.meta.earned);
      if (scenarioId === 'garage-1978') expect(s.meta.earned.map((e) => e.id)).toContain('first-hire');
      for (const e of after.meta.earned) expect(tickIds.has(e.id), `${scenarioId}: ${e.id}`).toBe(true);
      for (const a of idx.end) expect(after.meta.earned.some((e) => e.id === a.id), a.id).toBe(false);
    }
  });

  it('with synthetic content an end achievement that holds after the run is never pushed by the step', () => {
    const d = data([ach('hire', twoStaff), ach('win', won)]);
    const s0 = createGame({ seed: 2, difficulty: 'normal' }, d);
    const ctx = makeContext(s0, d);
    let s = withCompany(s0, { staff: [...s0.company.staff, makeEmployee({ id: 'e2' })] });
    s = runTicks(s, 10, ctx);
    s = endRun(s, { kind: 'victory', path: 'legacy', tick: s.tick }, ctx);
    expect(achConditionHolds(won, makeEnv(s, ctx))).toBe(true);
    s = achievementsSystem({ ...s, meta: { ...s.meta, nextAchievementCheck: 0 } }, ctx);
    expect(s.meta.earned.map((e) => e.id)).toEqual(['hire']);
  });

  it('the shipped hidden achievements keep their flag through the index and are all end achievements (no mid-run toast)', () => {
    const hidden = gameData.achievements.filter((a) => a.hidden).map((a) => a.id);
    expect(hidden.sort()).toEqual(['photo-finish', 'smoking-crater', 'you-are-fired']);
    const idx = achievementIndex(gameData);
    for (const id of hidden) {
      expect(idx.byId.get(id)?.hidden, id).toBe(true);
      expect(idx.end.some((a) => a.id === id), id).toBe(true);
    }
    for (const a of idx.tick) expect(a.hidden, a.id).toBe(false);
    // Credited like any other: a bankruptcy within a year records the hidden Smoking Crater.
    const { profile, runId } = beginRun(newProfile('me'), 'normal');
    const s0 = createGame({ seed: 8, difficulty: 'normal', runId, profileId: 'me' });
    const ctx = makeContext(s0);
    const end = endRun(runTicks(s0, 10, ctx), { kind: 'defeat', reason: 'bankruptcy', tick: s0.tick + 10 }, ctx);
    const after = applyRunToProfile(profile, end, gameData);
    expect(after.achievements['smoking-crater']).toEqual({ runId, tick: s0.tick + 10, difficulty: 'normal' });
    expect(after.history[0]?.newAchievements).toContain('smoking-crater');
    expect(idx.byId.get('smoking-crater')?.hidden).toBe(true);
  });
});
