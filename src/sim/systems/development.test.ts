// Products (docs/specs/market.md §4, §6, §11 cases 5 and 9): design actions and validation, development
// (Brooks's law, modes, tech debt), launch, updates, ports, new versions, retirement, and the
// business-model revenue rules. Fixture content only (MARKET_DATA), never the real content.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../data/balance';
import { applyAction, createGame, makeContext, step } from '../index';
import {
  channelLoadFactor,
  channelOf,
  contentIndex,
  devRequiredFor,
  effectivePrice,
  lifecycleStage,
  maintenanceRevenue,
  obsFactor,
  platformFeeRate,
  revenuePerUserWeek,
  unitCostOf,
} from '../products';
import {
  MARKET_DATA,
  deepFreeze,
  kitDesign,
  liveProduct,
  makeEmployee,
  makeProduct,
  marketGame,
  runMarket,
  runTicks,
  unlockAll,
  withCompany,
} from '../test-utils';
import { developmentSystem } from './development';
import type { Action, Balance, DevMode, Employee, GameState, ProductState } from '../types';

const data = MARKET_DATA;
const P = BALANCE.products;
const K = BALANCE.market;

function game(balance: Balance = BALANCE): GameState {
  return withCompany(unlockAll(createGame({ seed: 11, difficulty: 'normal' }, data, balance)), { cash: 1e9 });
}

function act(s: GameState, action: Action, balance: Balance = BALANCE): ReturnType<typeof applyAction> {
  return applyAction(s, action, makeContext(s, data, balance));
}

function must(s: GameState, action: Action, balance: Balance = BALANCE): GameState {
  const r = act(s, action, balance);
  if (r.error !== null) throw new Error(r.error);
  return r.state;
}

function expectRejected(s: GameState, action: Action, msg?: RegExp, balance: Balance = BALANCE): void {
  const r = act(s, action, balance);
  expect(r.error).toEqual(msg ? expect.stringMatching(msg) : expect.any(String));
  expect(r.state).toBe(s);
}

/** Runs only the development system `n` times, advancing the clock (dp/qp rates stay as set). */
function dev(s: GameState, n: number, balance: Balance = BALANCE): GameState {
  const ctx = makeContext(s, data, balance);
  let cur = s;
  for (let i = 0; i < n; i++) cur = { ...developmentSystem(cur, ctx), tick: cur.tick + 1 };
  return cur;
}

function engineers(n: number, productId: string): Employee[] {
  return Array.from({ length: n }, (_, i) =>
    makeEmployee({ id: `eng${i}`, role: 'engineer', specialty: 'hardware', salary: 320, assignment: { kind: 'product', productId } }),
  );
}

/** A state with one product and a team producing `dpRaw` out-units of DP (and `qpRaw` QP) per week. */
function building(product: ProductState, team: number, dpRaw: number, qpRaw = 0, base: GameState = game()): GameState {
  return {
    ...withCompany(base, {
      staff: [...base.company.staff.filter((e) => e.isFounder).map((e) => ({ ...e, assignment: { kind: 'company' as const } })), ...engineers(team, product.id)],
      dpByProduct: { [product.id]: dpRaw },
      qpByProduct: qpRaw > 0 ? { [product.id]: qpRaw } : {},
    }),
    products: [product],
  };
}

const product = (over: Partial<ProductState> & { id?: string } = {}): ProductState =>
  makeProduct({ id: 'p1', ...kitDesign(), devRequired: devRequiredFor(cat('kit'), comps(['cpu1', 'mem1']), 60, P), ...over });

function cat(id: string) {
  const c = contentIndex(data).categories.get(id);
  if (!c) throw new Error(id);
  return c;
}
function comps(ids: string[]) {
  return ids.map((id) => {
    const c = contentIndex(data).components.get(id);
    if (!c) throw new Error(id);
    return c;
  });
}

// --- design ------------------------------------------------------------------------------------------

describe('designProduct', () => {
  it('creates a product in development with devRequired from category, components and quality target', () => {
    const s0 = game();
    const s = must(s0, { type: 'designProduct', design: kitDesign() });
    const p = s.products[0] as ProductState;
    expect(p.id).toBe(`prod-${s0.nextId}`);
    expect(s.nextId).toBe(s0.nextId + 1);
    expect(p).toMatchObject({ stage: 'development', devProgress: 0, qpAccum: 0, version: { major: 1, minor: 0 }, predecessorId: null });
    // (baseDP 20 × 1 + cpu1 8 × 1 + mem1 4 × 1) × (0.5 + 60/100)
    expect(p.devRequired).toBeCloseTo(32 * 1.1, 9);
    // Era-2 components cost devEraMult[2] = 1.6× their difficulty.
    expect(devRequiredFor(cat('kit'), comps(['cpu2', 'mem1']), 60, P)).toBeCloseTo((20 + 12 * 1.6 + 4) * 1.1, 9);
    expect(s.log.at(-1)?.text).toMatch(/Development started: Kit One/);
  });

  it('optionally assigns a team (engineers/designers/managers only) with the refocus ramp', () => {
    const s0 = withCompany(game(), {
      staff: [
        makeEmployee({ id: 'e1', role: 'engineer', specialty: 'hardware' }),
        makeEmployee({ id: 'd1', role: 'designer' }),
        makeEmployee({ id: 'r1', role: 'researcher' }),
      ],
    });
    const s = must(s0, { type: 'designProduct', design: kitDesign(), team: ['e1', 'd1'] });
    const id = (s.products[0] as ProductState).id;
    expect(s.company.staff.map((e) => e.assignment)).toEqual([
      { kind: 'product', productId: id },
      { kind: 'product', productId: id },
      { kind: 'research', discipline: 'hardware' },
    ]);
    expect(s.company.staff[0]?.rampWeeksLeft).toBe(BALANCE.economy.refocusRampWeeks);
    expectRejected(s0, { type: 'designProduct', design: kitDesign(), team: ['r1'] }, /research/i);
    expectRejected(s0, { type: 'designProduct', design: kitDesign(), team: ['ghost'] });
  });
});

