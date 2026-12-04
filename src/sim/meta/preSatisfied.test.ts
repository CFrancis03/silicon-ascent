// progression.md §4.2 (pre-satisfied achievements) and §4.1 (`scenarios` restriction): an achievement has to be
// earned during the run, so a later start never pays out what its start state already satisfies.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { makeContext } from '../context';
import { createGame } from '../create';
import { endRun } from '../systems/victory';
import { runTicks } from '../test-utils';
import { DIFFICULTY_LEVELS } from '../types';
import type { GameState, Outcome } from '../types';
import { achievementEligible, achievementIndex } from './achievements';
import { applyRunToProfile, beginRun, newProfile } from './profile';

const N = BALANCE.meta.achievementCheckWeeks;
const GARAGE = BALANCE.meta.defaultScenarioId;
const byId = (id: string) => {
  const a = achievementIndex(gameData).byId.get(id);
  if (!a) throw new Error(`no achievement ${id}`);
  return a;
};

describe('pre-satisfied tick achievements (§4.2)', () => {
  it('the garage start satisfies nothing on any difficulty (harness neutrality)', () => {
    for (const difficulty of DIFFICULTY_LEVELS) {
      expect(createGame({ seed: 1, difficulty }).meta.preSatisfied).toEqual([]);
    }
  });

  it("later starts snapshot what their start already satisfies (the M7 review's list)", () => {
    const pre = (scenarioId: string): string[] => createGame({ seed: 1, difficulty: 'hard', scenarioId }).meta.preSatisfied;
    for (const sc of gameData.scenarios) {
      if (sc.era >= 2) expect(pre(sc.id), sc.id).toContain('pc-revolution');
      if (sc.era >= 3) expect(pre(sc.id), sc.id).toContain('into-the-web');
    }
    expect(pre('cloud-2016')).toEqual(expect.arrayContaining(['ring-the-bell', 'platform-builder', 'first-ship', 'ramen-profitable', 'full-house']));
    expect(pre('pocket-2007')).toEqual(expect.arrayContaining(['first-ship', 'ramen-profitable']));
    // Only tick achievements, in content order.
    const tickIds = achievementIndex(gameData).tick.map((a) => a.id);
    const cloud = pre('cloud-2016');
    expect(cloud).toEqual(tickIds.filter((id) => cloud.includes(id)));
  });

  it("each scenario's first 5 ticks earn nothing that was pre-satisfied (and, idle, nothing at all)", () => {
    for (const sc of gameData.scenarios) {
      for (const difficulty of DIFFICULTY_LEVELS) {
        const s0 = createGame({ seed: 7, difficulty, scenarioId: sc.id });
        const s = runTicks(s0, N + 1, makeContext(s0));
        expect(s.tick - s.meta.startTick).toBe(N + 1);
        const earned = s.meta.earned.map((e) => e.id);
        expect(earned.filter((id) => s0.meta.preSatisfied.includes(id)), `${sc.id}/${difficulty}`).toEqual([]);
        expect(earned, `${sc.id}/${difficulty}`).toEqual([]);
      }
    }
  });

  it('the run-end credit skips pre-satisfied achievements: no LP, not recorded', () => {
    const { profile, runId } = beginRun(newProfile('me'), 'hard');
    const s0 = createGame({ seed: 3, difficulty: 'hard', scenarioId: 'cloud-2016', runId, profileId: 'me' });
    expect(s0.meta.preSatisfied).toContain('ring-the-bell');
    const outcome: Outcome = { kind: 'defeat', reason: 'timeout', tick: s0.tick };
    const end = endRun(s0, outcome, { data: gameData, balance: BALANCE, diff: DIFFICULTY.hard });
    // Even a tampered `earned` list cannot pay a pre-satisfied one.
    const tampered: GameState = { ...end, meta: { ...end.meta, earned: [{ id: 'ring-the-bell', tick: s0.tick }] } };
    const after = applyRunToProfile(profile, tampered, gameData);
    expect(after.lifetimeLp).toBeGreaterThan(0); // the run was credited (survivor at least)
    for (const id of s0.meta.preSatisfied) expect(after.achievements[id], id).toBeUndefined();
    expect(after.history[0]?.newAchievements).not.toContain('ring-the-bell');
    expect(after.scenarios).not.toContain('cloud-2016');
  });

  it('is deterministic and leaves the created state untouched (RNG, tick, earned)', () => {
    const a = createGame({ seed: 11, difficulty: 'normal', scenarioId: 'web-1995' });
    const b = createGame({ seed: 11, difficulty: 'normal', scenarioId: 'web-1995' });
    expect(b).toEqual(a);
    expect(a.tick).toBe(a.meta.startTick);
    expect(a.meta.earned).toEqual([]);
    expect(a.meta.nextAchievementCheck).toBe(a.meta.startTick);
  });
});

describe('garage-only achievements (§4.1 `scenarios`)', () => {
  it('bootstrapped and specialist count only from the garage', () => {
    for (const id of ['bootstrapped', 'specialist']) {
      const def = byId(id);
      expect(def.scenarios).toEqual([GARAGE]);
      for (const sc of gameData.scenarios) {
        const s = createGame({ seed: 1, difficulty: 'hard', scenarioId: sc.id });
        expect(achievementEligible(def, s), `${id} on ${sc.id}`).toBe(sc.id === GARAGE);
      }
    }
  });

  it('a won scenario run with few techs and no new rounds pays neither', () => {
    const { profile, runId } = beginRun(newProfile('me'), 'hard');
    const s0 = createGame({ seed: 3, difficulty: 'hard', scenarioId: 'beige-box-1986', runId, profileId: 'me' });
    expect(s0.research.purchasedCount).toBeLessThanOrEqual(50);
    const end = endRun(s0, { kind: 'victory', path: 'legacy', tick: s0.tick }, { data: gameData, balance: BALANCE, diff: DIFFICULTY.hard });
    const after = applyRunToProfile(profile, end, gameData);
    expect(after.achievements['win-legacy']).toBeDefined();
    expect(after.achievements.specialist).toBeUndefined();
    expect(after.achievements.bootstrapped).toBeUndefined();
  });
});
