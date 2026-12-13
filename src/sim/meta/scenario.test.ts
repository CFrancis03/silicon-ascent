// progression.md §10.6 (scenario validity) plus the §6.3 build order. Fixture scenarios are derived from the
// real tech tree so prerequisite closure, entrants and product legality are exercised on real content.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { gameData } from '../../data';
import { makeContext } from '../context';
import { createGame } from '../create';
import { contentIndex, designError, isLiveStage } from '../products';
import { deriveResearchCache } from '../research';
import { serialize } from '../save';
import { eraProgressOf } from '../systems/world';
import { runTicks } from '../test-utils';
import { DIFFICULTY_LEVELS } from '../types';
import type { GameData, ScenarioDef, ScenarioProduct, TechNode } from '../types';
import { scenarioErrors } from './scenario';

const W = BALANCE.time.weeksPerYear;
const tickOf = (year: number): number => (year - BALANCE.time.epoch.year) * W;

/** Doctrines (first option per group) and every non-moonshot node of era ≤ maxEra, closed under prerequisites. */
function closure(maxEra: number, scenarioEra: number): { ownedTechs: string[]; doctrines: string[] } {
  const owned = new Set(gameData.techTree.filter((n) => n.starting).map((n) => n.id));
  const groupsTaken = new Set<string>();
  const doctrines: string[] = [];
  const ownedTechs: string[] = [];
  const ok = (n: TechNode): boolean =>
    n.era <= maxEra &&
    n.prereqs.era <= scenarioEra &&
    n.type !== 'moonshot' &&
    n.prereqs.all.every((p) => owned.has(p)) &&
    (n.prereqs.any.length === 0 || n.prereqs.any.some((p) => owned.has(p)));
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of gameData.techTree) {
      if (owned.has(n.id) || !ok(n)) continue;
      if (n.type === 'doctrine') {
        if (n.doctrineGroup === null || groupsTaken.has(n.doctrineGroup)) continue;
        groupsTaken.add(n.doctrineGroup);
        doctrines.push(n.id);
      } else ownedTechs.push(n.id);
      owned.add(n.id);
      grew = true;
    }
  }
  return { ownedTechs, doctrines };
}

function baseScenario(id: string, year: number, era: number): ScenarioDef {
  return {
    id,
    name: id,
    blurb: '',
    startTick: tickOf(year),
    era,
    lpMult: 0.85,
    cash: 60_000,
    officeTier: 2,
    reputation: { consumer: 20, enterprise: 15, investor: 20 },
    techDebt: 45,
    staff: [
      { role: 'engineer', skill: 50, specialty: 'software', count: 4 },
      { role: 'designer', skill: 50, specialty: null, count: 2 },
      { role: 'sales', skill: 50, specialty: null, count: 2 },
      { role: 'ops', skill: 50, specialty: null, count: 1 },
    ],
    ...closure(era - 1, era),
    products: [],
    finance: { founderEquity: 0.52, rounds: ['seed', 'seriesA'], public: false, boardPressure: 55, loanScaled: 10_000 },
    rivals: { required: ['blitzscaler', 'openCollective'], cashMult: 1.2 },
    macro: null,
    rules: [{ key: 'brandConsumer', op: 'add', value: -5, weeks: 26 }],
    unlock: { achievementId: null, lpCost: 60 },
  };
}

