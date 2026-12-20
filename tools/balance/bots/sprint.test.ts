// M39 G (m39-living-market.md §G): sprint-only bot rules. Normal runs must play exactly as before.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../../src/data';
import { createRng, seedRngState } from '../../../src/sim';
import { buildPlan } from './plan';
import { SPRINT_PLAN_EXTRAS, STRATEGY_IDS, sprintExtras } from './policy';

describe('sprint-only bot plan extras', () => {
  it('a bot with extras also researches them in a sprint in its eras; the draws and everything else are unchanged', () => {
    const cases: [(typeof STRATEGY_IDS)[number], number, string][] = [
      ['moonshot', 1, 'business_db'],
      ['hardware', 3, 'network_gear'],
    ];
    for (const [bot, era, cat] of cases) {
      const extras = sprintExtras(bot, era).map((i) => i.category);
      expect(extras, bot).toContain(cat);
      for (let seed = 1; seed <= 5; seed++) {
        const normal = buildPlan(gameData, bot, createRng(seedRngState(seed)));
        const sprint = buildPlan(gameData, bot, createRng(seedRngState(seed)), era);
        expect(sprint.archetypeId).toBe(normal.archetypeId);
        expect(sprint.doctrines).toEqual(normal.doctrines);
        expect(sprint.moonshotTarget).toBe(normal.moonshotTarget);
        const key = (t: { kind: string; ref: string }): string => `${t.kind}|${t.ref}`;
        const normalKeys = new Set(normal.targets.map(key));
        // Every normal target stays; the sprint only adds the extra categories (and their components).
        for (const k of normalKeys) expect(sprint.targets.map(key)).toContain(k);
        const added = sprint.targets.map(key).filter((k) => !normalKeys.has(k));
        for (const k of added) expect(extras.some((c) => k === `category|${c}` || k.startsWith(`component|${c}.`)), k).toBe(true);
      }
    }
  });

  it('outside its eras, and for bots without extras, a sprint plan is the normal plan', () => {
    expect(sprintExtras('moonshot', 3).length).toBeGreaterThan(0);
    expect(sprintExtras('hardware', 2)).toEqual([]);
    for (const id of STRATEGY_IDS) {
      for (let era = 1; era <= 6; era++) {
        if (SPRINT_PLAN_EXTRAS[id] !== undefined && sprintExtras(id, era).length > 0) continue;
        const a = buildPlan(gameData, id, createRng(seedRngState(3)));
        const b = buildPlan(gameData, id, createRng(seedRngState(3)), era);
        expect(b, `${id} era ${era}`).toEqual(a);
      }
    }
  });
});
