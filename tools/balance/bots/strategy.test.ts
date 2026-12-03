import { describe, expect, it } from 'vitest';
import { gameData } from '../../../src/data';
import { createRng, seedRngState } from '../../../src/sim';
import { STRATEGY_BOTS } from './registry';
import { DEFAULT_STRATEGY_TUNING, buildPlan } from './strategy';

const ARCHETYPES: Record<string, string[]> = {
  hardware: ['hardware_premium', 'hardware_mass'],
  platform: ['platform_ads'],
  saas: ['enterprise_saas'],
  moonshot: ['ai_agi', 'ai_scale_fusion', 'quantum_hardware'],
};

describe('strategy bots', () => {
  it('there are at least four, one per victory path, and their archetypes exist', () => {
    expect(STRATEGY_BOTS.map((b) => b.id)).toEqual(Object.keys(ARCHETYPES));
    const victories = new Set<string>();
    for (const ids of Object.values(ARCHETYPES)) {
      for (const id of ids) {
        const a = gameData.archetypes.find((x) => x.id === id);
        expect(a, id).toBeDefined();
        if (a) victories.add(['agi', 'quantum', 'fusion'].includes(a.victory) ? 'moonshot' : a.victory);
      }
    }
    expect([...victories].sort()).toEqual(['dominance', 'legacy', 'marketCap', 'moonshot']);
  });

  it('between them the bots can pick every doctrine (so the coverage requirement is satisfiable)', () => {
    const reachable = new Set<string>();
    for (const ids of Object.values(ARCHETYPES)) {
      for (const id of ids) for (const d of gameData.archetypes.find((x) => x.id === id)?.doctrines ?? []) reachable.add(d);
    }
    const all = gameData.doctrineGroups.flatMap((g) => g.options);
    expect(all.filter((d) => !reachable.has(d))).toEqual([]);
  });

  it('plans keep the archetype doctrines, pick at most one per group and order targets by era', () => {
    for (const archetype of gameData.archetypes) {
      for (let seed = 0; seed < 5; seed++) {
        const plan = buildPlan(gameData, archetype, createRng(seedRngState(seed)), DEFAULT_STRATEGY_TUNING.openGroupChance);
        for (const d of archetype.doctrines) expect(plan.doctrines).toContain(d);
        const groups = plan.doctrines.map((id) => gameData.techTree.find((n) => n.id === id)?.doctrineGroup);
        expect(new Set(groups).size).toBe(groups.length);
        expect(groups.every((g) => typeof g === 'string')).toBe(true);
        const eras = plan.targets.map((t) => t.era);
        expect(eras).toEqual([...eras].sort((a, b) => a - b));
        for (const cat of archetype.categories) expect(plan.targets.some((t) => t.kind === 'category' && t.ref === cat)).toBe(true);
        for (const m of archetype.moonshots) expect(plan.targets.some((t) => t.kind === 'moonshot' && t.ref === m)).toBe(true);
      }
    }
  });

  it('plans are a pure function of the RNG state', () => {
    const a = gameData.archetypes[0];
    if (!a) throw new Error('no archetypes');
    const p1 = buildPlan(gameData, a, createRng(seedRngState(3)), 0.5);
    const p2 = buildPlan(gameData, a, createRng(seedRngState(3)), 0.5);
    expect(p1).toEqual(p2);
  });
});