describe('market §11.9 design validation', () => {
  const s = game();

  it('rejects locked components, illegal/locked models, missing or wrong hosts and bad numbers; state unchanged', () => {
    const lockedCpu2 = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, components: ['cpu1', 'mem1', 'kern1', 'core1'] } } };
    expectRejected(lockedCpu2, { type: 'designProduct', design: kitDesign({ componentIds: ['cpu2'] }) }, /not unlocked/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ businessModel: 'subscription' }) }, /business model/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ businessModel: 'platformFees' }) }, /business model/);
    const noSubs = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, businessModels: ['oneTime' as const] } } };
    const osSub = { name: 'OS', categoryId: 'os', componentIds: ['kern1'], businessModel: 'subscription' as const, price: 50 };
    expectRejected(noSubs, { type: 'designProduct', design: kitDesign(osSub) }, /not unlocked/);
    const app = kitDesign({ name: 'App', categoryId: 'app', componentIds: ['core1'], price: 30 });
    expectRejected(s, { type: 'designProduct', design: app }, /must run on a platform/);
    expectRejected(s, { type: 'designProduct', design: { ...app, platformId: 'nope' } }, /can't run on that platform/);
    const withKit = { ...s, products: [product({ id: 'k', stage: 'maturity' })] };
    expectRejected(withKit, { type: 'designProduct', design: { ...app, platformId: 'k' } }, /can't run on that platform/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ platformId: 'k' }) }, /doesn't run on a platform/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ componentIds: ['mem1'] }) }, /needs a cpu/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ componentIds: ['cpu1', 'cpu2'] }) }, /one component per slot/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ componentIds: ['cpu1', 'core1'] }) }, /can't be used/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ qualityTarget: 5 }) }, /Quality target/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ price: 0 }) }, /Price/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ marketingBudget: -1 }) }, /Marketing/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ name: '  ' }) }, /name/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ devMode: 'yolo' as DevMode }) }, /mode/);
    expectRejected(s, { type: 'designProduct', design: kitDesign({ targetSegmentId: 'mars' }) }, /segment/);
    const noGov = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, segments: [] } } };
    expectRejected(noGov, { type: 'designProduct', design: kitDesign({ targetSegmentId: 'gov' }) }, /can't be targeted/);
    const noCats = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, categories: [] } } };
    expectRejected(noCats, { type: 'designProduct', design: kitDesign() }, /not unlocked/);
  });

  it('accepts a hosted app on a live platform (any owner) and an ad-funded product at price 0', () => {
    const os = product({ id: 'os1', categoryId: 'os', componentIds: ['kern1'], stage: 'growth' });
    const withOs = { ...s, products: [os] };
    const app = kitDesign({ name: 'App', categoryId: 'app', componentIds: ['core1'], price: 0, businessModel: 'ads', platformId: 'os1' });
    expect(act(withOs, { type: 'designProduct', design: app }).error).toBeNull();
    // A platform still in development can't host yet.
    expectRejected({ ...s, products: [{ ...os, stage: 'development' }] }, { type: 'designProduct', design: app }, /platform/);
  });

  it("enforces maxProducts (retired products don't count)", () => {
    const tight: Balance = { ...BALANCE, products: { ...BALANCE.products, maxProducts: 2 } };
    const full = { ...game(tight), products: [product({ id: 'a' }), product({ id: 'b' })] };
    expectRejected(full, { type: 'designProduct', design: kitDesign() }, /at most 2/, tight);
    const oneRetired = { ...full, products: [product({ id: 'a', stage: 'retired' }), product({ id: 'b' })] };
    expect(act(oneRetired, { type: 'designProduct', design: kitDesign() }, tight).error).toBeNull();
  });
});

