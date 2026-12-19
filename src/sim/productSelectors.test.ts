// Product & market selectors (docs/specs/bot-api.md "Products/market (M3)"): design options, previews,
// product list/detail, segment overview, capacity utilization and revenue breakdown. Fixture content.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import {
  capacityUtilization,
  createGame,
  designOptions,
  designOptionsFor,
  makeContext,
  previewProduct,
  productDetail,
  productList,
  revenueBreakdown,
  segmentOverview,
} from './index';
import { contentIndex, devRequiredFor, unitCostOf } from './products';
import {
  MARKET_DATA,
  dimsRecord,
  kitDesign,
  liveProduct,
  makeEmployee,
  makeRival,
  makeRivalProduct,
  marketGame,
  productById,
  runMarket,
  unlockAll,
  withCompany,
} from './test-utils';
import type { Balance, GameState } from './types';

const data = MARKET_DATA;
const ctxFor = (s: GameState, balance: Balance = BALANCE) => makeContext(s, data, balance);

/** A player kit and OS on the market next to a rival kit, after one market tick. */
function market(): GameState {
  const s = marketGame(
    data,
    [
      liveProduct({ id: 'kit', marketingBudget: 150 }),
      liveProduct({ id: 'os', categoryId: 'os', componentIds: ['kern1'], price: 100, installedBase: 2000 }),
      liveProduct({ id: 'dev', stage: 'development', launchedTick: null, devRequired: 100, devProgress: 25 }),
    ],
    [makeRival('r1', [makeRivalProduct({ id: 'r1-kit' }), makeRivalProduct({ id: 'r1-os', categoryId: 'os', componentIds: ['kern1'], dims: dimsRecord({ usability: 4 }) })])],
  );
  return runMarket(s, 1, data);
}

describe('design options', () => {
  it('lists unlocked components per slot, models, segments and hosts', () => {
    const s = market();
    const kit = designOptionsFor(s, 'kit', ctxFor(s));
    expect(kit?.available).toBe(true);
    expect(kit?.slots.map((x) => [x.id, x.required, x.components.map((c) => c.id)])).toEqual([
      ['cpu', true, ['cpu1', 'cpu2']],
      ['mem', false, ['mem1']],
    ]);
    expect(kit?.slots[0]?.components[0]).toMatchObject({ obsFactor: 1, unitCost: 100 });
    expect(kit?.businessModels).toEqual([{ model: 'oneTime', unlocked: true }]);
    expect(kit?.segments.find((x) => x.id === 'gov')).toMatchObject({ buysCategory: false, targetable: true });
    expect(kit?.segments.find((x) => x.id === 'home')?.weeklySpend).toBeCloseTo((52e6 * 0.5) / 52, 6);
    expect(kit?.platforms).toBeNull();
    const app = designOptionsFor(s, 'app', ctxFor(s));
    expect(app?.platforms?.map((h) => [h.id, h.ownerName])).toEqual([
      ['os', s.company.name],
      ['r1-os', 'R1'],
    ]);
    // F21: a rival platform is named with the category's display name, never its id.
    expect(app?.platforms?.find((h) => h.id === 'r1-os')?.name).toBe('R1 Operating System');
    expect(designOptionsFor(s, 'nope', ctxFor(s))).toBeNull();
  });

  it('follows unlocks, demand and content between calls (its memos are keyed on them)', () => {
    const s = market();
    const before = designOptionsFor(s, 'kit', ctxFor(s));
    const fewer: GameState = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, components: ['cpu2'] } } };
    expect(designOptionsFor(fewer, 'kit', ctxFor(fewer))?.slots.map((x) => x.components.map((c) => c.id))).toEqual([['cpu2'], []]);
    const richer: GameState = { ...s, world: { ...s.world, macroDemand: 2 } };
    const home = (st: GameState) => designOptionsFor(st, 'kit', ctxFor(st))?.segments.find((x) => x.id === 'home')?.weeklySpend ?? 0;
    expect(home(richer)).toBeCloseTo(2 * home(s), 6);
    expect(designOptionsFor(s, 'kit', ctxFor(s))).toEqual(before);
  });

  it('explains locked categories and puts available ones first', () => {
    const s = createGame({ seed: 1, difficulty: 'normal' }, data, BALANCE);
    const opts = designOptions(s, ctxFor(s));
    expect(opts.every((o) => !o.available && o.reason !== null)).toBe(true);
    const unlocked = designOptions(unlockAll(s), ctxFor(s));
    expect(unlocked.every((o) => o.available)).toBe(true);
  });
});

