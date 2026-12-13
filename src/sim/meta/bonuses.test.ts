// progression.md §10.1 (cap), §10.3 (modifier composition), §10.4 (determinism with bonuses), §10.5 (neutral default).
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { createGame } from '../create';
import { withActiveMods } from '../events';
import { makeContext } from '../context';
import { acquireNodes } from '../research';
import { deserialize, serialize } from '../save';
import { TEST_DATA, runTicks } from '../test-utils';
import { researchSystem } from '../systems/research';
import type { FounderNodeDef, GameData, Loadout, MetaEffect, TechNode } from '../types';
import { isHarmfulEffect, rawImpact, resolveEffects, resolveStartBonuses } from './bonuses';

const EPS = 1e-9;
const M = BALANCE.meta;

function node(id: string, kind: FounderNodeDef['kind'], effects: MetaEffect[], over: Partial<FounderNodeDef> = {}): FounderNodeDef {
  return {
    id,
    name: id,
    description: '',
    kind,
    cost: 10,
    prereqs: { all: [], any: [], minPassives: 0 },
    effects,
    founder: null,
    ...over,
  };
}

/** Every subset of `items` with at most `k` elements. */
function subsets<T>(items: readonly T[], k: number): T[][] {
  const out: T[][] = [[]];
  for (const x of items) {
    const n = out.length;
    for (let i = 0; i < n; i++) {
      const s = out[i] as T[];
      if (s.length < k) out.push([...s, x]);
    }
  }
  return out;
}

function allLoadouts(data: Pick<GameData, 'founderTree'>): Loadout[] {
  const traits = data.founderTree.filter((n) => n.kind === 'trait').map((n) => n.id);
  const passives = data.founderTree.filter((n) => n.kind === 'passive').map((n) => n.id);
  const out: Loadout[] = [];
  for (const traitId of traits) for (const passiveIds of subsets(passives, M.maxPassiveSlots)) out.push({ traitId, passiveIds });
  return out;
}

function expectCapped(perStat: Record<string, number>, total: number): void {
  for (const v of Object.values(perStat)) expect(v).toBeLessThanOrEqual(M.perStatCap + EPS);
  expect(total).toBeLessThanOrEqual(M.totalCap + EPS);
  let sum = 0;
  for (const v of Object.values(perStat)) sum += v;
  expect(Math.abs(sum - total)).toBeLessThan(EPS);
}

