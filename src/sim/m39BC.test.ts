// M39 B (product aging) and C (support as a cost of serving users): m39-living-market.md §B tests 1–6, §C tests 1–7.
// Fixture content (MARKET_DATA plus a small tech tree that unlocks its components) so the numbers are easy to check.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { applyAction } from './actions';
import { createGame } from './create';
import { serviceAlertText, serviceInfo, unfilledSummary, unfilledText } from './capacityExplain';
import { makeContext } from './context';
import { frontierComponents, frontierEraProgress, frontierScore, frontierTable } from './frontier';
import { gameData } from '../data';
import { buildMarketView, poolBreakdown, segmentParams } from './market';
import { designFrontier, previewProduct } from './productSelectors';
import { productService } from './capacityExplain';
import { emaStep, revenueStage } from './products';
import { deserialize, migrateV9, serialize } from './save';
import { developmentSystem } from './systems/development';
import {
  MARKET_DATA,
  liveProduct as live,
  marketGame as base,
  productById as prod,
  runMarket as mkt,
  segEra,
  withCompany,
} from './test-utils';
import type { Balance, Component, GameData, GameState, Segment, TechNode } from './types';

const K = BALANCE.market;
const P = BALANCE.products;
const W = BALANCE.time.weeksPerYear;

/** BALANCE with B and C set as asked; awareness and freshness frozen unless `live` is set. */
function bal(o: { frac?: number; stage?: boolean; service?: boolean; over?: number; frozen?: boolean; shareInHouse?: boolean } = {}): Balance {
  const frozen = o.frozen ?? true;
  return {
    ...BALANCE,
    market: {
      ...BALANCE.market,
      ...(frozen ? { awareGain: 0, awareDecay: 0, freshDecay: 0 } : {}),
      frontier: { frac: o.frac ?? 0 },
      service: { ...BALANCE.market.service, enabled: o.service ?? false, over: o.over ?? BALANCE.market.service.over, shareInHouse: o.shareInHouse ?? false },
    },
    products: { ...BALANCE.products, stage: { ...BALANCE.products.stage, enabled: o.stage ?? false } },
  };
}

const node = (id: string, componentId: string): TechNode => ({
  id,
  name: id,
  discipline: 'hardware',
  era: 1,
  type: 'tech',
  baseCost: 10,
  prereqs: { all: [], any: [], era: 1 },
  doctrineGroup: null,
  effects: [{ kind: 'unlockComponent', componentId }],
  moonshot: null,
  starting: false,
  flavor: '',
});

const CPU3: Component = { id: 'cpu3', name: 'CPU3', slot: 'cpu', categories: ['kit'], era: 3, scores: { performance: 10, capability: 5 }, difficulty: 20, unitCost: 100 };
const CPU2B: Component = { id: 'cpu2b', name: 'CPU2B', slot: 'cpu', categories: ['kit'], era: 2, scores: { performance: 6, capability: 3 }, difficulty: 10, unitCost: 100 };

/** One segment ('home') and a tree where n_<comp> unlocks each kit/core component. */
function treeData(): GameData {
  const e = segEra();
  const seg: Segment = { id: 'home', name: 'Home', requiresUnlock: false, eras: [e, e, e, e, e, e] };
  const components = [...MARKET_DATA.components, CPU3, CPU2B];
  return { ...MARKET_DATA, segments: [seg], components, techTree: components.map((c) => node(`n_${c.id}`, c.id)) };
}

/** Era fraction `eraF`; the player owns `owned` nodes and rivals have completed `observed` ones. */
function world(s: GameState, eraF: number, owned: string[], observed: string[]): GameState {
  const era = Math.floor(eraF);
  return {
    ...s,
    world: { ...s.world, era, eraProgress: eraF - era },
    research: {
      ...s.research,
      owned: Object.fromEntries(owned.map((id) => [id, 0])),
      observed: Object.fromEntries(observed.map((id) => [id, 0])),
    },
  };
}

const share = (s: GameState, id: string): number => prod(s, id).last.shareBySegment.home ?? 0;

