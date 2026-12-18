// Direct tests of the load-time defaults merge (src/sim/saveDefaults.ts).
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { createGame, deserialize, serialize } from './index';
import { neutralModifiers } from './modifiers';
import { applySaveDefaults, mergeDefaults } from './saveDefaults';
import { TEST_DATA, assertPlainJson, makeEmployee, withCompany } from './test-utils';
import { DISCIPLINES } from './types';
import type { GameData, GameState, TechNode } from './types';

const RICH = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e10 } };

function rawSave(state: GameState): Record<string, Record<string, unknown>> {
  return JSON.parse(serialize(state)) as Record<string, Record<string, unknown>>;
}

describe('mergeDefaults', () => {
  it('keeps values of the right JSON type, replaces missing or mistyped ones, keeps extra keys', () => {
    const def = { n: 1, s: 'x', b: false, arr: [1], obj: { a: 0 }, nul: null };
    expect(mergeDefaults({ n: 5, s: 'y', b: true, arr: [], obj: { a: 2, extra: 3 }, nul: 7, more: 'kept' }, def)).toEqual({
      n: 5,
      s: 'y',
      b: true,
      arr: [],
      obj: { a: 2, extra: 3 },
      nul: 7,
      more: 'kept',
    });
    expect(mergeDefaults({ n: 'five', s: 3, b: 'yes', arr: {}, obj: [], nul: undefined }, def)).toEqual({
      n: 1,
      s: 'x',
      b: false,
      arr: [1],
      obj: { a: 0 },
      nul: null,
    });
    expect(mergeDefaults({ n: Number.NaN }, { n: 2 })).toEqual({ n: 2 });
    expect(mergeDefaults(undefined, def)).toEqual(def);
    // Defaults are copied, never shared with the default table.
    const out = mergeDefaults(undefined, def) as { arr: number[] };
    out.arr.push(9);
    expect(def.arr).toEqual([1]);
  });
});

describe('applySaveDefaults', () => {
  const base = withCompany(createGame({ seed: 4, difficulty: 'normal' }, TEST_DATA, RICH), {
    staff: [makeEmployee({ id: 'emp-1', isFounder: true, salary: 0 }), makeEmployee({ id: 'emp-2', role: 'engineer' })],
  });

  it('a pre-M15-E save without victory.ecosystemEma loads it as 0 (no NaN in Legacy progress)', () => {
    const raw = rawSave(base);
    delete (raw.victory as Record<string, unknown>).ecosystemEma;
    const out = applySaveDefaults(raw) as unknown as GameState;
    expect(out.victory.ecosystemEma).toBe(0);
    expect(Number.isFinite(out.victory.progress.legacy)).toBe(true);
  });

  it('a pre-M20 save without victory.deviceShareEma loads it as 0 (no NaN in Legacy progress)', () => {
    const raw = rawSave(base);
    delete (raw.victory as Record<string, unknown>).deviceShareEma;
    const out = applySaveDefaults(raw) as unknown as GameState;
    expect(out.victory.deviceShareEma).toBe(0);
    expect(Number.isFinite(out.victory.progress.legacy)).toBe(true);
  });

  it('a dropped research slice becomes neutral defaults (no NaN, neutral modifiers, empty unlocks)', () => {
    const raw = rawSave(base);
    delete raw.research;
    const out = applySaveDefaults(raw) as unknown as GameState;
    assertPlainJson(out);
    expect(out.research.modifiers).toEqual(neutralModifiers());
    expect(out.research.unlocked).toEqual({ components: [], categories: [], businessModels: [], segments: [], features: [] });
    expect(out.research.banks).toEqual({ hardware: 0, software: 0, networking: 0, data: 0, design: 0 });
    expect(out.research).toMatchObject({ purchasedCount: 0, queue: [], computeDemand: 0, lastBreakthrough: null });
  });

  it('a dropped company.rpRate (and a partial rpBreakdown entry) fill per discipline with zeros', () => {
    const raw = rawSave(base);
    delete raw.company?.rpRate;
    (raw.company?.rpBreakdown as Record<string, Record<string, unknown>>).data = { team: 3 };
    const out = applySaveDefaults(raw) as unknown as GameState;
    assertPlainJson(out);
    for (const d of DISCIPLINES) expect(out.company.rpRate[d]).toBe(0);
    expect(out.company.rpBreakdown.data).toEqual({ team: 3, passive: 0, modMult: 1, dataMult: 1, computeMult: 1, contract: 0, total: 0 });
  });

  it('dropped or mistyped employee fields get neutral defaults; the rest of the employee is kept', () => {
    const raw = rawSave(base);
    const staff = raw.company?.staff as Record<string, unknown>[];
    const emp = staff[1] as Record<string, unknown>;
    delete emp.skill;
    delete emp.assignment;
    emp.morale = 'high';
    emp.crunch = 1;
    emp.salary = null;
    const out = applySaveDefaults(raw) as unknown as GameState;
    assertPlainJson(out);
    const e = out.company.staff[1];
    expect(e).toMatchObject({ id: 'emp-2', role: 'engineer', skill: 50, morale: 50, crunch: false, salary: 0 });
    expect(e?.assignment).toEqual({ kind: 'company' });
    expect(out.company.staff[0]).toEqual(base.company.staff[0]);
  });

  it('mistyped company values fall back to defaults; a complete save is unchanged', () => {
    const raw = rawSave(base);
    if (raw.company) {
      raw.company.cash = '1e6';
      raw.company.reputation = [1, 2, 3];
    }
    const out = applySaveDefaults(raw) as unknown as GameState;
    expect(out.company.cash).toBe(0);
    expect(out.company.reputation).toEqual({ consumer: 0, enterprise: 0, investor: 0 });
    expect(applySaveDefaults(rawSave(base))).toEqual(rawSave(base));
  });
});

describe('load path recomputes the research cache', () => {
  const node: TechNode = {
    id: 'speedy',
    name: 'Speedy',
    discipline: 'software',
    era: 1,
    type: 'process',
    baseCost: 20,
    prereqs: { all: [], any: [], era: 1 },
    doctrineGroup: null,
    effects: [
      { kind: 'modifier', key: 'devSpeed', op: 'mul', value: 1.2 },
      { kind: 'unlockFeature', feature: 'rentCompute' },
    ],
    moonshot: null,
    starting: false,
    flavor: '',
  };
  const data: GameData = { ...TEST_DATA, techTree: [node] };

  it('modifiers and unlocks follow owned nodes even when the saved cache was dropped', () => {
    const s0 = createGame({ seed: 1, difficulty: 'normal' }, data, RICH);
    const owned = { ...s0, research: { ...s0.research, owned: { speedy: 3 }, purchasedCount: 1 } };
    const raw = rawSave(owned);
    delete raw.research?.modifiers;
    delete raw.research?.unlocked;
    const loaded = deserialize(JSON.stringify(raw), data);
    expect(loaded.research.modifiers.devSpeed).toBeCloseTo(1.2, 12);
    expect(loaded.research.unlocked.features).toEqual(['rentCompute']);
  });
});