describe('resolveStartBonuses: the hard cap (§3.2, §10.1)', () => {
  it('every trait × passive combination of the shipped tree stays within the caps', () => {
    const loadouts = allLoadouts(gameData);
    expect(loadouts.length).toBeGreaterThan(10);
    let worst = 0;
    for (const lo of loadouts) {
      const b = resolveStartBonuses(lo, gameData, BALANCE);
      expectCapped(b.impact.perStat, b.impact.total);
      worst = Math.max(worst, b.impact.total);
    }
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(M.totalCap + EPS);
  });

  it('measures impact per kind: mul on a −1 key, add keys by addScale, start cash and rep', () => {
    const b = resolveEffects(
      [
        { kind: 'mod', key: 'moonshotCost', value: 0.97 },
        { kind: 'mod', key: 'candidateSkill', value: 3 },
        { kind: 'startCash', value: 1.02 },
        { kind: 'startRep', track: 'investor', value: 2 },
      ],
      BALANCE,
    );
    expect(b.impact.perStat.moonshotCost).toBeCloseTo(0.03, 12);
    expect(b.impact.perStat.candidateSkill).toBeCloseTo(3 / (M.addScale.candidateSkill ?? 1), 12);
    expect(b.impact.perStat.startCash).toBeCloseTo(0.02, 12);
    expect(b.impact.perStat['startRep.investor']).toBeCloseTo(2 / M.repScale, 12);
    expect(b.impact.scale).toBe(1);
    expect(b.mods).toEqual({ moonshotCost: 0.97, candidateSkill: 3 });
    expect(b.cashMult).toBe(1.02);
    expect(b.rep).toEqual({ consumer: 0, enterprise: 0, investor: 2 });
  });

  it('an over-cap synthetic loadout is clamped per stat and scaled down in total; drawbacks stay unscaled', () => {
    const tree: FounderNodeDef[] = [
      node('mega', 'trait', [
        { kind: 'mod', key: 'rp.software', value: 1.5 },
        { kind: 'mod', key: 'marketingEff', value: 0.5 },
      ]),
      node('p1', 'passive', [{ kind: 'mod', key: 'rp.hardware', value: 1.5 }]),
      node('p2', 'passive', [{ kind: 'startCash', value: 1.5 }]),
      node('p3', 'passive', [{ kind: 'mod', key: 'candidateSkill', value: 50 }]),
    ];
    for (const lo of allLoadouts({ founderTree: tree })) {
      const b = resolveStartBonuses(lo, { founderTree: tree }, BALANCE);
      expectCapped(b.impact.perStat, b.impact.total);
      expect(b.mods.marketingEff).toBe(0.5); // the drawback is never scaled
    }
    const all = resolveStartBonuses({ traitId: 'mega', passiveIds: ['p1', 'p2', 'p3'] }, { founderTree: tree }, BALANCE);
    expect(all.impact.scale).toBeLessThan(1);
    expect(all.impact.total).toBeCloseTo(M.totalCap, 9);
    // Four stats each clamped to perStatCap first, then scaled by totalCap / (4 × perStatCap).
    const each = (M.perStatCap * M.totalCap) / (4 * M.perStatCap);
    expect(all.mods['rp.software']).toBeCloseTo(1 + each, 12);
    expect(all.mods.candidateSkill).toBeCloseTo(each * (M.addScale.candidateSkill ?? 1), 9);
    expect(all.cashMult).toBeCloseTo(1 + each, 12);
    expect(rawImpact(tree.flatMap((n) => n.effects), BALANCE)).toBeGreaterThan(M.totalCap);
  });

  it('a harmful effect never offsets a bonus on the same stat', () => {
    const b = resolveEffects(
      [
        { kind: 'mod', key: 'rp.software', value: 1.1 },
        { kind: 'mod', key: 'rp.software', value: 0.9 },
      ],
      BALANCE,
    );
    expect(b.impact.perStat['rp.software']).toBeCloseTo(0.1, 12);
    expect(b.mods['rp.software']).toBeCloseTo(1.1 * 0.9, 12);
    expect(isHarmfulEffect({ kind: 'mod', key: 'boardPressure', value: 1.06 }, BALANCE)).toBe(true);
    expect(isHarmfulEffect({ kind: 'mod', key: 'boardPressure', value: 0.94 }, BALANCE)).toBe(false);
  });

  it('the shipped worst legal loadout is within totalCap without needing the clamp', () => {
    let worst = 0;
    for (const lo of allLoadouts(gameData)) {
      const index = new Map(gameData.founderTree.map((n) => [n.id, n]));
      const effects = [lo.traitId, ...lo.passiveIds].flatMap((id) => index.get(id)?.effects ?? []);
      worst = Math.max(worst, rawImpact(effects, BALANCE));
    }
    expect(worst).toBeLessThanOrEqual(M.totalCap + EPS);
  });
});