describe('M39 B1 frontier reference', () => {
  it('(1) frac 0 leaves the market exactly as before, whatever the world has researched', () => {
    const data = treeData();
    const s0 = base(data, [live({ id: 'a' })]);
    const plain = mkt(world(s0, 3.1, ['n_cpu1'], []), 3, data, bal());
    const withFrontier = mkt(world(s0, 3.1, ['n_cpu1'], ['n_cpu3']), 3, data, bal());
    expect(serialize(withFrontier)).toBe(serialize({ ...plain, research: withFrontier.research }));
    // With nothing better on the frontier, frac 0.8 changes nothing either (the solo product is its own F_max).
    const noBetter = mkt(world(s0, 1, ['n_cpu1', 'n_mem1'], []), 3, data, bal({ frac: 0.8 }));
    const off = mkt(world(s0, 1, ['n_cpu1', 'n_mem1'], []), 3, data, bal());
    expect(prod(noBetter, 'a').last).toEqual(prod(off, 'a').last);
    expect(prod(off, 'a').last.featureRel).toBeCloseTo(1, 12);
  });

  it('(2) a solo era-1 product at eraF 3.1 against an observed era-3 part: F_ref = 0.8 × F_front, share falls ≥ 70%', () => {
    const data = treeData();
    const s = world(base(data, [live({ id: 'a' })]), 3.1, ['n_cpu1', 'n_mem1'], ['n_cpu3']);
    const view = buildMarketView(s, data, bal({ frac: 0.8 }));
    const seg = view.segmentById.get('home');
    if (!seg) throw new Error('home');
    const pb = poolBreakdown(view, seg, 'kit', bal({ frac: 0.8 }));
    // F_front = w · cpu3 at full strength (its era is current): 0.4 × 10 + 0.3 × 5.
    expect(pb.fFront).toBeCloseTo(0.4 * 10 + 0.3 * 5, 9);
    expect(pb.fRef).toBeCloseTo(0.8 * pb.fFront, 9);
    expect(pb.fRef).toBeGreaterThan(pb.fMax);
    const off = mkt(s, 1, data, bal());
    const on = mkt(s, 1, data, bal({ frac: 0.8 }));
    expect(share(on, 'a')).toBeLessThanOrEqual(0.3 * share(off, 'a'));
    expect(prod(on, 'a').last.featureRel).toBeCloseTo(pb.fMax / pb.fRef, 9);
  });

  it('(3) the frontier moves only when someone researches, not when the era turns', () => {
    const data = treeData();
    const b = bal({ frac: 0.8 });
    const weights = (seg: Segment, era: number, prog: number) => segmentParams(seg, era, prog, b.market);
    const s = world(base(data, []), 2.98, ['n_cpu1'], ['n_cpu2']);
    const before = frontierTable(s, data, b, weights).get('home')?.get('kit') ?? 0;
    const turned = world(s, 3.0, ['n_cpu1'], ['n_cpu2']);
    const after = frontierTable(turned, data, b, weights).get('home')?.get('kit') ?? 0;
    expect(frontierComponents(turned, data)).toEqual(frontierComponents(s, data));
    expect(after).toBeLessThanOrEqual(before);
    const researched = world(s, 3.0, ['n_cpu1'], ['n_cpu2', 'n_cpu3']);
    expect(frontierTable(researched, data, b, weights).get('home')?.get('kit') ?? 0).toBeGreaterThan(before);
    // A within-step move of the era fraction keeps the table (memo on the rounded era fraction).
    const tiny = world(s, 2.985, ['n_cpu1'], ['n_cpu2']);
    expect(frontierTable(tiny, data, b, weights).get('home')?.get('kit')).toBe(before);
  });

  it('the fast table equals the reference sum (frontierScore) for every pool on the real content', () => {
    const b = bal({ frac: 0.8 });
    const weights = (seg: Segment, era: number, prog: number) => segmentParams(seg, era, prog, b.market);
    const g0 = createGame({ seed: 5, difficulty: 'hard' });
    const observed = Object.fromEntries(gameData.techTree.filter((n) => n.era <= 3).map((n) => [n.id, 0]));
    const s: GameState = { ...g0, world: { ...g0.world, era: 3, eraProgress: 0.37 }, research: { ...g0.research, observed } };
    const table = frontierTable(s, gameData, b, weights);
    const set = frontierComponents(s, gameData);
    const progQ = frontierEraProgress(0.37, b.rivals.dimsEraStep);
    let pools = 0;
    for (const seg of gameData.segments) {
      const w = weights(seg, 3, progQ).featureWeights;
      for (const [catId, v] of table.get(seg.id) ?? []) {
        expect(v).toBe(frontierScore(w, catId, set, 3 + progQ, gameData, b.market));
        if (v > 0) pools += 1;
      }
    }
    expect(pools).toBeGreaterThan(10);
  });
});