describe('editDesign / setDevMode / setPrice / setMarketing', () => {
  it('changing the build loses redesignLoss of the progress; price/name/marketing edits are free', () => {
    const s = { ...game(), products: [product({ devProgress: 20, qpAccum: 4 })] };
    const priced = must(s, { type: 'editDesign', productId: 'p1', design: { price: 650, name: 'Kit Pro', marketingBudget: 100 } });
    expect(priced.products[0]).toMatchObject({ price: 650, name: 'Kit Pro', marketingBudget: 100, devProgress: 20, qpAccum: 4 });
    const rebuilt = must(s, { type: 'editDesign', productId: 'p1', design: { componentIds: ['cpu2', 'mem1'] } });
    expect(rebuilt.products[0]?.devProgress).toBeCloseTo(20 * (1 - P.redesignLoss), 9);
    expect(rebuilt.products[0]?.qpAccum).toBeCloseTo(4 * (1 - P.redesignLoss), 9);
    expect(rebuilt.products[0]?.devRequired).toBeCloseTo(devRequiredFor(cat('kit'), comps(['cpu2', 'mem1']), 60, P), 9);
    expectRejected(s, { type: 'editDesign', productId: 'p1', design: { componentIds: ['core1'] } });
    expectRejected({ ...s, products: [product({ stage: 'maturity' })] }, { type: 'editDesign', productId: 'p1', design: { price: 1 } }, /development/);
  });

  it('dev mode only while building; marketing ≥ 0; price: positive, cooldown when live, never for ads', () => {
    const s = { ...game(), products: [product()] };
    expect(must(s, { type: 'setDevMode', productId: 'p1', mode: 'rush' }).products[0]?.devMode).toBe('rush');
    expectRejected({ ...s, products: [product({ stage: 'maturity' })] }, { type: 'setDevMode', productId: 'p1', mode: 'rush' });
    expectRejected(s, { type: 'setMarketing', productId: 'p1', budget: -5 });
    expect(must(s, { type: 'setMarketing', productId: 'p1', budget: 150 }).products[0]?.marketingBudget).toBe(150);
    expectRejected(s, { type: 'setPrice', productId: 'p1', price: 0 });
    const live = { ...s, tick: 100, products: [product({ stage: 'maturity' })] };
    const priced = must(live, { type: 'setPrice', productId: 'p1', price: 700 });
    expect(priced.products[0]).toMatchObject({ price: 700, lastPriceChangeTick: 100 });
    expectRejected({ ...priced, tick: 100 + P.priceCooldown - 1 }, { type: 'setPrice', productId: 'p1', price: 650 }, /can change again/);
    expect(act({ ...priced, tick: 100 + P.priceCooldown }, { type: 'setPrice', productId: 'p1', price: 650 }).error).toBeNull();
    expectRejected({ ...s, products: [product({ businessModel: 'ads', stage: 'maturity' })] }, { type: 'setPrice', productId: 'p1', price: 5 }, /no price/);
  });

  it('a subscription price rise of r loses users × priceRaiseChurn × r at once', () => {
    const s = { ...game(), products: [product({ stage: 'maturity', businessModel: 'subscription', price: 100, users: 1_000 })] };
    const out = must(s, { type: 'setPrice', productId: 'p1', price: 120 });
    expect(out.products[0]?.users).toBeCloseTo(1_000 - 1_000 * K.priceRaiseChurn * 0.2, 9);
    expect(must(s, { type: 'setPrice', productId: 'p1', price: 80 }).products[0]?.users).toBe(1_000);
  });
});

// --- development ---------------------------------------------------------------------------------------

describe('market §11.5 Brooks & modes', () => {
  it('16 vs 4 equal engineers → speed ratio 16^0.75 / 4^0.75 ≈ 2.83', () => {
    const big = dev(building(product({ devRequired: 1e9 }), 16, 16), 1).products[0] as ProductState;
    const small = dev(building(product({ devRequired: 1e9 }), 4, 4), 1).products[0] as ProductState;
    expect(big.devProgress / small.devProgress).toBeCloseTo(16 ** 0.75 / 4 ** 0.75, 9);
    expect(big.devProgress / small.devProgress).toBeCloseTo(2.83, 2);
    // One engineer: no overhead; DP = out × dpPerOut.
    expect(dev(building(product({ devRequired: 1e9 }), 1, 1), 1).products[0]?.devProgress).toBeCloseTo(P.dpPerOut, 9);
  });

  const runToLaunch = (mode: DevMode) => {
    let s = building(product({ devMode: mode }), 2, 1);
    let weeks = 0;
    while ((s.products[0] as ProductState).stage === 'development' && weeks < 100) {
      s = dev(s, 1);
      weeks += 1;
    }
    return { weeks, p: s.products[0] as ProductState, s };
  };

  it('rush finishes sooner with 2.5× debt per DP and −8 quality; polish slower with 0.7× debt and +10', () => {
    const normal = runToLaunch('normal');
    const rush = runToLaunch('rush');
    const polish = runToLaunch('polish');
    expect(rush.weeks).toBeLessThan(normal.weeks);
    expect(polish.weeks).toBeGreaterThan(normal.weeks);
    const debtPerDp = (r: typeof normal) => r.p.techDebtAdded / r.p.devProgress;
    expect(debtPerDp(normal)).toBeCloseTo(P.debtPerDP, 12);
    expect(debtPerDp(rush) / debtPerDp(normal)).toBeCloseTo(2.5, 9);
    expect(debtPerDp(polish) / debtPerDp(normal)).toBeCloseTo(0.7, 9);
    expect(rush.p.quality - normal.p.quality).toBeCloseTo(-8, 9);
    expect(polish.p.quality - normal.p.quality).toBeCloseTo(10, 9);
    // Tech debt lands on the company.
    expect(rush.s.company.techDebt).toBeGreaterThan(normal.s.company.techDebt);
  });

  it('debt ratio drags speed; paydown diverts work and removes debt; devSpeed/brooksOverhead modifiers apply', () => {
    const base = building(product({ devRequired: 1e9 }), 4, 4);
    const at = (s: GameState) => (dev(s, 1).products[0] as ProductState).devProgress;
    const plain = at(base);
    expect(at(withCompany(base, { debtRatio: 1 }))).toBeCloseTo(plain / (1 + P.debtDragK), 9);
    const out = dev(withCompany(base, { debtPaydownFrac: 0.5, techDebt: 50 }), 1);
    expect((out.products[0] as ProductState).devProgress).toBeCloseTo(plain * 0.5, 9);
    expect(out.company.techDebt).toBeCloseTo(50 - plain * 0.5 * P.paydownRate + plain * 0.5 * P.debtPerDP, 9);
    const modded = { ...base, research: { ...base.research, modifiers: { ...base.research.modifiers, devSpeed: 1.25, brooksOverhead: 2 } } };
    expect(at(modded)).toBeCloseTo(4 * P.dpPerOut * 4 ** (-P.brooksAlpha * 2) * 1.25, 9);
  });
});