describe('previewProduct', () => {
  it('quotes DP, unit cost, channel and attractiveness against the pool', () => {
    const s = market();
    const draft = kitDesign({ name: 'Kit Two', price: 500 });
    const q = previewProduct(s, draft, ctxFor(s));
    const idx = contentIndex(data);
    const comps = ['cpu1', 'mem1'].map((id) => idx.components.get(id)).filter((c) => c !== undefined);
    expect(q.error).toBeNull();
    expect(q.devRequired).toBeCloseTo(devRequiredFor(idx.categories.get('kit') ?? (null as never), comps, 60, BALANCE.products), 9);
    expect(q.unitCost).toBeCloseTo(unitCostOf(comps, 1, 1, BALANCE.market), 9);
    expect(q.unitMargin).toBeCloseTo(500 - q.unitCost, 9);
    expect(q.channel).toBe('ops');
    expect(q.estWeeks).toBeGreaterThan(0);
    const home = q.attractiveness.find((a) => a.segmentId === 'home');
    expect(home?.isTarget).toBe(true);
    expect(home?.competitors).toBe(2);
    expect(home?.shareNow).toBeGreaterThan(0);
    expect(home?.shareAtRefAwareness).toBeGreaterThan(home?.shareNow ?? Infinity);
    const biz = q.attractiveness.find((a) => a.segmentId === 'biz');
    expect(biz?.parts.offTarget).toBe(-BALANCE.market.offTarget);
  });

  it('a bigger team finishes sooner; invalid drafts report an error', () => {
    const base = market();
    const team = Array.from({ length: 4 }, (_, i) => makeEmployee({ id: `e${i}`, role: 'engineer', specialty: 'hardware', assignment: { kind: 'company' } }));
    const s = withCompany(base, { staff: [...base.company.staff, ...team] });
    const solo = previewProduct(s, kitDesign(), ctxFor(s));
    const four = previewProduct(s, kitDesign(), ctxFor(s), team.map((e) => e.id));
    expect(four.team.engineers).toBe(4);
    expect(four.estWeeks).toBeLessThan(solo.estWeeks ?? 0);
    expect(previewProduct(s, kitDesign({ componentIds: ['kern1'] }), ctxFor(s)).error).toEqual(expect.any(String));
  });

  it('a successor quote carries over awareness and leaves its predecessor out of the pool (F8)', () => {
    const base = market();
    const s: GameState = { ...base, products: base.products.map((p) => (p.id === 'kit' ? { ...p, awareness: 0.5, installedBase: 1000 } : p)) };
    const draft = kitDesign({ name: 'Kit v2', price: 500 });
    const fresh = previewProduct(s, draft, ctxFor(s));
    const succ = previewProduct(s, draft, ctxFor(s), null, 'kit');
    expect(succ.successor?.migrationFrac).toBe(BALANCE.products.migrationFrac);
    expect(succ.successor?.carriedAwareness).toBeCloseTo(0.5 * BALANCE.products.migrationFrac, 9);
    expect(succ.successor?.carriedInstalledBase).toBeCloseTo(1000 * BALANCE.products.migrationFrac, 9);
    expect(fresh.successor).toBeUndefined();
    const home = (q: typeof fresh) => q.attractiveness.find((a) => a.segmentId === 'home');
    expect(home(succ)?.competitors).toBe((home(fresh)?.competitors ?? 0) - 1);
    expect(home(succ)?.shareNow).toBeGreaterThan(home(fresh)?.shareNow ?? Infinity);
  });

  it('reads balance from the context it is given', () => {
    const s = market();
    const slow: Balance = { ...BALANCE, products: { ...BALANCE.products, dpPerOut: BALANCE.products.dpPerOut / 2 } };
    const a = previewProduct(s, kitDesign(), ctxFor(s));
    const b = previewProduct(s, kitDesign(), ctxFor(s, slow));
    expect(b.estWeeks).toBeGreaterThan(a.estWeeks ?? Infinity);
  });
});