describe('M39 B1 designer display (designFrontier)', () => {
  const data = treeData();
  const draft = (componentIds: string[]) => ({
    name: 'Next', categoryId: 'kit', componentIds, qualityTarget: 50, price: 600, businessModel: 'oneTime' as const,
    targetSegmentId: 'home', marketingBudget: 0, platformId: null, devMode: 'normal' as const,
  });
  const quote = (s: GameState, ids: string[], frac: number) => {
    const ctx = makeContext(s, data, bal({ frac }));
    const row = previewProduct(s, draft(ids), ctx).attractiveness.find((a) => a.isTarget);
    if (!row) throw new Error('no target row');
    return { row, a: designFrontier(s, draft(ids), row, ctx) };
  };
  const s = world(base(data, []), 3.1, ['n_cpu1', 'n_mem1'], ['n_cpu3']);

  it('reports the bar the market uses and the better known part per slot', () => {
    const { row, a } = quote(s, ['cpu1', 'mem1'], 0.8);
    expect(a?.front).toBeGreaterThan(0);
    expect(a?.bar).toBeCloseTo(0.8 * (a?.front ?? 0), 9);
    expect(a?.rel).toBeCloseTo(row.parts.featureRel, 12);
    expect(a?.outdated).toBe((a?.rel ?? 1) < P.declineRel);
    const cpu = a?.behind.find((x) => x.slotId === 'cpu');
    expect(cpu).toMatchObject({ bestName: 'CPU3', yoursName: 'CPU1', unlocked: true });
    // A part only a rival has researched reads as not unlocked.
    const locked = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, components: ['cpu1', 'mem1'] } } };
    expect(quote(locked, ['cpu1', 'mem1'], 0.8).a?.behind.find((x) => x.slotId === 'cpu')?.unlocked).toBe(false);
  });

  it('is absent with the frontier off, and a current design is not behind on that slot', () => {
    expect(quote(s, ['cpu1', 'mem1'], 0).a).toBeNull();
    expect(quote(s, ['cpu3', 'mem1'], 0.8).a?.behind.some((x) => x.slotId === 'cpu')).toBe(false);
  });
});

describe('M39 B2 lifecycle by revenue', () => {
  /** The stage after `weeks` of revenue r_t = r0 × (1 + g)^t, EMAs seeded at r0. */
  function stageAfter(g: number, weeks: number): string {
    let r = 1000;
    let fast = r;
    let slow = r;
    for (let t = 0; t < weeks; t++) {
      r *= 1 + g;
      fast = emaStep(fast, r, P.stage.fastA);
      slow = emaStep(slow, r, P.stage.slowA);
    }
    return revenueStage(0, 100, fast, slow, P);
  }

  it('(4) +1%/wk for 30 weeks → growth; flat → maturity; −1%/wk → decline', () => {
    expect(stageAfter(0.01, 30)).toBe('growth');
    expect(stageAfter(0, 30)).toBe('maturity');
    expect(stageAfter(-0.01, 30)).toBe('decline');
    expect(revenueStage(95, 100, 0, 0, P)).toBe('launch');
    expect(revenueStage(0, 100, 0, 0, P)).toBe('maturity');
  });

  it('(4) freshness 0.1 with rising revenue is not decline (it was under the old rule)', () => {
    const data = treeData();
    const s = base(data, [live({ id: 'a', freshness: 0.1, revFast: 1e9, revSlow: 1e3 })]);
    expect(prod(mkt(s, 1, data, bal()), 'a').stage).toBe('decline');
    expect(prod(mkt(s, 1, data, bal({ stage: true })), 'a').stage).toBe('growth');
  });
});