describe('launch', () => {
  it('quality = target × (floor + (1 − floor) × coverage) + mode + bonus − debt; awareness starts at the floor', () => {
    // Full design coverage: QP ≥ devRequired × designRatio by launch.
    const p0 = product();
    let s = building(p0, 1, 100, 100);
    s = { ...s, research: { ...s.research, modifiers: { ...s.research.modifiers, qualityBonus: 4 } } };
    s = withCompany(s, { debtRatio: 0.2 });
    const out = dev({ ...s, tick: 7 }, 1);
    const p = out.products[0] as ProductState;
    expect(p).toMatchObject({ stage: 'launch', launchedTick: 7, freshness: 1, awareness: K.awarenessMin, update: null });
    expect(p.quality).toBeCloseTo(60 + 4 - P.debtQualityK * 0.2, 9);
    // Launch reputation vs the pool average (nothing else on the market → launchRefQuality).
    const q = p.quality;
    expect(out.company.reputation.consumer).toBeCloseTo(s.company.reputation.consumer + (P.launchRep * (q - P.launchRefQuality)) / P.launchRepScale, 9);
    expect(out.log.at(-1)?.text).toMatch(/Launched Kit One/);
    // No design work at all → the quality floor.
    const bare = dev(building(product(), 1, 100), 1).products[0] as ProductState;
    expect(bare.quality).toBeCloseTo(60 * P.qualityFloor, 9);
    // Half the needed QP → half-way between the floor and the target.
    const half = dev(building(product(), 1, 100, (p0.devRequired * P.designRatio) / 2 / P.dpPerOut), 1).products[0] as ProductState;
    expect(half.quality).toBeCloseTo(60 * (P.qualityFloor + (1 - P.qualityFloor) * 0.5), 9);
  });

  it('launch reputation compares with the live pool and is clamped to ±launchRepMax', () => {
    const rival = makeProduct({ id: 'old', stage: 'maturity', quality: 90 });
    const s = building(product(), 1, 100, 100);
    const out = dev({ ...s, products: [rival, ...s.products] }, 1);
    expect(out.company.reputation.consumer).toBeCloseTo(s.company.reputation.consumer + (P.launchRep * (60 - 90)) / P.launchRepScale, 9);
    const huge: Balance = { ...BALANCE, products: { ...BALANCE.products, launchRep: 100 } };
    const capped = dev(s, 1, huge);
    expect(capped.company.reputation.consumer).toBeCloseTo(s.company.reputation.consumer + P.launchRepMax, 9);
  });

  it('a new version retires its predecessor at launch and inherits users, installed base, awareness, team and hosted apps', () => {
    const os1 = product({ id: 'os1', categoryId: 'os', componentIds: ['kern1'], stage: 'maturity', installedBase: 1_000, users: 0, awareness: 0.4, quality: 50 });
    const app = product({ id: 'app', categoryId: 'app', componentIds: ['core1'], stage: 'maturity', platformId: 'os1' });
    let s = withCompany({ ...game(), products: [os1, app] }, { staff: [...engineers(2, 'os1')] });
    const design = kitDesign({ name: 'OS 2', categoryId: 'os', componentIds: ['kern1'], price: 100 });
    expectRejected(s, { type: 'newVersion', productId: 'os1', design: { ...design, categoryId: 'kit' } }, /same category/);
    s = must(s, { type: 'newVersion', productId: 'os1', design, team: ['eng0'] });
    const v2 = s.products[2] as ProductState;
    expect(v2).toMatchObject({ predecessorId: 'os1', version: { major: 2, minor: 0 }, stage: 'development' });
    expectRejected(s, { type: 'newVersion', productId: 'os1', design }, /already in development/);
    s = withCompany(s, { dpByProduct: { [v2.id]: 1_000 } });
    const out = dev(s, 1);
    const [old, hosted, next] = out.products as [ProductState, ProductState, ProductState];
    expect(old).toMatchObject({ stage: 'retired', users: 0 });
    expect(next).toMatchObject({ stage: 'launch' });
    expect(next.installedBase).toBeCloseTo(1_000 * P.migrationFrac, 9);
    expect(next.awareness).toBeCloseTo(0.4 * P.migrationFrac, 9);
    expect(hosted.platformId).toBe(next.id);
    expect(out.company.staff.every((e) => e.assignment.kind === 'product' && e.assignment.productId === next.id)).toBe(true);
  });
});

