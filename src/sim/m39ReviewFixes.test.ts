// Regressions from the code review of M39 chunk 3 (m39-living-market.md §B, §C): under market.service support never
// turns demand away, new products seed their revenue averages, the estimator follows Milk, a remaster needs a newer
// part in a required slot, unit economics count the outsourced service and the stalled-build line stays short.
import { describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../data/balance';
import { gameData } from '../data';
import { applyAction } from './actions';
import { capacityImbalance, channelGatesDemand, fulfillmentRate, tightestChannel } from './capacityExplain';
import { makeContext } from './context';
import { createGame } from './create';
import { projectRevenue } from './demandEstimate';
import { launchImpact } from './launchImpact';
import { buildMarketView } from './market';
import { capacityUtilization } from './productSelectors';
import { stalledBuildText } from './productExplain';
import type { StalledBuild } from './productExplain';
import { emptyMarketResult } from './products';
import { companyTeamImpact } from './staffImpact';
import {
  MARKET_DATA,
  liveProduct as live,
  makeEmployee,
  makeProduct,
  marketGame as base,
  productById as prod,
  runMarket as mkt,
  withCompany,
} from './test-utils';
import type { Balance, Channel, ChannelCapacity, Component, GameData, GameState } from './types';

const K = BALANCE.market;
const P = BALANCE.products;
const W = BALANCE.time.weeksPerYear;
const words = (t: string): number => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

const GATED: Balance = { ...BALANCE, market: { ...K, service: { ...K.service, enabled: false } } };

const ch = (cap: number, load: number): ChannelCapacity => ({ cap, inHouse: cap, contract: 0, limit: 0, fee: 0, load, fill: Math.min(1, cap / Math.max(1, load)) });
/** Support under market.service: in-house `cap`, L_ref `load`, never a fill cap. */
const served = (cap: number, load: number): ChannelCapacity => ({ ...ch(cap, load), fill: 1, outsourced: Math.max(0, 1 - cap / load) });
const capacity = (s: GameState, patch: Partial<Record<Channel, ChannelCapacity>>): GameState => ({
  ...s,
  market: { ...s.market, capacity: { ...s.market.capacity, ...patch } },
});

/** A subscription category of the real content (it sells through support). */
const SUB = gameData.categories.find((c) => c.kind === 'software' && c.businessModels.includes('subscription'));

describe('review 1: company team impact under market.service', () => {
  function supportCompany(): GameState {
    if (!SUB) throw new Error('no subscription category');
    const g = createGame({ seed: 6, difficulty: 'normal' });
    const staff = [
      ...['m1', 'm2', 'm3'].map((id) => makeEmployee({ id, role: 'manager' })),
      ...Array.from({ length: 30 }, (_, i) => makeEmployee({ id: `s${String(i)}`, role: 'support' })),
    ];
    const p = makeProduct({ id: 's', categoryId: SUB.id, businessModel: 'subscription', stage: 'maturity', last: { ...emptyMarketResult(), demand: 300_000, revenue: 300_000, fill: 1 } });
    const s = withCompany(g, { staff: [...g.company.staff, ...staff], functions: { ...g.company.functions, support: 30 } });
    return capacity({ ...s, products: [p] }, { support: served(1000, 300_000) });
  }

  it('support never loses fill, so moving coordinators puts no support revenue at risk', () => {
    const imp = companyTeamImpact(supportCompany(), ['m1', 'm2', 'm3']);
    expect(imp.channels.find((c) => c.channel === 'support')).toMatchObject({ fillBefore: 1, fillAfter: 1 });
    expect(imp.revenueAtRisk).toBe(0);
  });

  it('with the service knob off, support is a gate again', () => {
    const s = supportCompany();
    const imp = companyTeamImpact(capacity(s, { support: ch(1e9, 1e9) }), ['m1', 'm2', 'm3'], { data: gameData, balance: GATED, diff: makeContext(s, gameData, GATED).diff });
    expect(imp.revenueAtRisk).toBeGreaterThan(0);
  });
});

describe('review 2: support over capacity turns nobody away', () => {
  const g = createGame({ seed: 6, difficulty: 'normal' });
  const staff = ['o0', 'o1', 'o2', 'o3'].map((id) => makeEmployee({ id, role: 'ops' }));
  const s = withCompany(g, { staff: [...g.company.staff, ...staff] });

  it('the wrong-roles warning ignores support as a short channel', () => {
    const only = capacity(s, { ops: ch(1000, 200), sales: ch(1000, 900), support: served(100, 5000) });
    expect(capacityImbalance(only)).toBeNull();
    const both = capacityImbalance(capacity(s, { ops: ch(1000, 200), sales: ch(100, 400), support: served(100, 5000) }));
    expect(both?.short.map((x) => x.channel)).toEqual(['sales']);
    expect(both?.text).not.toMatch(/support/);
    // The knob off: support is short again.
    expect(capacityImbalance(only, GATED)?.short.map((x) => x.channel)).toEqual(['support']);
  });

  it('no launch warning, gating channel or tightest channel for support', () => {
    if (!SUB) throw new Error('no subscription category');
    const full = capacity(s, { ops: ch(1000, 500), sales: ch(1000, 100), support: served(100, 5000) });
    expect(launchImpact(full, SUB.id, 'subscription', 10_000)).toBeNull();
    expect(launchImpact(full, SUB.id, 'subscription', 10_000, null, gameData, GATED)).not.toBeNull();
    expect(channelGatesDemand('support')).toBe(false);
    expect(channelGatesDemand('support', GATED)).toBe(true);
    expect(channelGatesDemand('ops')).toBe(true);
    expect(tightestChannel(capacityUtilization(full))).toBe('ops');
    expect(tightestChannel(capacityUtilization(full), GATED)).toBe('support');
  });
});

describe('review 3: a new product seeds its revenue averages with its first live week', () => {
  const fresh = (s: GameState): GameState => ({
    ...s,
    products: s.products.map((p) => ({ ...p, launchedTick: s.tick, stage: 'launch' as const, revFast: 0, revSlow: 0 })),
  });

  it('a launch whose revenue falls reads decline after the launch weeks, not growth', () => {
    const s0 = fresh(base(MARKET_DATA, [live({ id: 'a', awareness: 1 })]));
    const first = prod(mkt(s0, 1), 'a');
    const rev0 = first.last.revenue + first.last.feeRevenue;
    expect(rev0).toBeGreaterThan(0);
    expect(first.revFast).toBe(rev0);
    expect(first.revSlow).toBe(rev0);
    const later = prod(mkt(s0, P.launchWeeks + 20), 'a');
    expect(later.last.revenue).toBeLessThan(rev0);
    expect(later.stage).toBe('decline');
  });
});

describe('review 6: the estimator follows Milk', () => {
  /** MARKET_DATA with a subscription service far above what buyers want, so the week is all churn. */
  const stock = (milk: boolean): GameState =>
    base(MARKET_DATA, [live({ id: 's', categoryId: 'svc', componentIds: ['core1'], price: 20, businessModel: 'subscription', users: 1e9, awareness: 0.001, milk })]);

  it('freshness × milk.freshMult and churn × milk.churnMult, as the market step does', () => {
    for (const milk of [false, true]) {
      const s = stock(milk);
      const view = buildMarketView(s, MARKET_DATA, BALANCE);
      const e = view.byId.get('s');
      if (!e) throw new Error('s');
      const est = projectRevenue(view, e, BALANCE, {})[0];
      const sim = prod(mkt(s, 1), 's');
      expect(est?.users).toBeCloseTo(sim.users, 0);
      expect(1e9 - (est?.users ?? 0)).toBeGreaterThan(0);
    }
  });

  it('a milked rival in the pool loses freshness faster in the projection too', () => {
    const two = (milk: boolean): GameState => base(MARKET_DATA, [live({ id: 'a' }), live({ id: 'b', milk })]);
    const share = (milk: boolean): number => {
      const view = buildMarketView(two(milk), MARKET_DATA, BALANCE);
      const e = view.byId.get('a');
      if (!e) throw new Error('a');
      return projectRevenue(view, e, BALANCE, { weeks: 52 })[51]?.targetShare ?? 0;
    };
    expect(share(true)).toBeGreaterThan(share(false));
  });
});

describe('review 7: a remaster needs a newer part in a required slot', () => {
  const EXTRA: Component = { id: 'fx1', name: 'FX1', slot: 'fx', categories: ['kit'], era: 1, scores: { performance: 1 }, difficulty: 1, unitCost: 1 };
  const data: GameData = {
    ...MARKET_DATA,
    components: [...MARKET_DATA.components, EXTRA],
    categories: MARKET_DATA.categories.map((c) => (c.id === 'kit' ? { ...c, slots: [...c.slots, { id: 'fx', name: 'Extra', required: false }] } : c)),
  };

  it('an era-1 part added to an empty optional slot does not reset freshness', () => {
    const s0 = base(data, [live({ id: 'a', freshness: 0.3 })]);
    const s: GameState = { ...s0, research: { ...s0.research, unlocked: { ...s0.research.unlocked, components: [...s0.research.unlocked.components, 'fx1'] } } };
    const r = applyAction(s, { type: 'remaster', productId: 'a', componentIds: ['cpu1', 'mem1', 'fx1'] }, makeContext(s, data, BALANCE));
    expect(r.error).toBe('No newer components.');
    expect(r.state).toBe(s);
  });
});

describe('review 5: fulfilment per sale includes the outsourced service', () => {
  const s0 = base(MARKET_DATA, [
    live({ id: 's', categoryId: 'svc', componentIds: ['core1'], price: 20, businessModel: 'subscription', users: 1e5 }),
    live({ id: 'k' }),
  ]);

  it('support: (base + over × outsourced × ref revenue / revenue at this price), matching the market step', () => {
    const s = mkt(withCompany(s0, { functions: { ...s0.company.functions, support: 0 } }), 1);
    const o = s.market.capacity.support.outsourced ?? 0;
    expect(o).toBeGreaterThan(0.5);
    const at = fulfillmentRate(s, 's', MARKET_DATA);
    expect(at.service).toBe(true);
    expect(at.rate).toBeCloseTo(K.service.base + K.service.over * o, 9);
    // The sim's own cost per user per week: rate × price / W.
    const p = prod(s, 's');
    const lref = prod(s0, 's').users * (20 / W);
    expect(p.last.cogs).toBeCloseTo(K.service.base * p.last.revenue + K.service.over * o * lref, 6);
    // A higher price earns more per user served: the outsourced share of the price falls.
    expect(fulfillmentRate(s, 's', MARKET_DATA, BALANCE, 40).rate).toBeCloseTo(K.service.base + (K.service.over * o) / 2, 9);
  });

  it('other channels, and support with the knob off, keep the flat channel rate', () => {
    expect(fulfillmentRate(s0, 'k', MARKET_DATA)).toEqual({ rate: K.fulfillCost.ops, service: false });
    expect(fulfillmentRate(s0, 's', MARKET_DATA, GATED)).toEqual({ rate: K.fulfillCost.support, service: false });
  });
});

describe('review 4: the stalled-build line', () => {
  const b = (name: string, building: StalledBuild['building']): StalledBuild => ({ productId: name, name, building, progress: 1 });

  it('stays within the alert word budget with long names, one build or many', () => {
    const name = 'Super Garage Kit 2000';
    for (const list of [[b(name, 'development')], [b(name, 'development'), b(name, 'update')], [b(name, 'update'), b(name, 'port'), b(name, 'update'), b(name, 'port')]]) {
      expect(words(stalledBuildText(list))).toBeLessThanOrEqual(ALERTS.m32.alertMaxWords);
    }
  });
});