describe('M39 B3 milk and remaster', () => {
  const data = treeData();
  const ctxOf = (s: GameState, b: Balance = BALANCE) => makeContext(s, data, b);

  it('(5) milk: marketing 0, updates refused, no maintenance debt, churn × churnMult and freshness × freshMult', () => {
    const s0 = base(data, [live({ id: 'a', marketingBudget: 500, users: 0, devRequired: 1000 })]);
    const r = applyAction(s0, { type: 'setMilk', productId: 'a', on: true }, ctxOf(s0));
    expect(r.error).toBeNull();
    const milked = prod(r.state, 'a');
    expect(milked.milk).toBe(true);
    expect(milked.marketingBudget).toBe(0);
    const upd = applyAction(r.state, { type: 'releaseUpdate', productId: 'a' }, ctxOf(r.state));
    expect(upd.error).toMatch(/milked/);
    expect(upd.state).toBe(r.state);
    expect(applyAction(r.state, { type: 'setMarketing', productId: 'a', budget: 10 }, ctxOf(r.state)).error).toMatch(/milked/);
    // Maintenance debt: none while milked.
    const debt0 = r.state.company.techDebt;
    expect(developmentSystem(r.state, ctxOf(r.state)).company.techDebt).toBe(debt0);
    expect(developmentSystem(s0, ctxOf(s0)).company.techDebt).toBeCloseTo(s0.company.techDebt + 1000 * P.maintDebtFrac, 9);
    // Churn: a subscription stock far above what is wanted shrinks churnMult × faster.
    const sub = (milk: boolean): GameState =>
      base(data, [live({ id: 's', categoryId: 'svc', componentIds: ['core1'], price: 20, businessModel: 'subscription', users: 1e9, awareness: 0.001, milk })]);
    const b = bal({ frozen: false });
    const lost = (milk: boolean): number => 1e9 - prod(mkt(sub(milk), 1, data, b), 's').users;
    expect(lost(true) / lost(false)).toBeCloseTo(P.milk.churnMult, 3);
    const fresh = (milk: boolean): number => prod(mkt(sub(milk), 1, data, b), 's').freshness;
    expect(1 - fresh(true)).toBeCloseTo(K.freshDecay * P.milk.freshMult, 12);
    // Off again: updates stay refused for exitWeeks.
    const off = applyAction(r.state, { type: 'setMilk', productId: 'a', on: false }, ctxOf(r.state));
    expect(prod(off.state, 'a').milkExitUntil).toBe(off.state.tick + P.milk.exitWeeks);
    expect(applyAction(off.state, { type: 'releaseUpdate', productId: 'a' }, ctxOf(off.state)).error).toMatch(/resume/);
  });

  it('(6) remaster keeps users and awareness, caps quality at the target, version x.5; refused without newer parts', () => {
    const p0 = live({ id: 'a', users: 1234, awareness: 0.42, installedBase: 777, quality: 70, qualityTarget: 60, freshness: 0.3 });
    const s0 = { ...base(data, [p0]), tick: 10 };
    const same = applyAction(s0, { type: 'remaster', productId: 'a', componentIds: ['cpu1', 'mem1'] }, ctxOf(s0));
    expect(same.error).toBe('No newer components.');
    expect(same.state).toBe(s0);
    const r = applyAction(s0, { type: 'remaster', productId: 'a', componentIds: ['cpu3', 'mem1'] }, ctxOf(s0));
    expect(r.error).toBeNull();
    const u = prod(r.state, 'a').update;
    expect(u?.remaster).toEqual(['cpu3', 'mem1']);
    // Work: full dev points of the new build × workFrac (kit baseDP 20 at era 1; cpu3 era 3, mem1 era 1).
    const full = (20 * (P.devEraMult[0] as number) + 20 * (P.devEraMult[2] as number) + 4 * (P.devEraMult[0] as number)) * (P.qualityCostBase + 60 / P.qualityTargetMax);
    expect(u?.required).toBeCloseTo(full * P.remaster.workFrac, 9);
    // Finish it: progress at the requirement, then one development step.
    const ready: GameState = { ...r.state, products: r.state.products.map((p) => (p.update ? { ...p, update: { ...p.update, progress: p.update.required } } : p)) };
    const done = prod(developmentSystem(ready, ctxOf(ready)), 'a');
    expect(done.update).toBeNull();
    expect(done.componentIds).toEqual(['cpu3', 'mem1']);
    expect(done.users).toBe(1234);
    expect(done.awareness).toBe(0.42);
    expect(done.installedBase).toBe(777);
    expect(done.freshness).toBe(1);
    expect(done.quality).toBe(60);
    expect(done.version).toEqual({ major: 1, minor: P.remaster.versionMinor });
  });

  it('(6) a remaster leaves debtMult × the tech debt of the same work as an update', () => {
    const p0 = live({ id: 'a' });
    const s0 = withCompany(base(data, [p0]), { dpByProduct: { a: 50 }, techDebt: 0 });
    const upd: GameState = { ...s0, products: [{ ...p0, update: { required: 1e9, progress: 0, portTo: null, remaster: null } }] };
    const rem: GameState = { ...s0, products: [{ ...p0, update: { required: 1e9, progress: 0, portTo: null, remaster: ['cpu3', 'mem1'] } }] };
    const d1 = developmentSystem(upd, ctxOf(upd)).company.techDebt - s0.company.techDebt - p0.devRequired * P.maintDebtFrac;
    const d2 = developmentSystem(rem, ctxOf(rem)).company.techDebt - s0.company.techDebt - p0.devRequired * P.maintDebtFrac;
    expect(d1).toBeGreaterThan(0);
    expect(d2).toBeCloseTo(d1 * P.remaster.debtMult, 9);
  });
});