describe('updates, ports, maintenance', () => {
  it('releaseUpdate: devRequired × updateFrac × M(updateCost) of work; restores freshness, nudges quality, bumps minor', () => {
    const live = product({ stage: 'maturity', quality: 65, freshness: 0.4 });
    let s = { ...game(), products: [live] };
    expectRejected({ ...s, products: [product()] }, { type: 'releaseUpdate', productId: 'p1' }, /on the market/);
    s = must(s, { type: 'releaseUpdate', productId: 'p1' });
    expect(s.products[0]?.update).toEqual({ required: live.devRequired * P.updateFrac, progress: 0, portTo: null, remaster: null });
    expectRejected(s, { type: 'releaseUpdate', productId: 'p1' }, /already/);
    const out = dev(building(s.products[0] as ProductState, 1, 100, 0, s), 1).products[0] as ProductState;
    expect(out.update).toBeNull();
    expect(out.freshness).toBeCloseTo(0.4 + P.updateFreshness, 9);
    expect(out.quality).toBeCloseTo(65 + P.updateQuality, 9);
    expect(out.version).toEqual({ major: 1, minor: 1 });
    // Quality is capped at target + headroom (never lowered).
    const high = dev(building({ ...live, quality: 69, update: { required: 1, progress: 0, portTo: null, remaster: null } }, 1, 100), 1).products[0] as ProductState;
    expect(high.quality).toBeCloseTo(Math.min(60 + P.updateQualityHeadroom, 72), 9);
  });

  it('portProduct: update-sized work, then the product switches host', () => {
    const os1 = product({ id: 'os1', categoryId: 'os', componentIds: ['kern1'], stage: 'maturity' });
    const os2 = product({ id: 'os2', categoryId: 'os', componentIds: ['kern1'], stage: 'maturity' });
    const app = product({ id: 'app', categoryId: 'app', componentIds: ['core1'], stage: 'maturity', platformId: 'os1' });
    let s = { ...game(), products: [os1, os2, app] };
    expectRejected(s, { type: 'portProduct', productId: 'app', platformId: 'os1' }, /different/);
    expectRejected(s, { type: 'portProduct', productId: 'os1', platformId: 'os2' }, /doesn't run on a platform/);
    s = must(s, { type: 'portProduct', productId: 'app', platformId: 'os2' });
    expect(s.products[2]?.update?.portTo).toBe('os2');
    s = withCompany(s, { dpByProduct: { app: 1_000 } });
    expect(dev(s, 1).products[2]).toMatchObject({ platformId: 'os2', update: null, version: { major: 1, minor: 1 } });
  });

  it('every live product adds devRequired × maintDebtFrac per week; an idle live team pays debt down', () => {
    const live = product({ stage: 'maturity' });
    const s = withCompany({ ...game(), products: [live, product({ id: 'r', stage: 'retired' })] }, { techDebt: 10, staff: [] });
    expect(dev(s, 1).company.techDebt).toBeCloseTo(10 + live.devRequired * P.maintDebtFrac, 12);
    const team = building(live, 1, 1, 0, withCompany(s, { techDebt: 10 }));
    expect(dev(team, 1).company.techDebt).toBeCloseTo(10 - P.dpPerOut * P.paydownRate + live.devRequired * P.maintDebtFrac, 9);
  });
});

describe('retireProduct', () => {
  it('a live product: users lost, reputation hit scaled by users, team benched, results cleared', () => {
    const live = product({ stage: 'maturity', users: 2e6, installedBase: 10 });
    const s = withCompany({ ...game(), products: [live] }, { staff: engineers(2, 'p1') });
    const out = must(s, { type: 'retireProduct', productId: 'p1' });
    expect(out.products[0]).toMatchObject({ stage: 'retired', users: 0, retiredTick: s.tick, update: null });
    expect(out.company.reputation.consumer).toBeCloseTo(s.company.reputation.consumer - P.retireRep, 9);
    expect(out.company.staff.every((e) => e.assignment.kind === 'company')).toBe(true);
    expectRejected(out, { type: 'retireProduct', productId: 'p1' }, /already/);
    const small = must({ ...s, products: [{ ...live, users: 1e5 }] }, { type: 'retireProduct', productId: 'p1' });
    expect(small.company.reputation.consumer).toBeCloseTo(s.company.reputation.consumer - P.retireRep * 0.1, 9);
  });

  it('cancelling a product in development costs no reputation', () => {
    const s = { ...game(), products: [product()] };
    const out = must(s, { type: 'retireProduct', productId: 'p1' });
    expect(out.products[0]?.stage).toBe('retired');
    expect(out.company.reputation).toEqual(s.company.reputation);
    expect(out.log.at(-1)?.text).toMatch(/cancelled/);
  });
});

describe('development system purity', () => {
  it('never mutates a deep-frozen input', () => {
    const s = deepFreeze(building(product({ devMode: 'rush' }), 3, 50, 10));
    const before = JSON.stringify(s);
    dev(s, 3);
    expect(JSON.stringify(s)).toBe(before);
  });
});

// --- business models (market.md §5.6–§5.8) ---------------------------------------------------------------

describe('business-model revenue rules', () => {
  const W = BALANCE.time.weeksPerYear;
  const dataRef = BALANCE.economy.dataRef;

  it('effective price: price, × freemiumPriceWeight for freemium, 0 for ads', () => {
    expect(effectivePrice('oneTime', 80, K)).toBe(80);
    expect(effectivePrice('subscription', 80, K)).toBe(80);
    expect(effectivePrice('freemium', 80, K)).toBeCloseTo(80 * K.freemiumPriceWeight, 12);
    expect(effectivePrice('ads', 80, K)).toBe(0);
  });

  it('revenue per user-week: subscription price/52, freemium conv × price/52, ads ARPU grows with data', () => {
    expect(revenuePerUserWeek('subscription', 52, 30, 0, 1, K, dataRef, W)).toBeCloseTo(1, 12);
    expect(revenuePerUserWeek('freemium', 52, 30, 0, 1, K, dataRef, W)).toBeCloseTo(K.freemiumConv, 12);
    const ads0 = revenuePerUserWeek('ads', 0, 52, 0, 1, K, dataRef, W);
    expect(ads0).toBeCloseTo(K.adArpuFrac, 12);
    expect(revenuePerUserWeek('ads', 0, 52, 9 * dataRef, 1, K, dataRef, W)).toBeCloseTo(K.adArpuFrac * (1 + K.adDataWeight), 12);
    expect(revenuePerUserWeek('ads', 0, 52, 0, 1.2, K, dataRef, W)).toBeCloseTo(ads0 * 1.2, 12);
    expect(revenuePerUserWeek('oneTime', 100, 52, 0, 1, K, dataRef, W)).toBe(0);
  });

  it('licensing maintenance on the installed base; platform fee clamped to maxFee', () => {
    expect(maintenanceRevenue('licensing', 520, 1_000, 1_000, K, W)).toBeCloseTo((520 * 1_000 * K.maintenanceRate) / 52, 9);
    expect(maintenanceRevenue('oneTime', 520, 1_000, 1_000, K, W)).toBe(0);
    // The price revenue sees is capped at maxPriceMult × ref.
    expect(maintenanceRevenue('licensing', 520, 1e9, 100, K, W)).toBeCloseTo((520 * 100 * K.maxPriceMult * K.maintenanceRate) / 52, 6);
    expect(revenuePerUserWeek('subscription', 1e9, 30, 0, 1, K, dataRef, W)).toBeCloseTo((30 * K.maxPriceMult) / 52, 9);
    expect(revenuePerUserWeek('freemium', 1e9, 30, 0, 1, K, dataRef, W)).toBeCloseTo((K.freemiumConv * 30 * K.maxPriceMult) / 52, 9);
    expect(platformFeeRate(cat('os'), 0, K)).toBeCloseTo(0.1, 12);
    expect(platformFeeRate(cat('os'), 0.5, K)).toBe(K.maxFee);
    expect(platformFeeRate(cat('os'), -0.5, K)).toBe(0);
  });

  it('market §11.13 channels: hardware → ops, b2b licensing → sales, user stock → support, consumer software → ops at softLoad', () => {
    expect(channelOf(cat('kit'), 'oneTime')).toBe('ops');
    expect(channelLoadFactor(cat('kit'), 'oneTime', K)).toBe(1);
    expect(channelOf(cat('db'), 'licensing')).toBe('sales');
    expect(channelOf(cat('db'), 'subscription')).toBe('support');
    expect(channelOf(cat('svc'), 'ads')).toBe('support');
    expect(channelOf(cat('app'), 'oneTime')).toBe('ops');
    expect(channelLoadFactor(cat('app'), 'oneTime', K)).toBe(K.softLoad);
    expect(channelLoadFactor(cat('app'), 'freemium', K)).toBe(1);
  });

  it('unit cost declines with era distance; obsolescence factor (market §11.4)', () => {
    expect(unitCostOf(comps(['cpu1', 'mem1']), 1, 1, K)).toBe(150);
    expect(unitCostOf(comps(['cpu1', 'mem1']), 3, 0.8, K)).toBeCloseTo(150 * K.costDecline ** 2 * 0.8, 9);
    expect(obsFactor(1, 3.0, 1, K)).toBeCloseTo(1 - 0.35 * 1.5, 12);
    expect(obsFactor(1, 3.0, 1, K)).toBeCloseTo(0.475, 12);
    expect(obsFactor(1, 1.4, 1, K)).toBe(1);
    expect(obsFactor(1, 6, 1, K)).toBe(K.obsFloor);
    expect(obsFactor(1, 3.0, 1.2, K)).toBeCloseTo(1 - 0.35 * 1.2 * 1.5, 12);
  });
});

describe('lifecycle labels (market §5.10)', () => {
  it('launch for launchWeeks, then decline when stale or outclassed, growth while the share EMA rises, else maturity', () => {
    expect(lifecycleStage(10, 10 + P.launchWeeks - 1, 1, 1, 0, 0.5, P)).toBe('launch');
    expect(lifecycleStage(10, 10 + P.launchWeeks, 1, 1, 0.1, 0.2, P)).toBe('growth');
    expect(lifecycleStage(10, 100, 1, 1, 0.2, 0.2, P)).toBe('maturity');
    expect(lifecycleStage(10, 100, 1, 1, 0.2, 0.19, P)).toBe('maturity');
    expect(lifecycleStage(10, 100, P.declineFreshness - 0.01, 1, 0.1, 0.2, P)).toBe('decline');
    expect(lifecycleStage(10, 100, 1, P.declineRel - 0.01, 0.1, 0.2, P)).toBe('decline');
  });
});

describe('products through the full pipeline', () => {
  it('design + team → the staff system produces DP → the product launches within weeks', () => {
    const s0 = game();
    const founder = s0.company.staff[0] as Employee;
    const s1 = must(s0, { type: 'designProduct', design: kitDesign({ qualityTarget: 50 }), team: [founder.id] });
    const id = (s1.products[0] as ProductState).id;
    const out = runTicks(s1, 12, makeContext(s1, data));
    const p = out.products[0] as ProductState;
    expect(p.stage).not.toBe('development');
    expect(p.launchedTick).toBeGreaterThan(s1.tick);
    expect(out.company.dpByProduct[id]).toBeGreaterThan(0);
    expect(out.company.techDebt).toBeGreaterThan(0);
    // Deterministic: the same actions give the same state.
    expect(JSON.stringify(runTicks(s1, 12, makeContext(s1, data)))).toBe(JSON.stringify(out));
    expect(step(out, [], makeContext(out, data)).tick).toBe(out.tick + 1);
  });
});

// --- M3 review fixes: price exploits and launch-reputation farming ---------------------------------------

describe('price cap and price-rise churn (no unbounded revenue from price)', () => {
  /** Live product with a stock, in an unlimited-capacity market; returns its revenue the week after `mutate`. */
  function revenueAfter(p: ProductState, mutate: (s: GameState) => GameState): { before: number; after: number; s: GameState } {
    const s0 = runMarket(marketGame(MARKET_DATA, [p]), 1);
    const before = s0.products[0]?.last.revenue ?? 0;
    const s1 = runMarket(mutate(s0), 1);
    return { before, after: s1.products[0]?.last.revenue ?? 0, s: s1 };
  }
  const setPrice = (price: number) => (s: GameState): GameState => must({ ...s, tick: 500 }, { type: 'setPrice', productId: 'x', price });
  const licensed = liveProduct({ id: 'x', categoryId: 'os', componentIds: ['kern1'], businessModel: 'licensing', price: 100, installedBase: 50_000 });
  const freemium = liveProduct({ id: 'x', categoryId: 'app', componentIds: ['core1'], businessModel: 'freemium', price: 30, users: 200_000, platformId: null });

  it('prices above maxPriceMult × ref are rejected by setPrice and designProduct (1000× raise impossible)', () => {
    const s = runMarket(marketGame(MARKET_DATA, [licensed]), 1);
    const max = K.maxPriceMult * 100;
    expectRejected({ ...s, tick: 500 }, { type: 'setPrice', productId: 'x', price: 100 * 1000 }, /at most/);
    expectRejected({ ...s, tick: 500 }, { type: 'setPrice', productId: 'x', price: max + 1 }, /at most/);
    expect(act({ ...s, tick: 500 }, { type: 'setPrice', productId: 'x', price: max }).error).toBeNull();
    expectRejected(game(), { type: 'designProduct', design: kitDesign({ price: 600 * K.maxPriceMult + 1 }) }, /at most/);
    expect(act(game(), { type: 'designProduct', design: kitDesign({ price: 600 * K.maxPriceMult }) }).error).toBeNull();
  });

  it('licensing: raising the price to the cap loses the maintained base, so revenue does not rise', () => {
    const { before, after, s } = revenueAfter(licensed, setPrice(100 * K.maxPriceMult));
    expect(before).toBeGreaterThan(0);
    expect(after).toBeLessThanOrEqual(before);
    expect(s.products[0]?.installedBase).toBeLessThan(licensed.installedBase * 0.01);
  });

  it('freemium: a price rise costs users (like subscriptions), so revenue does not rise', () => {
    const { before, after, s } = revenueAfter(freemium, setPrice(30 * K.maxPriceMult));
    expect(before).toBeGreaterThan(0);
    expect(after).toBeLessThanOrEqual(before);
    expect(s.products[0]?.users).toBeLessThan(freemium.users * 0.01);
    // A modest raise r loses priceRaiseChurn × r of the users at once.
    const live = { ...runMarket(marketGame(MARKET_DATA, [freemium]), 1), tick: 500 };
    const mild = must(live, { type: 'setPrice', productId: 'x', price: 36 });
    expect(mild.products[0]?.users).toBeCloseTo((live.products[0]?.users ?? 0) * (1 - K.priceRaiseChurn * 0.2), 6);
  });

  it('a price forced past the cap (old save) bills at most maxPriceMult × ref', () => {
    const bump = (s: GameState): GameState => ({ ...s, products: s.products.map((p) => ({ ...p, price: p.price * 1000 })) });
    const lic = revenueAfter(licensed, bump);
    expect(lic.after).toBeLessThanOrEqual(lic.before * K.maxPriceMult * 1.01);
    const fm = revenueAfter(freemium, bump);
    expect(fm.after).toBeLessThanOrEqual(fm.before * K.maxPriceMult * 1.01);
  });

  it('a price near zero is valid and finite; raising it from there loses the whole stock', () => {
    const tiny = { ...freemium, price: 0.01 };
    const s = runMarket(marketGame(MARKET_DATA, [tiny]), 3);
    const r = s.products[0]?.last.revenue ?? NaN;
    expect(Number.isFinite(r)).toBe(true);
    expect(r).toBeGreaterThanOrEqual(0);
    const raised = must({ ...s, tick: 500 }, { type: 'setPrice', productId: 'x', price: 30 });
    expect(raised.products[0]?.users).toBe(0);
    expect(act(game(), { type: 'designProduct', design: kitDesign({ price: 0.01 }) }).error).toBeNull();
  });

  it('retire → newVersion → re-release at a higher price brings no free gain', () => {
    // A new version priced at the cap loses the migrating licensed base like a price rise would.
    let s = withCompany(runMarket(marketGame(MARKET_DATA, [licensed]), 1), { staff: engineers(1, 'x'), cash: 1e9 });
    const before = s.products[0]?.last.revenue ?? 0;
    s = must(s, { type: 'newVersion', productId: 'x', design: kitDesign({ name: 'OS 2', categoryId: 'os', componentIds: ['kern1'], businessModel: 'licensing', price: 100 * K.maxPriceMult }) });
    const v2 = s.products[1] as ProductState;
    s = dev(withCompany(s, { dpByProduct: { [v2.id]: 1e6 } }), 1);
    expect(s.products[1]?.stage).toBe('launch');
    expect(s.products[1]?.installedBase).toBe(0);
    s = runMarket(s, 1);
    expect(s.products[1]?.last.revenue ?? 0).toBeLessThanOrEqual(before);
    // Retiring first leaves nothing to re-release: a retired product can't get a new version.
    const retired = must({ ...runMarket(marketGame(MARKET_DATA, [licensed]), 1), tick: 500 }, { type: 'retireProduct', productId: 'x' });
    expectRejected(retired, { type: 'newVersion', productId: 'x', design: kitDesign({ categoryId: 'os', componentIds: ['kern1'], businessModel: 'licensing' }) }, /on the market/);
  });

  it('a new version at the same price keeps its migrating base (no churn without a raise)', () => {
    let s = withCompany(runMarket(marketGame(MARKET_DATA, [licensed]), 1), { staff: engineers(1, 'x'), cash: 1e9 });
    s = must(s, { type: 'newVersion', productId: 'x', design: kitDesign({ name: 'OS 2', categoryId: 'os', componentIds: ['kern1'], businessModel: 'licensing', price: 100 }) });
    const ib = s.products[0]?.installedBase ?? 0;
    s = dev(withCompany(s, { dpByProduct: { [(s.products[1] as ProductState).id]: 1e6 } }), 1);
    expect(s.products[1]?.installedBase).toBeCloseTo(ib * P.migrationFrac, 6);
  });
});

describe('launch reputation of a new version ignores its predecessor', () => {
  it('v2 is compared with the rest of the pool (here: nothing → launchRefQuality), not with a weak v1', () => {
    const v1 = product({ id: 'v1', stage: 'maturity', quality: 20 });
    const v2 = product({ id: 'v2', predecessorId: 'v1' });
    const s = building(v2, 1, 100, 100);
    const out = dev({ ...s, products: [v1, ...s.products] }, 1);
    const launched = out.products.find((p) => p.id === 'v2') as ProductState;
    expect(launched.stage).toBe('launch');
    const expected = (P.launchRep * (launched.quality - P.launchRefQuality)) / P.launchRepScale;
    expect(out.company.reputation.consumer).toBeCloseTo(s.company.reputation.consumer + expected, 9);
  });
});