/** A legal standalone product for a built start (first unlocked category/model/segment that passes designError). */
function legalProduct(data: GameData, scenario: ScenarioDef): ScenarioProduct {
  const probe = createGame({ seed: 1, difficulty: 'normal', scenarioId: scenario.id }, data);
  const index = contentIndex(data);
  const un = probe.research.unlocked;
  for (const catId of un.categories) {
    const cat = index.categories.get(catId);
    if (!cat || cat.hostCategories.length > 0) continue;
    const comps: string[] = [];
    for (const slot of cat.slots) {
      const c = data.components.find((x) => x.slot === slot.id && x.categories.includes(cat.id) && un.components.includes(x.id));
      if (c) comps.push(c.id);
    }
    for (const model of cat.businessModels) {
      for (const seg of data.segments) {
        const sp: ScenarioProduct = {
          name: 'Legacy Box',
          categoryId: cat.id,
          componentIds: comps,
          quality: 45,
          priceMult: 0.8,
          businessModel: model,
          segmentId: seg.id,
          stage: 'growth',
          devFrac: 0,
          awareness: 0.2,
          installedBaseScaled: 5_000,
          marketingScaled: 200,
          hostIndex: null,
        };
        const design = {
          name: sp.name,
          categoryId: sp.categoryId,
          componentIds: comps,
          qualityTarget: 45,
          price: model === 'ads' ? 0 : (cat.refPrice[scenario.era - 1] ?? 0) * 0.8,
          businessModel: model,
          targetSegmentId: seg.id,
          marketingBudget: 0,
          platformId: null,
          devMode: 'normal' as const,
        };
        if (designError(probe, design, data, BALANCE) === null) return sp;
      }
    }
  }
  throw new Error('test fixture: no legal product');
}

const web = baseScenario('test-web-1995', 1995, 3);
const crash: ScenarioDef = {
  ...baseScenario('test-crash-2001', 2001, 3),
  cash: 400_000,
  macro: { episodeId: 'dotcom', phase: 'recession', weeksLeft: 70 },
  rules: [],
};
const base: GameData = { ...gameData, scenarios: [...gameData.scenarios, web, crash] };
const webWithProducts: ScenarioDef = {
  ...web,
  products: [legalProduct(base, web), { ...legalProduct(base, web), name: 'In Dev', stage: 'development', devFrac: 0.6 }],
};
const data: GameData = { ...gameData, scenarios: [...gameData.scenarios, webWithProducts, crash] };

