// Tests for the meta-progression validator: the shipped content passes, and deliberately broken data is caught.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../src/data';
import { BALANCE } from '../../src/data/balance';
import type { GameData } from '../../src/sim/types/data';
import type { AchievementDef, FounderNodeDef, ScenarioDef } from '../../src/sim/types/meta';
import { summarizeMeta, validateMeta, worstLoadout } from './meta';

interface Draft {
  founderTree: FounderNodeDef[];
  scenarios: ScenarioDef[];
  achievements: AchievementDef[];
}
const fresh = (): GameData & Draft => structuredClone(gameData) as unknown as GameData & Draft;

function run(d: GameData): string[] {
  const out: string[] = [];
  validateMeta(d, (code) => void out.push(code));
  return out;
}
const founder = (d: Draft, id: string): FounderNodeDef => {
  const n = d.founderTree.find((x) => x.id === id);
  if (!n) throw new Error(`fixture: no founder node ${id}`);
  return n;
};
const scenario = (d: Draft, id: string): ScenarioDef => {
  const s = d.scenarios.find((x) => x.id === id);
  if (!s) throw new Error(`fixture: no scenario ${id}`);
  return s;
};
const ach = (d: Draft, id: string): AchievementDef => {
  const a = d.achievements.find((x) => x.id === id);
  if (!a) throw new Error(`fixture: no achievement ${id}`);
  return a;
};
const set = <T extends object>(o: T, patch: Partial<Record<keyof T, unknown>>): void => void Object.assign(o, patch);

