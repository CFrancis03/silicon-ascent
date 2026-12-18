// M29 fix C (display only): compute clarity, the era cost outlook and per-product compute in margins.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import {
  capacityImbalance,
  computeBundledText,
  designOptions,
  draftRevenueEstimate,
  launchImpact,
  launchImpactText,
  previewProduct,
  quoteState,
  computeStartNote,
  computeTechLabels,
  computeThrottle,
  computeThrottleAdvice,
  createGame,
  eraChangeNote,
  eraCostOutlook,
  productList,
} from './index';
import type { GameState } from './index';
import { makeEmployee, makeProduct } from './test-utils';

const money = (n: number): string => `$${String(Math.round(n))}`;
const hosted = gameData.categories.find((c) => c.computePerKUser > 0 && c.businessModels.includes('subscription'));

function shortState(): GameState {
  const g = createGame({ seed: 6, difficulty: 'normal' });
  const svc = makeProduct({ id: 'svc', name: 'cloud 1', categoryId: hosted?.id ?? '', businessModel: 'subscription', stage: 'growth' });
  const p = { ...svc, last: { ...svc.last, demand: 1000, fill: 0.8, computeDemand: 100 } };
  return {
    ...g,
    world: { ...g.world, era: 5 },
    products: [p],
    market: { ...g.market, capacity: { ...g.market.capacity, ops: { cap: 1e9, inHouse: 1e9, contract: 0, limit: 0, fee: 0, load: 1, fill: 1 }, sales: { cap: 1e9, inHouse: 1e9, contract: 0, limit: 0, fee: 0, load: 1, fill: 1 }, support: { cap: 1e9, inHouse: 1e9, contract: 0, limit: 0, fee: 0, load: 1, fill: 1 } } },
    company: { ...g.company, compute: { ...g.company.compute, rented: 80, demand: 100, shortfall: 20, bundled: 0 }, burn: { ...g.company.burn, compute: 5000 } },
    research: { ...g.research, unlocked: { ...g.research.unlocked, features: [...g.research.unlocked.features, 'rentCompute'] } },
  };
}

describe('D2: compute throttle advice', () => {
  it('names the $ lost and a rent action the rules allow once a compute tech is owned', () => {
    const a = computeThrottleAdvice(shortState(), gameData, BALANCE, money);
    expect(a).not.toBeNull();
    // demand 1000 x (channel fill 1 - compute fill 0.8)
    expect(a?.lostSales).toBeCloseTo(200, 6);
    expect(a?.unitsShort).toBe(20);
    expect(a?.text).toMatch(/Compute is 20% short\. It costs about \$200\/wk in sales\. Rent about 20 more units/);
    expect(a?.products[0]?.name).toBe('cloud 1');
  });

  it('without a compute tech it says which to research and does not offer renting', () => {
    const s = shortState();
    const a = computeThrottleAdvice({ ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, features: s.research.unlocked.features.filter((f) => f !== 'rentCompute') } } }, gameData, BALANCE, money);
    expect(a?.text).toMatch(/cannot be bought yet: research/);
    expect(a?.text).not.toMatch(/Rent about/);
  });

  it('is null when nothing is throttled', () => {
    const s = shortState();
    expect(computeThrottleAdvice({ ...s, company: { ...s.company, compute: { ...s.company.compute, shortfall: 0 } } }, gameData, BALANCE, money)).toBeNull();
  });
});

describe('D3: era-locked compute techs and the first bundled week', () => {
  it('the info line says when an era-locked compute tech unlocks', () => {
    const g = createGame({ seed: 6, difficulty: 'normal' });
    const s = { ...g, world: { ...g.world, era: 4 } };
    const labels = computeTechLabels(s);
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.some((l) => /\(era 5, expected \d{4} to \d{4}\)/.test(l))).toBe(true);
    const t = computeThrottle({ ...s, company: { ...s.company, compute: { ...s.company.compute, bundled: 100 } } });
    const text = computeBundledText(t, labels, money);
    expect(text).toMatch(/1\.5× rent/);
    expect(text).toMatch(/50% less per unit/);
    expect(text).toMatch(/era 5, expected/);
  });

  it('the one-time start note fires on the first bundled week only', () => {
    const g = createGame({ seed: 6, difficulty: 'normal' });
    const prev = { ...g, world: { ...g.world, era: 4 } };
    const next = { ...prev, company: { ...prev.company, compute: { ...prev.company.compute, bundled: 250 } } };
    expect(computeStartNote(prev, next, money)).toMatch(/^Compute starts: .* 250 units, bought for you at 1\.5× rent/);
    expect(computeStartNote(next, next, money)).toBeNull();
  });
});