describe('M39 C support as a cost of serving users', () => {
  const data = treeData();
  /** A subscription service with `users`, support staff output `support` (founderCap on top), awareness tiny. */
  function svcGame(users: number, support: number, price = 20, awareness = 0.001): GameState {
    const s = base(data, [live({ id: 's', categoryId: 'svc', componentIds: ['core1'], price, businessModel: 'subscription', users, awareness })]);
    return withCompany(s, { functions: { ...s.company.functions, support } });
  }
  const capIn = (support: number): number => (K.founderCap + support) * (K.capPerOut[0] as number) * K.channelMult.support;
  const lref = (users: number): number => (users * 20) / W;

  it('(1) enabled false: support gates fill as before (fill = cap / load) and costs fulfillCost.support', () => {
    const users = 4e5;
    const s = mkt(svcGame(users, 0.5, 20, 0.3), 1, data, bal({ service: false }));
    const p = prod(s, 's');
    const c = s.market.capacity.support;
    expect(c.fill).toBeCloseTo(Math.min(1, c.cap / c.load), 12);
    expect(p.last.fill).toBeLessThan(1);
    expect(p.last.cogs).toBeCloseTo(p.last.revenue * K.fulfillCost.support, 6);
    expect(c.outsourced).toBe(0);
  });

  it('(2) capIn ≥ L_ref → o = 0, cost = base × revenue', () => {
    const users = 1000;
    expect(capIn(10)).toBeGreaterThan(lref(users));
    const s = mkt(svcGame(users, 10), 1, data, bal({ service: true }));
    const p = prod(s, 's');
    expect(s.market.capacity.support.outsourced).toBe(0);
    expect(p.last.cogs).toBeCloseTo(K.service.base * p.last.revenue, 9);
  });

  it('(3) capIn = 0.25 L_ref → o = 0.75; cost and churn match the formula to 1e-9', () => {
    const support = 0.5;
    const users = (4 * capIn(support) * W) / 20;
    const s0 = svcGame(users, support);
    const s = mkt(s0, 1, data, bal({ service: true }));
    const p = prod(s, 's');
    const c = s.market.capacity.support;
    expect(c.load).toBeCloseTo(lref(users), 6);
    expect(c.outsourced).toBeCloseTo(0.75, 12);
    expect(p.last.fill).toBe(1);
    const want = (p.last.demand / (20 / W)) * 1;
    const expectUsers = users + (want - users) * K.churnRate * (1 + K.service.churnK * 0.75);
    expect(Math.abs(p.users / expectUsers - 1)).toBeLessThan(1e-9);
    const expectCost = K.service.base * p.last.revenue + K.service.over * 0.75 * lref(users);
    expect(Math.abs(p.last.cogs / expectCost - 1)).toBeLessThan(1e-9);
    expect(c.outsourcedCost).toBeCloseTo(K.service.over * 0.75 * lref(users), 6);
    // serviceOverflowCost scales the outsourced part (the dear-outsourcing twist).
    const dear = { ...s0, research: { ...s0.research, modifiers: { ...s0.research.modifiers, serviceOverflowCost: 1.6 } } };
    expect(mkt(dear, 1, data, bal({ service: true })).market.capacity.support.outsourcedCost).toBeCloseTo(1.6 * (c.outsourcedCost ?? 0), 6);
  });

  it('shareInHouse: only the in-house share (1 − o) of a served product counts toward shares and hosted revenue; revenue is unchanged', () => {
    const support = 0.5;
    const users = (4 * capIn(support) * W) / 20;
    const s0 = svcGame(users, support);
    const all = mkt(s0, 1, data, bal({ service: true }));
    const inHouse = mkt(s0, 1, data, bal({ service: true, shareInHouse: true }));
    expect(prod(inHouse, 's').last.revenue).toBe(prod(all, 's').last.revenue);
    expect(inHouse.market.capacity.support.outsourced).toBeCloseTo(0.75, 12);
    // The revenue the share and Legacy terms read (market.revenueAll; the player is alone in this pool) is the in-house 25%.
    expect(all.market.revenueAll).toBeCloseTo(prod(all, 's').last.revenue, 6);
    expect(inHouse.market.revenueAll).toBeCloseTo(0.25 * prod(all, 's').last.revenue, 6);
  });

  it('productService splits one product\'s booked cogs into base and outsourced (display)', () => {
    const support = 0.5;
    const users = (4 * capIn(support) * W) / 20;
    const b = bal({ service: true });
    const s = mkt(svcGame(users, support), 1, data, b);
    const p = prod(s, 's');
    const split = productService(s, 's', data, b);
    expect(split?.base).toBeCloseTo(K.service.base * p.last.revenue, 9);
    expect(split?.outsourced).toBeCloseTo(K.service.over * 0.75 * lref(users), 6);
    expect((split?.base ?? 0) + (split?.outsourced ?? 0) + (split?.fees ?? 0)).toBeCloseTo(p.last.cogs, 6);
    expect(split?.covered).toBeCloseTo(0.25, 12);
    expect(productService(s, 's', data, bal({ service: false }))).toBeNull();
    expect(productService(svcGame(users, support), 's', data, b)).toBeNull();
  });

  it('(4) doubling the price above ref: fewer users, less load, a lower service cost per $ of revenue', () => {
    const run = (price: number): GameState => {
      let s = svcGame(0, 0, price, 0.3);
      s = mkt(s, 200, data, bal({ service: true }));
      return s;
    };
    const at = run(20);
    const dbl = run(40);
    const costPer = (s: GameState): number => prod(s, 's').last.cogs / prod(s, 's').last.revenue;
    expect(prod(dbl, 's').users).toBeLessThan(prod(at, 's').users);
    expect(dbl.market.capacity.support.load).toBeLessThan(at.market.capacity.support.load);
    expect(costPer(dbl)).toBeLessThan(costPer(at));
  });

  it('(5) a compute shortfall of 0.4 still caps fill at 0.6', () => {
    const s0 = withCompany(svcGame(0, 0, 20, 0.3), {});
    const short = withCompany(s0, { compute: { ...s0.company.compute, demand: 1000, shortfall: 400 } });
    const s = mkt(short, 1, data, bal({ service: true }));
    expect(prod(s, 's').last.fill).toBeLessThanOrEqual(0.6 + 1e-12);
  });

  it('(6) the save migration retires the support contract; setContract(support) errors with state unchanged', () => {
    const s0 = svcGame(1000, 1);
    const withContract = withCompany(s0, { contracts: { ...s0.company.contracts, support: { target: 5000, cap: 3000 } } });
    const raw = JSON.parse(serialize(withContract)) as Record<string, unknown>;
    const migrated = migrateV9(raw) as unknown as GameState;
    expect(migrated.company.contracts.support).toEqual({ target: 0, cap: 0 });
    expect(migrated.company.contracts.ops).toEqual(withContract.company.contracts.ops);
    const ctx = makeContext(s0, data, bal({ service: true }));
    const late = { ...s0, world: { ...s0.world, era: 3 } };
    const r = applyAction(late, { type: 'setContract', channel: 'support', target: 1000 }, ctx);
    expect(r.error).toBe('Support is outsourced automatically.');
    expect(r.state).toBe(late);
  });

  it('(7) the reputation drain reads o (stockoutRep × (o − tolerance))', () => {
    const support = 0.5;
    const users = (4 * capIn(support) * W) / 20;
    const s0 = svcGame(users, support);
    const s = mkt(s0, 1, data, bal({ service: true }));
    const drain = s0.company.reputation.consumer - s.company.reputation.consumer;
    expect(drain).toBeCloseTo(K.stockoutRep * (0.75 - K.stockoutTolerance), 12);
    // Fully in-house: no drain.
    const covered = mkt(svcGame(1000, 10), 1, data, bal({ service: true }));
    expect(covered.company.reputation.consumer).toBe(s0.company.reputation.consumer);
  });

  it('the service row says what the team covers, what outsourcing costs and what hires save (≤ 20 words)', () => {
    const support = 0.5;
    const users = (4 * capIn(support) * W) / 20;
    const s = mkt(svcGame(users, support), 1, data, bal({ service: true }));
    const info = serviceInfo(s, bal({ service: true }));
    expect(info?.covered).toBeCloseTo(0.25, 12);
    const text = serviceAlertText(info as NonNullable<typeof info>) ?? '';
    expect(text).toMatch(/^Support: your team covers 25% of users; outsourcing the rest costs \$[\d.,]+[kMB]?\/wk\./);
    expect(text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length).toBeLessThanOrEqual(20);
    expect(serviceInfo(s, bal({ service: false }))).toBeNull();
  });

  it('unfilled demand is stated in units and users, not just dollars', () => {
    const s = mkt(svcGame(4e5, 0.5, 20, 0.3), 1, data, bal({ service: false }));
    const u = unfilledSummary(s, 'support', data);
    expect(u.users).toBeGreaterThan(0);
    expect(unfilledText(u, (n) => `$${String(Math.round(n))}`)).toMatch(/^[\d,]+ users \(\$\d+\/wk\)$/);
  });
});

describe('M39 B/C save v10', () => {
  it('a v9 save loads with revenue EMAs seeded from last week, no milk and the support contract retired', () => {
    const data = treeData();
    const s = base(data, [live({ id: 'a', last: { ...live({ id: 'x' }).last, revenue: 500, feeRevenue: 20 } })]);
    const raw = JSON.parse(serialize(s)) as Record<string, unknown>;
    const products = (raw.products as Record<string, unknown>[]).map((p) => {
      const { revFast: _f, revSlow: _s, milk: _m, milkExitUntil: _u, ...rest } = p;
      return rest;
    });
    const loaded = deserialize(JSON.stringify({ ...raw, version: 9, products }), data);
    const p = prod(loaded, 'a');
    expect(p.revFast).toBe(520);
    expect(p.revSlow).toBe(520);
    expect(p.milk).toBe(false);
    expect(p.milkExitUntil).toBe(0);
    expect(loaded.company.contracts.support).toEqual({ target: 0, cap: 0 });
  });
});