describe('shipped meta content', () => {
  it('passes every meta check', () => {
    expect(run(gameData)).toEqual([]);
  });

  it('meets the counts', () => {
    const s = summarizeMeta(gameData);
    expect(s.founderNodes).toBe(18);
    expect(s.founderByKind).toEqual({ trait: 8, passive: 8, slot: 2 });
    expect(s.scenarios).toBe(7);
    expect(s.achievements).toBeGreaterThanOrEqual(40);
    expect(gameData.achievements.filter((a) => a.unlocksScenario !== null).length).toBe(6);
  });

  it('the worst legal loadout sits exactly at the 15% cap', () => {
    const w = worstLoadout(gameData.founderTree, BALANCE);
    expect(w.total).toBeLessThanOrEqual(0.15 + 1e-9);
    expect(w.total).toBeGreaterThan(0.149);
    expect(w.passiveIds).toHaveLength(3);
  });

  it('every trait has a drawback and only allowed keys are used', () => {
    const allowed = new Set<string>(BALANCE.meta.allowedKeys);
    for (const n of gameData.founderTree) {
      for (const e of n.effects) if (e.kind === 'mod') expect(allowed.has(e.key)).toBe(true);
      if (n.kind === 'trait' && n.id !== 'generalist') expect(n.effects.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('scenario unlocks and achievement unlocks agree, and every scenario starts inside its era', () => {
    for (const s of gameData.scenarios) {
      if (s.id === 'garage-1978') continue;
      const a = gameData.achievements.find((x) => x.id === s.unlock.achievementId);
      expect(a?.unlocksScenario).toBe(s.id);
      expect(s.startTick % 52).toBe(0);
    }
  });
});

describe('founder tree checks catch broken data', () => {
  it('a trait without a drawback', () => {
    const d = fresh();
    set(founder(d, 'hacker'), { effects: [{ kind: 'mod', key: 'rp.software', value: 1.06 }] });
    expect(run(d)).toContain('FOUNDER_NO_DRAWBACK');
  });

  it('a disallowed modifier key', () => {
    const d = fresh();
    set(founder(d, 'hacker'), { effects: [{ kind: 'mod', key: 'researchSlots', value: 1 }, { kind: 'mod', key: 'marketingEff', value: 0.96 }] });
    expect(run(d)).toContain('FOUNDER_KEY');
  });

  it('an unknown modifier key', () => {
    const d = fresh();
    set(founder(d, 'lean-ops'), { effects: [{ kind: 'mod', key: 'notAKey', value: 0.97 }] });
    expect(run(d)).toContain('FOUNDER_KEY');
  });

  it('a loadout above the hard cap', () => {
    const d = fresh();
    // Three 5% passives (0.15) plus a 6% trait = 0.21.
    set(founder(d, 'seed-money'), { effects: [{ kind: 'startCash', value: 1.05 }] });
    set(founder(d, 'lean-ops'), { effects: [{ kind: 'mod', key: 'rentCost', value: 0.95 }] });
    set(founder(d, 'clean-code'), { effects: [{ kind: 'mod', key: 'techDebtGain', value: 0.95 }] });
    const codes = run(d);
    expect(codes).toContain('FOUNDER_LOADOUT_CAP');
    expect(worstLoadout(d.founderTree, BALANCE).total).toBeGreaterThan(0.15);
  });

  it('a harmful bonus never offsets: a bigger drawback does not hide an over-cap trait', () => {
    const d = fresh();
    set(founder(d, 'tinkerer'), { effects: [{ kind: 'mod', key: 'rp.hardware', value: 1.2 }, { kind: 'mod', key: 'salesEff', value: 0.5 }] });
    expect(run(d)).toContain('FOUNDER_LOADOUT_CAP');
  });

  it('a prerequisite cycle', () => {
    const d = fresh();
    set(founder(d, 'seed-money'), { prereqs: { all: ['lean-ops'], any: [], minPassives: 0 } });
    expect(run(d)).toContain('FOUNDER_CYCLE');
  });

  it('an unresolved prerequisite', () => {
    const d = fresh();
    set(founder(d, 'showman'), { prereqs: { all: ['ghost-trait'], any: [], minPassives: 0 } });
    expect(run(d)).toContain('FOUNDER_PREREQ');
  });

  it('an unbuyable node (minPassives above what exists)', () => {
    const d = fresh();
    set(founder(d, 'second-slot'), { prereqs: { all: [], any: [], minPassives: 99 } });
    expect(run(d)).toContain('FOUNDER_UNREACHABLE');
  });

  it('a free node other than the root, a non-integer cost and a missing root', () => {
    const a = fresh();
    set(founder(a, 'hacker'), { cost: 0 });
    expect(run(a)).toContain('FOUNDER_COST');
    const b = fresh();
    set(founder(b, 'hacker'), { cost: 12.5 });
    expect(run(b)).toContain('FOUNDER_COST');
    const c = fresh();
    c.founderTree = c.founderTree.filter((n) => n.id !== 'generalist');
    expect(run(c)).toContain('FOUNDER_ROOT');
  });

  it('too few nodes, a duplicate id and a bad role', () => {
    const a = fresh();
    a.founderTree = a.founderTree.filter((n) => n.id !== 'keen-eye');
    expect(run(a)).toContain('FOUNDER_COUNT');
    const b = fresh();
    b.founderTree = [...b.founderTree, structuredClone(founder(b, 'hacker'))];
    expect(run(b)).toContain('FOUNDER_DUPLICATE_ID');
    const c = fresh();
    set(founder(c, 'dealmaker'), { founder: { role: 'wizard', specialty: null } });
    expect(run(c)).toContain('FOUNDER_ROLE');
  });

  it('a missing slot node and filler effects on a non-passive', () => {
    const a = fresh();
    a.founderTree = a.founderTree.filter((n) => n.id !== 'third-slot');
    expect(run(a)).toContain('FOUNDER_SLOTS');
    const b = fresh();
    set(founder(b, 'second-slot'), { effects: [{ kind: 'startCash', value: 1.03 }] });
    expect(run(b)).toContain('FOUNDER_FILLER');
    const c = fresh();
    set(founder(c, 'second-slot'), { kind: 'cosmetic' });
    expect(run(c)).toContain('FOUNDER_KIND');
  });
});

describe('scenario checks catch broken data', () => {
  it('a missing prerequisite in the owned techs', () => {
    const d = fresh();
    const s = scenario(d, 'beige-box-1986');
    set(s, { ownedTechs: s.ownedTechs.filter((t) => t !== 'hw_floppy') });
    expect(run(d)).toContain('SCENARIO_INVALID');
  });

  it('a start tick outside the era window', () => {
    const d = fresh();
    set(scenario(d, 'beige-box-1986'), { startTick: (2003 - 1978) * 52 });
    expect(run(d)).toContain('SCENARIO_INVALID');
    const e = fresh();
    set(scenario(e, 'web-1995'), { startTick: scenario(e, 'web-1995').startTick + 1 });
    expect(run(e)).toContain('SCENARIO_INVALID');
  });

  it('an unresolved unlock achievement or an achievement that does not point back', () => {
    const a = fresh();
    set(scenario(a, 'web-1995'), { unlock: { achievementId: 'no-such-achievement', lpCost: 60 } });
    expect(run(a)).toContain('SCENARIO_UNLOCK');
    const b = fresh();
    set(ach(b, 'into-the-web'), { unlocksScenario: null });
    expect(run(b)).toContain('SCENARIO_UNLOCK');
  });

  it('no unlock path, a locked garage and a late start earning more LP', () => {
    const a = fresh();
    set(scenario(a, 'pocket-2007'), { unlock: { achievementId: null, lpCost: null } });
    expect(run(a)).toContain('SCENARIO_UNLOCK');
    const b = fresh();
    set(scenario(b, 'garage-1978'), { unlock: { achievementId: null, lpCost: 10 } });
    expect(run(b)).toContain('SCENARIO_UNLOCK');
    const c = fresh();
    set(scenario(c, 'cloud-2016'), { lpMult: 1.2 });
    expect(run(c)).toContain('SCENARIO_LP');
  });

  it('wrong counts, duplicates and a missing default', () => {
    const a = fresh();
    a.scenarios = a.scenarios.filter((s) => s.id !== 'cloud-2016');
    expect(run(a)).toContain('SCENARIO_COUNT');
    const b = fresh();
    b.scenarios = [...b.scenarios, structuredClone(scenario(b, 'web-1995'))];
    expect(run(b)).toContain('SCENARIO_DUPLICATE_ID');
    const c = fresh();
    c.scenarios = c.scenarios.filter((s) => s.id !== 'garage-1978');
    expect(run(c)).toContain('SCENARIO_DEFAULT');
  });

  it('an office too small for the staff', () => {
    const d = fresh();
    set(scenario(d, 'cloud-2016'), { officeTier: 1 });
    expect(run(d)).toContain('SCENARIO_INVALID');
  });
});

describe('achievement checks catch broken data', () => {
  it('an unknown stat, run stat or profile stat', () => {
    const a = fresh();
    set(ach(a, 'full-house'), { condition: { kind: 'state', cond: { kind: 'stat', stat: 'headcount', op: '>=', value: 5 } } });
    expect(run(a)).toContain('ACH_STAT');
    const b = fresh();
    set(ach(b, 'unicorn'), { condition: { kind: 'runStat', stat: 'peakEgo', op: '>=', value: 1 } });
    expect(run(b)).toContain('ACH_STAT');
    const c = fresh();
    set(ach(c, 'veteran'), { condition: { kind: 'profile', stat: 'coffees', value: 10 } });
    expect(run(c)).toContain('ACH_STAT');
  });

  it('an unknown scenario, node or victory path in a condition', () => {
    const a = fresh();
    set(ach(a, 'comeback-kid'), { condition: { kind: 'scenario', id: 'web-1996' } });
    expect(run(a)).toContain('ACH_REF');
    const b = fresh();
    set(ach(b, 'tech-hoarder'), { condition: { kind: 'state', cond: { kind: 'node', nodeId: 'hw_nope', owned: true } } });
    expect(run(b)).toContain('ACH_REF');
    const c = fresh();
    set(ach(c, 'win-legacy'), { condition: { kind: 'outcome', victory: 'conquest', defeat: null } });
    expect(run(c)).toContain('ACH_REF');
  });

  it('a duplicate id, a bad id and too few achievements', () => {
    const a = fresh();
    a.achievements = [...a.achievements, structuredClone(ach(a, 'first-hire'))];
    expect(run(a)).toContain('ACH_DUPLICATE_ID');
    const b = fresh();
    set(ach(b, 'first-hire'), { id: 'First Hire' });
    expect(run(b)).toContain('ACH_ID');
    const c = fresh();
    c.achievements = c.achievements.slice(0, 30);
    expect(run(c)).toContain('ACH_COUNT');
  });

  it('an achievement that unlocks an unknown scenario, an out-of-range reward and an empty group', () => {
    const a = fresh();
    set(ach(a, 'ring-the-bell'), { unlocksScenario: 'cloud-2017' });
    expect(run(a)).toContain('ACH_UNLOCK');
    const b = fresh();
    set(ach(b, 'unicorn'), { lpReward: 99 });
    expect(run(b)).toContain('ACH_LP');
    const c = fresh();
    set(ach(c, 'unicorn'), { condition: { kind: 'all', of: [] } });
    expect(run(c)).toContain('ACH_EMPTY');
  });

  it('a bad scenarios restriction: empty, unknown, duplicate, or excluding its own scenario leaf', () => {
    const a = fresh();
    set(ach(a, 'bootstrapped'), { scenarios: [] });
    expect(run(a)).toContain('ACH_SCENARIOS');
    const b = fresh();
    set(ach(b, 'bootstrapped'), { scenarios: ['garage-1979'] });
    expect(run(b)).toContain('ACH_SCENARIOS');
    const c = fresh();
    set(ach(c, 'specialist'), { scenarios: ['garage-1978', 'garage-1978'] });
    expect(run(c)).toContain('ACH_SCENARIOS');
    const d = fresh();
    set(ach(d, 'comeback-kid'), { scenarios: ['garage-1978'] });
    expect(run(d)).toContain('ACH_SCENARIOS');
    const e = fresh();
    set(ach(e, 'comeback-kid'), { scenarios: ['web-1995', 'garage-1978'] });
    expect(run(e)).not.toContain('ACH_SCENARIOS');
  });

  it('too few scenario-unlocking achievements', () => {
    const d = fresh();
    set(ach(d, 'ring-the-bell'), { unlocksScenario: null });
    expect(run(d)).toContain('ACH_COUNT');
  });
});