describe('scenario starts (§6.3, §10.6)', () => {
  it('the fixture scenarios are consistent', () => {
    expect(scenarioErrors(webWithProducts, data, BALANCE)).toEqual([]);
    expect(scenarioErrors(crash, data, BALANCE)).toEqual([]);
    expect(webWithProducts.ownedTechs.length).toBeGreaterThan(10);
  });

  it('every shipped scenario × difficulty builds, plays 26 idle weeks without changing era', () => {
    for (const sc of [...gameData.scenarios, webWithProducts, crash]) {
      for (const difficulty of DIFFICULTY_LEVELS) {
        const s = createGame({ seed: 11, difficulty, scenarioId: sc.id }, data);
        expect(s.tick).toBe(sc.startTick);
        expect(s.world.era).toBe(sc.era);
        const after = runTicks(s, 26, makeContext(s, data));
        expect(after.status).toBe('running');
        expect(after.tick).toBe(sc.startTick + 26);
        expect(after.world.era).toBe(sc.era);
      }
    }
  });

  it('world, research, company, products, finance and rivals match the scenario era', () => {
    const sc = webWithProducts;
    const s = createGame({ seed: 5, difficulty: 'hard', scenarioId: sc.id }, data);
    const E = BALANCE.economy;
    // World.
    expect(s.world.eraHistory.map((h) => h.era)).toEqual([1, 2, 3]);
    expect(s.world.eraHistory[0]?.tick).toBe(0);
    expect(s.world.eraStartTick).toBeLessThanOrEqual(sc.startTick);
    expect(s.world.eraHistory[2]?.tick).toBe(s.world.eraStartTick);
    // Discoveries counted and era progress set at the start (M25 F13), as the world step would.
    expect(s.world.discoveredSig).toBe(Object.keys(s.research.owned).length + Object.keys(s.research.observed).length);
    expect(s.world.eraProgress).toBe(eraProgressOf(s.world, s.tick, data, BALANCE).eraProgress);
    // Research.
    for (const id of [...sc.ownedTechs, ...sc.doctrines]) expect(s.research.owned[id]).toBe(sc.startTick);
    expect(s.research.purchasedCount).toBe(sc.ownedTechs.length + sc.doctrines.length);
    expect(Object.keys(s.research.doctrines).length).toBe(sc.doctrines.length);
    for (const id of sc.doctrines) {
      const n = gameData.techTree.find((x) => x.id === id);
      const group = gameData.doctrineGroups.find((g) => g.id === n?.doctrineGroup);
      for (const sib of group?.options ?? []) if (sib !== id) expect(s.research.locked[sib]).toBe(group?.id);
    }
    // Company: era-3 unit size and wages; staff at the market ask; rules active.
    expect(s.company.unitSize).toBe(E.unitSizeByEra[2]);
    expect(s.company.wageScale).toBeCloseTo((E.wageIndex[2] ?? 0) * (E.unitSizeByEra[2] ?? 0), 12);
    expect(s.company.staff.length).toBe(1 + 4 + 2 + 2 + 1);
    expect(s.company.staff.every((e) => e.hiredTick === sc.startTick)).toBe(true);
    expect(s.company.officeTier).toBe(2);
    expect(s.company.techDebt).toBe(45);
    expect(s.company.cash).toBe(Math.round(60_000 * (E.wageIndex[2] ?? 0) * (E.unitSizeByEra[2] ?? 0)));
    expect(s.events.activeMods).toEqual([
      { eventId: `scenario:${sc.id}`, key: 'brandConsumer', op: 'add', value: -5, untilTick: sc.startTick + 26 },
    ]);
    expect(s.research.modifiers.brandConsumer).toBeCloseTo(deriveResearchCache(s.research.owned, data).modifiers.brandConsumer - 5, 12);
    // Products: one live (launched a year earlier), one in development at 60%.
    const [live, dev] = s.products;
    expect(live && isLiveStage(live.stage)).toBe(true);
    expect(live?.launchedTick).toBe(sc.startTick - BALANCE.meta.scenarioProductAgeWeeks);
    expect(dev?.stage).toBe('development');
    expect(dev?.devProgress).toBeCloseTo(0.6 * (dev?.devRequired ?? 0), 9);
    // Finance.
    expect(s.finance.founderEquity).toBe(0.52);
    expect(s.finance.rounds.map((r) => r.roundId)).toEqual(['seed', 'seriesA']);
    expect(s.finance.stage).toBe('seriesA');
    expect(s.finance.boardPressure).toBe(55);
    expect(s.finance.loans.length).toBe(1);
    expect(s.finance.valuation).toBe(s.finance.valuationParts.fundamental);
    // Rivals: required archetypes present, founded as era-3 entrants with era-appropriate nodes.
    const kinds = s.rivals.map((r) => r.archetype);
    expect(kinds).toContain('blitzscaler');
    expect(kinds).toContain('openCollective');
    const eraOf = new Map(gameData.techTree.map((n) => [n.id, n.era]));
    for (const r of s.rivals) {
      expect(r.foundedTick).toBe(sc.startTick);
      expect(Object.keys(r.owned).length).toBeGreaterThan(gameData.techTree.filter((n) => n.starting).length);
      for (const id in r.owned) expect(eraOf.get(id) ?? 0).toBeLessThanOrEqual(sc.era);
    }
    // Meta.
    expect(s.meta.scenarioId).toBe(sc.id);
    expect(s.meta.lpMult).toBe(sc.lpMult);
    expect(s.meta.startTick).toBe(sc.startTick);
  });

  it('a macro episode start installs the bust and marks the episode done', () => {
    const s = createGame({ seed: 5, difficulty: 'normal', scenarioId: crash.id }, data);
    expect(s.world.macro.phase).toBe('recession');
    expect(s.world.macro.episodeId).toBe('dotcom');
    expect(s.world.macro.weeksLeft).toBe(70);
    expect(s.world.macro.episodesDone).toContain('dotcom');
    expect(s.world.macro.valuation).toBe(BALANCE.world.episodes.dotcom.bust.valuation);
    // Fire-once events forced before 2001 are history.
    for (const e of gameData.events) {
      if (e.trigger.once && e.trigger.forceYear !== null && e.trigger.forceYear < 2001) expect(s.events.fired).toContain(e.id);
    }
  });

  it('a public start has an IPO record at the start tick and plays on', () => {
    const pub: ScenarioDef = { ...webWithProducts, id: 'test-public', cash: 400_000, finance: { ...webWithProducts.finance, public: true, founderEquity: 0.3 } };
    const d: GameData = { ...gameData, scenarios: [pub] };
    const s = createGame({ seed: 3, difficulty: 'normal', scenarioId: pub.id }, d);
    expect(s.finance.stage).toBe('public');
    expect(s.finance.public?.ipoTick).toBe(pub.startTick);
    expect(s.finance.public?.marketCap).toBeGreaterThan(0);
    expect(s.finance.founderEquity).toBe(0.3);
    const after = runTicks(s, 26, makeContext(s, d));
    expect(after.tick).toBe(pub.startTick + 26);
  });

  it('is deterministic for the same seed and scenario', () => {
    const a = createGame({ seed: 21, difficulty: 'hard', scenarioId: webWithProducts.id }, data);
    const b = createGame({ seed: 21, difficulty: 'hard', scenarioId: webWithProducts.id }, data);
    expect(serialize(a)).toBe(serialize(b));
    const ra = runTicks(a, 60, makeContext(a, data));
    const rb = runTicks(b, 60, makeContext(b, data));
    expect(serialize(ra)).toBe(serialize(rb));
  });

  it('inconsistent scenarios make createGame throw', () => {
    const withMutation = (sc: ScenarioDef): GameData => ({ ...gameData, scenarios: [sc] });
    // Remove a prerequisite of an owned node.
    const needy = gameData.techTree.find((n) => webWithProducts.ownedTechs.includes(n.id) && n.prereqs.all.some((p) => webWithProducts.ownedTechs.includes(p)));
    const dropped = needy?.prereqs.all.find((p) => webWithProducts.ownedTechs.includes(p));
    expect(dropped).toBeDefined();
    const broken = { ...webWithProducts, ownedTechs: webWithProducts.ownedTechs.filter((id) => id !== dropped) };
    expect(() => createGame({ seed: 1, difficulty: 'normal', scenarioId: broken.id }, withMutation(broken))).toThrow(/needs/);
    const moonshot = gameData.techTree.find((n) => n.type === 'moonshot');
    const withMoon = { ...web, ownedTechs: [...web.ownedTechs, moonshot?.id ?? ''] };
    expect(scenarioErrors(withMoon, gameData, BALANCE).join()).toMatch(/moonshot/);
    const [d0] = web.doctrines;
    const group = gameData.techTree.find((n) => n.id === d0)?.doctrineGroup;
    const sib = gameData.doctrineGroups.find((g) => g.id === group)?.options.find((o) => o !== d0);
    expect(scenarioErrors({ ...web, doctrines: [...web.doctrines, sib ?? ''] }, gameData, BALANCE).join()).toMatch(/two doctrines/);
    expect(scenarioErrors({ ...web, startTick: web.startTick + 3 }, gameData, BALANCE).join()).toMatch(/startTick/);
    expect(scenarioErrors({ ...web, startTick: tickOf(2003) }, gameData, BALANCE).join()).toMatch(/window/);
    expect(scenarioErrors({ ...web, finance: { ...web.finance, rounds: ['seriesA', 'seed'] } }, gameData, BALANCE).join()).toMatch(/order/);
    expect(scenarioErrors({ ...web, officeTier: 0 }, gameData, BALANCE).join()).toMatch(/fit/);
    const badProduct = { ...webWithProducts, products: [{ ...(webWithProducts.products[0] as ScenarioProduct), componentIds: ['nope'] }] };
    expect(() => createGame({ seed: 1, difficulty: 'normal', scenarioId: badProduct.id }, withMutation(badProduct))).toThrow(/product/);
  });
});