describe('createGame with a loadout', () => {
  it('neutral default: impact 0, modifiers, cash and reputation as without meta (§10.5)', () => {
    const s = createGame({ seed: 9, difficulty: 'hard' });
    expect(s.meta.bonuses.impact.total).toBe(0);
    expect(s.meta.bonuses.mods).toEqual({});
    expect(s.meta.runId).toBeNull();
    expect(s.meta.profileId).toBeNull();
    expect(s.meta.scenarioId).toBe(M.defaultScenarioId);
    expect(s.meta.traitId).toBe(M.defaultTraitId);
    expect(s.company.cash).toBe(Math.round(BALANCE.economy.startCash * DIFFICULTY.hard.startingCashMult));
    expect(s.company.reputation).toEqual(BALANCE.economy.startReputation);
    const noMeta = createGame({ seed: 9, difficulty: 'hard' }, { ...gameData, founderTree: [], scenarios: [] });
    expect(s.research.modifiers).toEqual(noMeta.research.modifiers);
    // The replay logs differ only in the rules hash (other content), so compare without them.
    expect(serialize({ ...s, replay: null })).toBe(serialize({ ...noMeta, replay: null }));
  });

  it('applies trait mods, start cash and rep, and the trait sets the founder', () => {
    const s = createGame({ seed: 9, difficulty: 'normal', loadout: { traitId: 'hacker', passiveIds: ['seed-money'] } });
    expect(s.research.modifiers['rp.software']).toBeCloseTo(1.06, 12);
    expect(s.research.modifiers.marketingEff).toBeCloseTo(0.96, 12);
    expect(s.company.cash).toBe(Math.round(BALANCE.economy.startCash * DIFFICULTY.normal.startingCashMult * 1.03));
    expect(s.company.staff[0]?.specialty).toBe('software');
    const rep = createGame({ seed: 9, difficulty: 'normal', loadout: { traitId: 'generalist', passiveIds: ['old-network'] } });
    expect(rep.company.reputation.investor).toBe(BALANCE.economy.startReputation.investor + 3);
  });

  it('rejects unknown or misplaced ids and too many passives', () => {
    expect(() => createGame({ seed: 1, difficulty: 'normal', loadout: { traitId: 'nope', passiveIds: [] } })).toThrow();
    expect(() => createGame({ seed: 1, difficulty: 'normal', loadout: { traitId: 'seed-money', passiveIds: [] } })).toThrow();
    expect(() => createGame({ seed: 1, difficulty: 'normal', loadout: { traitId: 'hacker', passiveIds: ['hacker'] } })).toThrow();
    expect(() => createGame({ seed: 1, difficulty: 'normal', loadout: { traitId: 'hacker', passiveIds: ['seed-money', 'seed-money'] } })).toThrow();
    expect(() =>
      createGame({
        seed: 1,
        difficulty: 'normal',
        loadout: { traitId: 'hacker', passiveIds: ['seed-money', 'old-network', 'talent-scout', 'lean-ops'] },
      }),
    ).toThrow();
  });

  it('rivals never get meta modifiers', () => {
    const plain = createGame({ seed: 4, difficulty: 'hard' });
    const hacker = createGame({ seed: 4, difficulty: 'hard', loadout: { traitId: 'hacker', passiveIds: [] } });
    expect(hacker.rivals.length).toBeGreaterThan(0);
    expect(JSON.stringify(hacker.rivals)).toBe(JSON.stringify(plain.rivals));
  });

  it('determinism: same seed, loadout and actions → identical state after 500 ticks; profile changes after createGame do not matter', () => {
    const opts = { seed: 77, difficulty: 'hard' as const, loadout: { traitId: 'hacker', passiveIds: ['talent-scout'] }, runId: 3, profileId: 'p' };
    const a0 = createGame(opts);
    const b0 = createGame(opts);
    // Content edits after creation (e.g. a rebalanced node) must not change a run in flight.
    const edited: GameData = { ...gameData, founderTree: gameData.founderTree.map((n) => (n.id === 'hacker' ? { ...n, effects: [] } : n)) };
    const a = runTicks(a0, 500, makeContext(a0));
    const b = runTicks(b0, 500, makeContext(b0, edited));
    expect(serialize(a)).toBe(serialize(b));
    expect(serialize(deserialize(serialize(a)))).toBe(serialize(a));
  });

  it('§10.4: save → load → save is byte-identical with a non-default loadout and scenario, and the loaded run continues identically', () => {
    const opts = {
      seed: 91,
      difficulty: 'hard' as const,
      scenarioId: 'cloud-2016',
      loadout: { traitId: 'dealmaker', passiveIds: ['seed-money', 'old-network', 'talent-scout'] },
      runId: 4,
      profileId: 'p',
    };
    const s0 = createGame(opts);
    expect(s0.meta).toMatchObject({ scenarioId: 'cloud-2016', traitId: 'dealmaker', passiveIds: opts.loadout.passiveIds });
    expect(s0.meta.bonuses.impact.total).toBeGreaterThan(0);
    expect(s0.meta.preSatisfied.length).toBeGreaterThan(0);
    for (const s of [s0, runTicks(s0, 60, makeContext(s0))]) {
      const json = serialize(s);
      const loaded = deserialize(json);
      expect(serialize(loaded)).toBe(json);
      expect(loaded.meta).toEqual(s.meta);
      expect(loaded.research.modifiers).toEqual(s.research.modifiers);
      const ahead = serialize(runTicks(s, 30, makeContext(s)));
      expect(serialize(runTicks(loaded, 30, makeContext(loaded)))).toBe(ahead);
    }
  });
});