describe('D4: compute in product margins', () => {
  it('splits the compute bill by each product share of compute use and takes it out of profit', () => {
    const s = shortState();
    const [p] = productList(s);
    // 100 of 100 units: all of the 5000/wk bill.
    expect(p?.compute).toBeCloseTo(5000, 6);
    const income = (p?.revenue ?? 0) + (p?.feeRevenue ?? 0);
    expect(p?.profit).toBeCloseTo(income - (p?.cogs ?? 0) - (p?.marketing ?? 0) - 5000, 6);
    const half = { ...s, company: { ...s.company, compute: { ...s.company.compute, demand: 200 } } };
    expect(productList(half)[0]?.compute).toBeCloseTo(2500, 6);
  });
});

describe('E2: era cost outlook', () => {
  function era2(): GameState {
    const g = createGame({ seed: 6, difficulty: 'normal' });
    // A small, break-even-ish company with plenty of cash, in era 2 in the year before era 3's window.
    return { ...g, world: { ...g.world, era: 2 }, tick: 0, company: { ...g.company, cash: 1_100_000, wageIndex: 1.6, wageScale: 1.6 * 1 } };
  }

  it('warns that the next era multiplies pay, rent and overhead and shortens the runway', () => {
    const s = era2();
    const o = eraCostOutlook(s);
    expect(o?.nextEra).toBe(3);
    expect(o?.ratio).toBeCloseTo((BALANCE.economy.wageIndex[2] as number) * (BALANCE.economy.unitSizeByEra[2] as number) / 1.6, 6);
    expect(o?.ratio).toBeGreaterThan(2);
    expect(o?.rises).toBe(true);
    expect(o?.extraPerWeek).toBeGreaterThan(0);
    expect(eraCostOutlook({ ...s, world: { ...s.world, era: BALANCE.world.eraCount } })).toBeNull();
  });

  it('the runway after the change is shorter than the runway today', () => {
    const s = era2();
    const o = eraCostOutlook(s);
    if (o && o.runwayNow !== null && o.runwayAfter !== null) expect(o.runwayAfter).toBeLessThan(o.runwayNow);
    // Force a loss: after-era runway must exist and be finite.
    const losing: GameState = { ...s, company: { ...s.company, revenueLastWeek: 0, cogsLastWeek: 0 } };
    const l = eraCostOutlook(losing);
    expect(l?.runwayNow).not.toBeNull();
    expect(l?.runwayAfter).not.toBeNull();
    expect((l?.runwayAfter as number) < (l?.runwayNow as number)).toBe(true);
  });

  it('the era-change note carries the multiplier and the weekly amount', () => {
    const s = era2();
    const next = { ...s, world: { ...s.world, era: 3 } };
    const note = eraChangeNote(s, next, money);
    // M30 E2: both parts ramp in (design-m30-b.md §2).
    expect(note).toMatch(/^Era 3 costs: pay, rent and overhead rise x3 in all over about a year: the pay level x1\.5 over 52 weeks/);
    expect(note).toMatch(/about \+\$\d+\/wk/);
    expect(eraChangeNote(s, s, money)).toBeNull();
  });
});

describe('E3: the designer quote at tick 0', () => {
  it('is not $0 once read through quoteState, and the state is left alone', () => {
    const g = createGame({ seed: 2902, difficulty: 'brutal' });
    const o = designOptions(g).find((x) => x.available);
    expect(o).toBeDefined();
    if (!o) return;
    const draft = {
      name: 'x',
      categoryId: o.id,
      componentIds: o.slots.filter((s) => s.required && s.components[0]).map((s) => s.components[0]?.id as string),
      qualityTarget: 50,
      price: o.refPrice,
      businessModel: (o.businessModels.find((m) => m.unlocked) as { model: 'oneTime' }).model,
      targetSegmentId: (o.segments.find((s) => s.targetable && s.buysCategory) as { id: string }).id,
      marketingBudget: 0,
      platformId: null,
      devMode: 'normal' as const,
    };
    const team = g.company.staff.slice(0, 1).map((e) => e.id);
    const raw = draftRevenueEstimate(g, draft, previewProduct(g, draft, undefined, team, null).estQuality, null);
    expect(raw?.afterRamp).toBe(0); // the bug: no market pass yet
    const q = quoteState(g);
    expect(q.tick).toBe(1);
    expect(g.tick).toBe(0);
    const est = draftRevenueEstimate(q, draft, previewProduct(q, draft, undefined, team, null).estQuality, null);
    expect(est?.week1).toBeGreaterThan(0);
    expect(est?.afterRamp).toBeGreaterThan(est?.week1 ?? 0);
    expect(quoteState(q)).toBe(q);
  });
});

