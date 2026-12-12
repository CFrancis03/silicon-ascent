import { describe, expect, it } from 'vitest';
import { DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { EASED_DIFFICULTY_KEYS, easedDifficulty, runDifficulty } from './easeIn';
import { createGame, makeContext, researchCost, step } from './index';
import type { DifficultyMods, GameState } from './types';

/** A fixed "Normal" row so the test does not depend on the tuned values. */
const FROM: DifficultyMods = {
  ...DIFFICULTY.normal,
  marketDemandMult: 0.9,
  researchCostMult: 0.8,
  rivalCompetence: 1,
  rivalAggressionMult: 1,
  rivalCashMult: 1,
  rivalCount: 5,
  badEventChanceMult: 1,
  recessionChanceMult: 1,
  salaryMult: 1,
  easeInWeeks: 0,
};

const MODS: DifficultyMods = {
  ...FROM,
  marketDemandMult: 0.6,
  rivalCompetence: 1.4,
  rivalAggressionMult: 2,
  badEventChanceMult: 1.5,
  recessionChanceMult: 0.5,
  rivalCashMult: 1.6,
  rivalCount: 7,
  researchCostMult: 1.3,
  salaryMult: 1.2,
  easeInWeeks: 400,
};

describe('easedDifficulty (economy.md §9)', () => {
  it('returns the row itself when easeInWeeks is 0 (Hard, Normal, Story)', () => {
    for (const d of ['story', 'normal', 'hard'] as const) {
      expect(DIFFICULTY[d].easeInWeeks).toBe(0);
      expect(easedDifficulty(DIFFICULTY[d], 0)).toBe(DIFFICULTY[d]);
      expect(easedDifficulty(DIFFICULTY[d], 1000)).toBe(DIFFICULTY[d]);
    }
  });

  it('holds the eased keys at the Normal row for the first half, then ramps linearly to the row by easeInWeeks', () => {
    const at = (w: number): Readonly<DifficultyMods> => easedDifficulty(MODS, w, FROM);
    for (const k of EASED_DIFFICULTY_KEYS) {
      expect(at(0)[k]).toBe(FROM[k]);
      expect(at(200)[k]).toBe(FROM[k]);
      if (k !== 'rivalCount') expect(at(300)[k]).toBeCloseTo(FROM[k] + (MODS[k] - FROM[k]) * 0.5, 12);
      expect(at(400)[k]).toBe(MODS[k]);
      expect(at(5000)[k]).toBe(MODS[k]);
    }
    // rivalCount is a count: 5 + (7 − 5) × f, rounded.
    expect(at(300).rivalCount).toBe(6);
    expect(at(240).rivalCount).toBe(5);
    expect(at(400)).toBe(MODS);
    // Other keys are never eased; an eased row has easeInWeeks 0, so easing it again changes nothing.
    expect(at(0).salaryMult).toBe(1.2);
    const once = at(300);
    expect(once.easeInWeeks).toBe(0);
    expect(easedDifficulty(once, 0, FROM)).toBe(once);
  });

  it('defaults to easing from DIFFICULTY.normal', () => {
    const eased = easedDifficulty(MODS, 0);
    for (const k of EASED_DIFFICULTY_KEYS) expect(eased[k]).toBe(DIFFICULTY.normal[k]);
  });

  it('steps a game with the eased multipliers: macro demand starts at Normal and reaches the row', () => {
    const normalDemand = DIFFICULTY.normal.marketDemandMult;
    const brutal = { ...DIFFICULTY.brutal, marketDemandMult: 0.5, easeInWeeks: 8, recessionChanceMult: 0, badEventChanceMult: 0 };
    const table = { ...DIFFICULTY, brutal };
    const flatTable = { ...DIFFICULTY, brutal: { ...brutal, easeInWeeks: 0 } };
    const run = (t: typeof table, weeks: number): number[] => {
      let s = createGame({ seed: 7, difficulty: 'brutal' }, undefined, undefined, t);
      const ctx = makeContext(s, undefined, undefined, t);
      const out: number[] = [s.world.macroDemand];
      for (let i = 0; i < weeks; i++) {
        s = step(s, [], ctx);
        out.push(s.world.macroDemand / (s.world.macro.demand * (1 + s.world.macro.noise)));
      }
      return out;
    };
    const eased = run(table, 10);
    const flat = run(flatTable, 10);
    expect(eased[0]).toBeCloseTo(((flat[0] ?? 0) / 0.5) * normalDemand, 9); // createGame: week-0 demand at Normal
    expect(eased[1]).toBeCloseTo(normalDemand, 9); // week 0
    expect(eased[5]).toBeCloseTo(normalDemand, 9); // weeks 0..4 of 8: first half at Normal
    expect(eased[7]).toBeCloseTo((normalDemand + 0.5) / 2, 9); // week 6 of 8: half way
    expect(eased[9]).toBeCloseTo(0.5, 9); // week 8: the row's value
    expect(flat[1]).toBeCloseTo(0.5, 9);
  });
});

describe('ease-in reaches the selectors (economy.md §9)', () => {
  it('researchCost uses the research multiplier eased to the state week', () => {
    const n = DIFFICULTY.normal.researchCostMult;
    const table = { ...DIFFICULTY, brutal: { ...DIFFICULTY.brutal, researchCostMult: 1.5, easeInWeeks: 100 } };
    const flatTable = { ...table, brutal: { ...table.brutal, easeInWeeks: 0 } };
    const s0 = createGame({ seed: 3, difficulty: 'brutal' }, undefined, undefined, table);
    const node = gameData.techTree.find((x) => !x.starting && s0.research.owned[x.id] === undefined);
    if (!node) throw new Error('no unowned node');
    const at = (w: number): GameState => ({ ...s0, tick: s0.meta.startTick + w });
    const cost = (w: number, t: typeof table): number => researchCost(at(w), node.id, undefined, undefined, t)?.total ?? NaN;
    const flat = cost(0, flatTable);
    expect(cost(0, table)).toBeCloseTo((flat / 1.5) * n, 6);
    expect(cost(75, table)).toBeCloseTo((flat / 1.5) * ((n + 1.5) / 2), 6);
    expect(cost(100, table)).toBeCloseTo(flat, 6);
    expect(runDifficulty(at(75), table.brutal).researchCostMult).toBeCloseTo((n + 1.5) / 2, 12);
  });
});