// --- modifier composition (§10.3) --------------------------------------------------------------

function tech(id: string, effects: TechNode['effects'] = []): TechNode {
  return {
    id,
    name: id,
    discipline: 'software',
    era: 1,
    type: 'tech',
    baseCost: 10,
    prereqs: { all: [], any: [], era: 1 },
    doctrineGroup: null,
    effects,
    moonshot: null,
    starting: false,
    flavor: '',
  };
}

describe('player modifiers = techs ⊗ meta ⊗ event temp mods (§2.2 contract)', () => {
  const data: GameData = {
    ...TEST_DATA,
    founderTree: gameData.founderTree,
    techTree: [
      tech('a', [{ kind: 'modifier', key: 'rp.software', op: 'mul', value: 1.1 }]),
      tech('b', [{ kind: 'modifier', key: 'rp.software', op: 'mul', value: 1.2 }]),
    ],
  };
  const start = createGame({ seed: 2, difficulty: 'normal', loadout: { traitId: 'hacker', passiveIds: [] } }, data);
  const ctx = makeContext(start, data);
  const temp = { eventId: 'test', key: 'rp.software' as const, op: 'mul' as const, value: 0.5, untilTick: 100 };

  it('the trait survives a research acquisition', () => {
    let s = start;
    s = {
      ...s,
      company: { ...s.company, rpRate: { ...s.company.rpRate, software: 1000 } },
      research: { ...s.research, queue: ['a'], banks: { ...s.research.banks, software: 1e6 } },
    };
    for (let i = 0; i < 20 && s.research.owned.a === undefined; i++) s = researchSystem(s, ctx);
    expect(s.research.owned.a).toBeDefined();
    expect(s.research.modifiers['rp.software']).toBeCloseTo(1.1 * 1.06, 12);
  });

  it('acquireNodes keeps the meta bonus and the timed event mods (bug fix)', () => {
    const withTemp = withActiveMods(start, [temp], data);
    expect(withTemp.research.modifiers['rp.software']).toBeCloseTo(1.06 * 0.5, 12);
    const { state } = acquireNodes(withTemp, ['b'], data);
    expect(state.research.modifiers['rp.software']).toBeCloseTo(1.2 * 1.06 * 0.5, 12);
    // Without meta (the pre-M7 bug): the temp mod must survive too.
    const plain = withActiveMods(createGame({ seed: 2, difficulty: 'normal' }, data), [temp], data);
    expect(acquireNodes(plain, ['b'], data).state.research.modifiers['rp.software']).toBeCloseTo(1.2 * 0.5, 12);
  });

  it('a temp mod added and expired, and save → load → recompute, keep the trait', () => {
    const added = withActiveMods(start, [temp], data);
    const expired = withActiveMods(added, [], data);
    expect(expired.research.modifiers['rp.software']).toBeCloseTo(1.06, 12);
    const loaded = deserialize(serialize(added), data);
    expect(loaded.research.modifiers['rp.software']).toBeCloseTo(1.06 * 0.5, 12);
    expect(serialize(loaded)).toBe(serialize(added));
  });
});