describe('E4: launching into a full channel', () => {
  function crowded(): GameState {
    const g = createGame({ seed: 6, difficulty: 'normal' });
    const kit = makeProduct({ id: 'kit', name: 'Garage Kit', categoryId: 'kit_computer', stage: 'growth' });
    const p = { ...kit, last: { ...kit.last, demand: 80_000, revenue: 60_000, fill: 0.75 } };
    return { ...g, products: [p], market: { ...g.market, capacity: { ...g.market.capacity, ops: { cap: 60_000, inHouse: 60_000, contract: 0, limit: 0, fee: 0, load: 80_000, fill: 0.75 } } } };
  }

  it('names the products that lose sales and by how much', () => {
    const s = crowded();
    const i = launchImpact(s, 'kit_computer', 'oneTime', 40_000);
    expect(i?.channel).toBe('ops');
    expect(i?.utilAfter).toBeCloseTo(2, 6);
    // fill 0.75 -> 0.5: the kit keeps 2/3 of 60k
    expect(i?.lostTotal).toBeCloseTo(20_000, 6);
    expect(i?.losses[0]?.name).toBe('Garage Kit');
    expect(launchImpactText(i, money)).toMatch(/200% of capacity.*Garage Kit -\$20000\/wk.*Hire ops staff first/);
  });

  it('says nothing when the channel has room, and a replaced predecessor leaves the channel', () => {
    const s = crowded();
    expect(launchImpact({ ...s, market: { ...s.market, capacity: { ...s.market.capacity, ops: { ...s.market.capacity.ops, cap: 1_000_000 } } } }, 'kit_computer', 'oneTime', 40_000)).toBeNull();
    expect(launchImpact(s, 'kit_computer', 'oneTime', 40_000, 'kit')).toBeNull();
  });
});

describe('L8: staff in the wrong roles', () => {
  it('fires when one channel idles while another is far over', () => {
    const g = createGame({ seed: 6, difficulty: 'normal' });
    const ch = (cap: number, load: number) => ({ cap, inHouse: cap, contract: 0, limit: 0, fee: 0, load, fill: Math.min(1, cap / load) });
    const staff = ['ops', 'ops', 'ops', 'ops'].map((_, i) => makeEmployee({ id: `o${String(i)}`, role: 'ops' }));
    const s: GameState = { ...g, company: { ...g.company, staff: [...g.company.staff, ...staff] }, market: { ...g.market, capacity: { ops: ch(1000, 200), sales: ch(1000, 900), support: ch(100, 400) } } };
    const x = capacityImbalance(s);
    expect(x?.idle[0]?.channel).toBe('ops');
    expect(x?.idle[0]?.spare).toBeGreaterThanOrEqual(1);
    expect(x?.short[0]?.channel).toBe('support');
    expect(x?.text).toMatch(/ops is at 20% of capacity.*support at 400%.*Only support staff/);
    expect(capacityImbalance({ ...s, market: { ...s.market, capacity: { ops: ch(1000, 900), sales: ch(1000, 900), support: ch(100, 400) } } })).toBeNull();
  });
});

describe('D12 / E16: the rehire preview counts recent departures', () => {
  it('counts every recent departure (quits and event leavers share recentQuitTicks) as a yearly pace and fees', async () => {
    const { departureHistory } = await import('./index');
    const g = createGame({ seed: 6, difficulty: 'normal' });
    const s: GameState = { ...g, tick: 100, company: { ...g.company, recentQuitTicks: [95, 96, 40] } };
    const h = departureHistory(s);
    expect(h.leftRecent).toBe(2);
    expect(h.perYear).toBeCloseTo((2 * 52) / BALANCE.economy.quitWindowWeeks, 9);
    expect(h.feesPerWeekAtRecentPace).toBeGreaterThanOrEqual(0);
    expect(departureHistory({ ...s, company: { ...s.company, recentQuitTicks: [] } }).perYear).toBe(0);
  });
});