describe('product list & detail', () => {
  it('summarizes every product with build progress and last week’s P&L', () => {
    const m = market();
    // DP only counts with an engineer on the product (M26 M8: no engineer = stalled, whatever last week's DP was).
    const eng = makeEmployee({ id: 'e-dev', role: 'engineer', assignment: { kind: 'product', productId: 'dev' } });
    const s = withCompany(m, { dpByProduct: { dev: 1 }, staff: [...m.company.staff, eng] });
    expect(productList(withCompany(m, { dpByProduct: { dev: 1 } }), ctxFor(m)).find((p) => p.id === 'dev')?.etaWeeks).toBeNull();
    const list = productList(s, ctxFor(s));
    expect(list.map((p) => p.id)).toEqual(['kit', 'os', 'dev']);
    const dev = list.find((p) => p.id === 'dev');
    expect(dev).toMatchObject({ building: 'development', buildProgress: 0.25 });
    expect(dev?.etaWeeks).toBeGreaterThan(0);
    const kit = list.find((p) => p.id === 'kit');
    const live = productById(s, 'kit');
    expect(kit?.revenue).toBe(live.last.revenue);
    expect(kit?.marketing).toBe(150);
    expect(kit?.profit).toBeCloseTo(live.last.revenue - live.last.cogs - 150, 9);
    expect(kit?.targetShare).toBe(live.last.shareBySegment.home);
    expect(productList({ ...s, products: s.products.map((p) => (p.id === 'dev' ? { ...p, stage: 'retired' as const } : p)) }, ctxFor(s))).toHaveLength(2);
  });

  it('detail: utility breakdown reproduces last week’s shares; capacity of its channel', () => {
    const s = market();
    const d = productDetail(s, 'kit', ctxFor(s));
    const p = productById(s, 'kit');
    for (const a of d?.attractiveness ?? []) expect(a.shareNow).toBeCloseTo(p.last.shareBySegment[a.segmentId] ?? 0, 12);
    expect(d?.attractiveness.length).toBe(2);
    expect(d?.capacity.channel).toBe('ops');
    expect(d?.capacity.utilization).toBeCloseTo(s.market.capacity.ops.load / s.market.capacity.ops.cap, 12);
    expect(d?.awarenessDrivers?.sov).toBeGreaterThan(0);
    expect(d?.estLaunchQuality).toBeNull();
    expect(productDetail(s, 'dev', ctxFor(s))?.estLaunchQuality).toEqual(expect.any(Number));
    expect(productDetail(s, 'missing', ctxFor(s))).toBeNull();
  });
});

describe('segments, capacity, revenue', () => {
  it('segment overview lists every product’s share (player and rivals) and owner shares', () => {
    const s = market();
    const home = segmentOverview(s, ctxFor(s)).find((x) => x.id === 'home');
    const kitPool = home?.categories.find((c) => c.categoryId === 'kit');
    expect(kitPool?.products.map((x) => x.productId).sort()).toEqual(['kit', 'r1-kit']);
    expect(kitPool?.products.find((x) => x.productId === 'kit')?.share).toBe(productById(s, 'kit').last.shareBySegment.home);
    expect(home?.ownerShares.map((o) => o.ownerId).sort()).toEqual(['player', 'r1']);
    expect(home?.weeklySpend).toBeCloseTo(1e6, 6);
  });

  it('capacity utilization per channel with the products loading it', () => {
    const s = market();
    const cap = capacityUtilization(s, ctxFor(s));
    expect(cap.channels.ops.products.map((x) => x.productId).sort()).toEqual(['kit', 'os']);
    expect(cap.channels.ops.load).toBeCloseTo(cap.channels.ops.products.reduce((a, x) => a + x.load, 0), 9);
    expect(cap.channels.ops.utilization).toBeCloseTo(cap.channels.ops.load / cap.channels.ops.cap, 12);
    expect(cap.stockoutTolerance).toBe(BALANCE.market.stockoutTolerance);
  });

  it('revenue breakdown by product and business model adds up to company revenue', () => {
    const s = market();
    const r = revenueBreakdown(s);
    expect(r.total).toBeCloseTo(s.company.revenueLastWeek, 9);
    expect(r.byModel.oneTime).toBeCloseTo(productById(s, 'kit').last.revenue + productById(s, 'os').last.revenue, 9);
    expect(r.products.map((p) => p.productId).sort()).toEqual(['kit', 'os']);
    expect(r.grossProfit).toBeCloseTo(s.company.revenueLastWeek - s.company.cogsLastWeek - s.company.marketingLastWeek, 9);
  });
});
