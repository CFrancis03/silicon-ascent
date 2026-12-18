// M&A (docs/specs/finance.md §4, §8.9–8.10): acquiring rivals, antitrust, integrations, startups, buyouts,
// rival offers (sale re-check at resolution) and the distressed-rival sale.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { acquisitionOptions, companyValueRows, financeSummary } from './financeSelectors';
import { applyAction, makeContext } from './index';
import { acquireRivalDeal, acquisitionQuote, buyoutQuote, keptRevenueFrac, proFormaRevenue, refreshStartupDeals, settleStakes, stakeQuote, startupPriceTerm } from './mna';
import { nodeCost, techIndex } from './research';
import { rivalRpPrice, withNodes } from './rivalCore';
import { choiceStatus } from './events';
import { offerKindOf, queueOffer, resolveOffer, waitingOffers } from './rivalOffers';
import { financeSystem } from './systems/finance';
import { rivalsSystem } from './systems/rivals';
import { growthTerm, markParts, playerValuationInput, valuationOf } from './valuation';
import { MARKET_DATA, deepFreeze, liveProduct, makeRival, makeRivalProduct, marketGame, runMarket } from './test-utils';
import type { Balance, DoctrineGroup, EventChoice, GameData, GameState, RivalState, TechNode, TickContext } from './types';

const M = BALANCE.finance.mna;

function tech(id: string, over: Partial<TechNode> = {}): TechNode {
  return {
    id,
    name: id.toUpperCase(),
    discipline: 'hardware',
    era: 1,
    type: 'tech',
    baseCost: 30,
    prereqs: { all: [], any: [], era: 1 },
    doctrineGroup: null,
    effects: [],
    moonshot: null,
    starting: false,
    flavor: '',
    ...over,
  };
}

const GROUPS: DoctrineGroup[] = [
  { id: 'g', name: 'G', era: 1, options: ['docA', 'docB'] },
  { id: 'g2', name: 'G2', era: 1, options: ['lockedX', 'lockedY'] },
];
/** MARKET_DATA plus a small tree: the starting node unlocks acquisitions. */
const DATA: GameData = {
  ...MARKET_DATA,
  events: gameData.events,
  doctrineGroups: GROUPS,
  techTree: [
    tech('acq', { starting: true, effects: [{ kind: 'unlockFeature', feature: 'acquisitions' }] }),
    tech('t1'),
    tech('t2', { discipline: 'software' }),
    tech('owned1'),
    tech('docA', { type: 'doctrine', doctrineGroup: 'g' }),
    tech('docB', { type: 'doctrine', doctrineGroup: 'g' }),
    tech('lockedX', { type: 'doctrine', doctrineGroup: 'g2' }),
    tech('lockedY', { doctrineGroup: null }),
    tech('cheap1', { discipline: 'software', baseCost: 5 }),
    tech('cheap2', { discipline: 'software', baseCost: 6, era: 2, prereqs: { all: [], any: [], era: 2 } }),
  ],
};
const NODES = techIndex(DATA);

/**
 * Player with $10M, the acquisitions feature, `owned1` owned and `lockedY` locked; rival r1 owns t1, t2,
 * owned1, docA, lockedY, runs an OS (os1) hosting its own app (app1) plus r2's app2 and the player's papp.
 */
function deal(over: { rival?: Partial<RivalState>; balance?: Balance } = {}): { s: GameState; ctx: TickContext } {
  const os1 = makeRivalProduct({ id: 'os1', categoryId: 'os', componentIds: ['kern1'], businessModel: 'licensing', last: { ...liveProduct({ id: 'x' }).last, revenue: 900 } });
  const app1 = makeRivalProduct({ id: 'app1', categoryId: 'app', componentIds: ['core1'], platformId: 'os1', last: { ...liveProduct({ id: 'x' }).last, revenue: 100 } });
  const dev = makeRivalProduct({ id: 'dev1', status: 'development' });
  const r1base = makeRival('r1', [os1, app1, dev], { cash: 500_000, valuation: 1e6, rpRate: { hardware: 100, software: 40, networking: 0, data: 0, design: 0 }, ...over.rival });
  const r1 = withNodes(r1base, ['t1', 't2', 'owned1', 'docA', 'lockedY'].map((id) => NODES.byId.get(id) as TechNode), 0, DATA);
  const r2 = makeRival('r2', [makeRivalProduct({ id: 'app2', categoryId: 'app', componentIds: ['core1'], platformId: 'os1' })], { valuation: 5e6 });
  const papp = liveProduct({ id: 'papp', categoryId: 'app', componentIds: ['core1'], platformId: 'os1', price: 30 });
  const g = marketGame(DATA, [papp], [r1, r2]);
  const research = {
    ...g.research,
    owned: { ...g.research.owned, acq: 0, owned1: 0 },
    locked: { lockedY: 'g2' },
    unlocked: { ...g.research.unlocked, features: ['acquisitions' as const] },
  };
  const s: GameState = { ...g, research, company: { ...g.company, cash: 1e7, debtCapacity: 100 }, events: { ...g.events, queue: [] } };
  return { s, ctx: makeContext(s, DATA, over.balance ?? BALANCE) };
}

const rivalOf = (s: GameState, id: string): RivalState => s.rivals.find((r) => r.id === id) as RivalState;

describe('§8.9 acquireRival', () => {
  it('transfers techs (not doctrines/locked/owned), products with their ids, cash, an integration; the rival is acquired', () => {
    const { s, ctx } = deal();
    deepFreeze(s); // the deal never mutates its input
    const r = applyAction(s, { type: 'acquireRival', rivalId: 'r1', payment: 'cash' }, ctx);
    expect(r.error).toBeNull();
    const out = r.state;
    const price = 1e6 * (1 + 0.4);
    // techs
    expect(out.research.owned.t1).toBe(s.tick);
    expect(out.research.owned.t2).toBe(s.tick);
    expect(out.research.owned.docA).toBeUndefined();
    expect(out.research.owned.lockedY).toBeUndefined();
    expect(out.research.purchasedCount).toBe(s.research.purchasedCount + 2);
    // products: live ones keep their ids, the one in development is dropped; hosted products still resolve
    const ids = out.products.map((p) => p.id);
    expect(ids).toEqual(['papp', 'os1', 'app1']);
    expect(out.products.find((p) => p.id === 'os1')?.stage).toBe('maturity');
    const liveIds = new Set([...out.products.map((p) => p.id), ...out.rivals.filter((x) => x.status === 'active').flatMap((x) => x.products.map((p) => p.id))]);
    for (const p of [...out.products, ...out.rivals.flatMap((x) => x.products)]) if (p.platformId !== null) expect(liveIds.has(p.platformId)).toBe(true);
    expect(() => runMarket(out, 2, DATA)).not.toThrow();
    // rival
    const r1 = rivalOf(out, 'r1');
    expect(r1.status).toBe('acquired');
    expect(r1.acquiredBy).toBe('player');
    expect(r1.products).toEqual([]);
    // money and costs
    expect(out.company.cash).toBeCloseTo(1e7 - price + 500_000, 6);
    expect(out.company.techDebt).toBeCloseTo(M.integrationDebtFrac * 100, 9);
    expect(out.company.winsLosses).toBe(-M.integrationMorale);
    expect(out.company.reputation.investor).toBeCloseTo(s.company.reputation.investor - M.overpayRep * (0.4 - M.fairPremium), 9);
    const it = out.finance.integrations[0];
    expect(it?.rpRate.hardware).toBe(50);
    expect(it?.rpRate.software).toBe(20);
    expect(it?.initialRp).toBe(70);
    expect(it?.weeklyCost).toBeCloseTo(70 * rivalRpPrice(1, BALANCE), 9);
  });

  it('integration RP is banked, decays 1%/week and ends below 5% of the start', () => {
    const { s, ctx } = deal();
    let cur = applyAction(s, { type: 'acquireRival', rivalId: 'r1', payment: 'cash' }, ctx).state;
    const bank0 = cur.research.banks.hardware;
    cur = { ...financeSystem(cur, ctx), tick: cur.tick + 1 };
    expect(cur.research.banks.hardware).toBeCloseTo(bank0 + 50, 9);
    expect(cur.finance.integrations[0]?.rpRate.hardware).toBeCloseTo(50 * 0.99, 9);
    // 0.99^k < 0.05 first at k = 299.
    for (let k = 1; k < 298; k++) cur = { ...financeSystem(cur, ctx), tick: cur.tick + 1 };
    expect(cur.finance.integrations).toHaveLength(1);
    cur = { ...financeSystem(cur, ctx), tick: cur.tick + 1 };
    expect(cur.finance.integrations).toHaveLength(0);
  });

  it('antitrust: a combined 70% segment share blocks the deal; 50% queues an investigation', () => {
    const { s, ctx } = deal();
    const blocked = { ...s, market: { ...s.market, segmentShares: { home: { player: 0.4, r1: 0.31 } } } };
    const r = applyAction(blocked, { type: 'acquireRival', rivalId: 'r1', payment: 'cash' }, ctx);
    expect(r.error).toMatch(/Antitrust/);
    expect(r.state).toBe(blocked);
    const probe = { ...s, market: { ...s.market, segmentShares: { home: { player: 0.3, r1: 0.25 } } } };
    const ok = applyAction(probe, { type: 'acquireRival', rivalId: 'r1', payment: 'cash' }, ctx).state;
    expect((ok.events as unknown as { queue: { eventId: string }[] }).queue.map((q) => q.eventId)).toEqual(['antitrust_investigation']);
  });

  it('rejects: no capability, not enough cash, stock while private, unbuyable or gone rivals', () => {
    const { s, ctx } = deal();
    const no = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, features: [] } } };
    expect(applyAction(no, { type: 'acquireRival', rivalId: 'r1', payment: 'cash' }, ctx).error).toMatch(/Acquisitions/);
    expect(applyAction({ ...s, company: { ...s.company, cash: 10 } }, { type: 'acquireRival', rivalId: 'r1', payment: 'cash' }, ctx).error).toMatch(/cash/);
    expect(applyAction(s, { type: 'acquireRival', rivalId: 'r1', payment: 'stock' }, ctx).error).toMatch(/public/);
    const oc = { ...s, rivals: s.rivals.map((r) => (r.id === 'r2' ? { ...r, archetype: 'openCollective' as const } : r)) };
    expect(applyAction(oc, { type: 'acquireRival', rivalId: 'r2', payment: 'cash' }, ctx).error).toMatch(/can't be bought/);
    expect(applyAction(s, { type: 'acquireRival', rivalId: 'zz', payment: 'cash' }, ctx).error).not.toBeNull();
    expect(applyAction(s, { type: 'acquireRival', rivalId: 'r1', payment: 'bitcoin' as never }, ctx).error).not.toBeNull();
  });

  it('stock deals dilute the founder and issue shares at the market price; grudge and distress move the price', () => {
    const { s, ctx } = deal();
    const pubState = {
      ...s,
      finance: {
        ...s.finance,
        stage: 'public' as const,
        public: { ipoTick: 0, shares: 1e6, marketCap: 1e8, sentiment: 1, trendRevenue: 0, trendMargin: 0, expectedRevenue: 0, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 0 },
      },
    };
    const out = applyAction(pubState, { type: 'acquireRival', rivalId: 'r1', payment: 'stock' }, ctx).state;
    const d = 1.4e6 / (1e8 + 1.4e6);
    expect(out.finance.founderEquity).toBeCloseTo(1 - d, 12);
    expect(out.finance.public?.shares).toBeCloseTo(1e6 + 1.4e6 / 100, 6);
    expect(out.company.cash).toBeCloseTo(1e7 + 500_000, 6);
    const angry = deal({ rival: { grudge: 50 } });
    expect(acquisitionOptions(angry.s, angry.ctx).find((q) => q.rivalId === 'r1')?.price).toBeCloseTo(1e6 * (1 + 0.4 + M.premiumGrudge * 0.5), 6);
    const broke = deal({ rival: { cash: 100, spend: { rd: 0, dev: 0, marketing: 0, sales: 0, fulfillment: 0, overhead: 0, total: 1000 } } });
    const q = acquisitionOptions(broke.s, broke.ctx).find((x) => x.rivalId === 'r1');
    expect(q?.distressed).toBe(true);
    expect(q?.price).toBeCloseTo(1.4e6 * M.distressDiscount, 6);
  });

  it('products past maxProducts: the lowest-revenue incoming ones are shut down', () => {
    const bal: Balance = { ...BALANCE, products: { ...BALANCE.products, maxProducts: 2 } };
    const { s, ctx } = deal({ balance: bal });
    const out = applyAction(s, { type: 'acquireRival', rivalId: 'r1', payment: 'cash' }, ctx).state;
    expect(out.products.map((p) => p.id)).toEqual(['papp', 'os1']);
  });
});

describe('M27 §2 acquisitions booked pro forma', () => {
  it("revenueEma and every revQ entry rise by the target's, aligned from the newest close (missing → its revenueEma)", () => {
    const out = proFormaRevenue({ revenueEma: 150, revQ: [100, 110, 120, 130, 140] }, { revenueEma: 50, revQ: [40, 45, 48] });
    expect(out).toEqual({ revenueEma: 200, revQ: [150, 160, 160, 175, 188] });
    expect(proFormaRevenue({ revenueEma: 10, revQ: [] }, { revenueEma: 5, revQ: [1, 2] })).toEqual({ revenueEma: 15, revQ: [] });
  });

  it('bought revenue never shows up as growth: a target growing at your pace leaves growthAdj unchanged', () => {
    const mine = { revenueEma: 1.5e6, revQ: [1e6, 1.1e6, 1.2e6, 1.3e6, 1.4e6] };
    const theirs = { revenueEma: 0.75e6, revQ: mine.revQ.map((x) => x / 2) };
    const pf = proFormaRevenue(mine, theirs);
    for (const qf of [0, 0.5]) {
      expect(growthTerm(pf.revenueEma, pf.revQ, qf, BALANCE.finance).growthAdj).toBeCloseTo(growthTerm(mine.revenueEma, mine.revQ, qf, BALANCE.finance).growthAdj, 12);
    }
    // Without pro forma the same deal would read as +50% growth.
    expect(growthTerm(pf.revenueEma, mine.revQ, 0, BALANCE.finance).growth).toBeGreaterThan(growthTerm(mine.revenueEma, mine.revQ, 0, BALANCE.finance).growth + 0.4);
  });

  /**
   * A public player (flat $3M/wk, cash under a year of revenue) buys r1 (flat $0.5M/wk, $5M cash, no research team)
   * at zero premium, the rival valued at the player's own multiple. Returns the market cap the week before and the
   * week after the deal (the market books the acquired revenue).
   */
  function fairDeal(sentiment: number): { before: number; after: number; rivalOperating: number } {
    const EXACT: Balance = { ...BALANCE, finance: { ...BALANCE.finance, stockVol: 0, sentimentRevert: 0, ipo: { ...BALANCE.finance.ipo, publicCost: 0 } } };
    const rp = 3e6;
    const rr = 0.5e6;
    const { s: s0, ctx } = deal({ balance: EXACT, rival: { rpRate: { hardware: 0, software: 0, networking: 0, data: 0, design: 0 }, cash: 5e6, revenueEma: rr, revQ: [rr, rr, rr, rr, rr] } });
    const flat = [rp, rp, rp, rp, rp];
    const pub = { ipoTick: 0, shares: 1e6, marketCap: 1, sentiment, trendRevenue: 0, trendMargin: 0, expectedRevenue: 0, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 0 };
    const zero = { salaries: 0, rent: 0, compute: 0, other: 0, contracts: 0, total: 0 };
    let s: GameState = {
      ...s0,
      tick: 5,
      company: { ...s0.company, cash: 140e6, burn: zero, revenueLastWeek: rp, cogsLastWeek: 0, marketingLastWeek: 0 },
      finance: { ...s0.finance, public: pub, stage: 'public', revenueEma: rp, revQ: flat, quarters: [] },
    };
    s = financeSystem(s, ctx);
    const before = s.finance.valuation;
    const rivalOperating = rr * 52 * s.finance.valuationParts.multiple;
    const price = rivalOperating + 5e6;
    s = { ...s, tick: 6, rivals: s.rivals.map((r) => (r.id === 'r1' ? { ...r, valuation: price } : r)) };
    const r = acquireRivalDeal(s, 'r1', { payment: 'cash', price }, ctx);
    expect(r.error).toBeNull();
    s = r.state;
    expect(s.finance.revenueEma).toBe(rp + rr);
    expect(s.finance.revQ).toEqual(flat.map((x) => x + rr));
    s = financeSystem({ ...s, company: { ...s.company, revenueLastWeek: rp + rr } }, ctx);
    return { before, after: s.finance.valuation, rivalOperating };
  }

  it('a fair deal (zero premium, equal multiples) leaves market cap within ±2% the next tick at sentiment 1', () => {
    const { before, after } = fairDeal(1);
    expect(Math.abs(after / before - 1)).toBeLessThan(0.02);
  });

  it('at sentiment 1.8 the deal changes value by ≈ rival operating × (S − 1) + its cash − price, not −price × S', () => {
    const { before, after, rivalOperating } = fairDeal(1.8);
    const delta = after - before;
    expect(delta).toBeGreaterThan(0);
    expect(delta / (rivalOperating * 0.8)).toBeCloseTo(1, 1);
  });
});

describe('M29: an acquisition books only the revenue of the products it keeps', () => {
  it('the product cap drops app1 ($100/wk of $1,000): 90% of the rival\'s booked revenue moves', () => {
    const CAP: Balance = { ...BALANCE, products: { ...BALANCE.products, maxProducts: 2 } };
    const rq = [800, 850, 900, 950, 1000];
    const { s, ctx } = deal({ balance: CAP, rival: { revenueEma: 1000, revQ: rq } });
    const f0 = { ...s.finance, revenueEma: 5000, revQ: [5000, 5000, 5000, 5000, 5000] };
    const s0: GameState = { ...s, finance: f0 };
    const out = acquireRivalDeal(s0, 'r1', { payment: 'cash', price: null }, ctx);
    expect(out.error).toBeNull();
    expect(out.state.products.map((p) => p.id)).toEqual(['papp', 'os1']);
    expect(out.state.finance.revenueEma).toBeCloseTo(5000 + 0.9 * 1000, 9); // M28 booked all 1,000
    expect(out.state.finance.revQ).toEqual(rq.map((x) => 5000 + 0.9 * x));
    // With room for both products, everything moves (unchanged).
    const all = acquireRivalDeal(s0, 'r1', { payment: 'cash', price: null }, deal({ rival: { revenueEma: 1000, revQ: rq } }).ctx);
    expect(all.state.finance.revenueEma).toBeCloseTo(6000, 9);
    expect(keptRevenueFrac([], [])).toBe(1);
  });
});

describe('startups and integrations', () => {
  it('quarterly deal flow (era ≥ 2): 1–2 of the 5 cheapest startable nodes, priced from RP; buying adds techs and a team', () => {
    const { s: s0, ctx } = deal();
    // A company worth nothing yet: the rule price binds (M27 §1.3; the value-scaled price is in midlate.test.ts).
    const s = { ...s0, world: { ...s0.world, era: 2 }, finance: { ...s0.finance, valuation: 0 } };
    const out = refreshStartupDeals(s, ctx);
    expect(out.finance.startupDeals).toHaveLength(1);
    const d = out.finance.startupDeals[0];
    if (!d) throw new Error('no deal');
    expect(d.nodeIds.length).toBeGreaterThanOrEqual(1);
    expect(d.nodeIds.length).toBeLessThanOrEqual(2);
    for (const id of d.nodeIds) expect(NODES.byId.get(id)?.discipline).toBe(d.discipline);
    const rpPrice = rivalRpPrice(2, BALANCE);
    const rp = M.startups.rpShare * (BALANCE.rivals.refRp[1] ?? 0);
    const techCost = d.nodeIds.reduce((a, id) => a + nodeCost(NODES.byId.get(id) as TechNode, s.research, 2, BALANCE.research, ctx.diff), 0);
    expect(d.rpRate).toBeCloseTo(rp, 9);
    expect(d.price).toBeCloseTo((techCost * rpPrice + rp * rpPrice * M.startups.rpWeeks) * M.startups.premium, 6);
    expect(d.rulePrice).toBe(d.price);
    expect(d.expiresTick).toBe(s.tick + M.startups.lifeWeeks);
    // Era 1 or without the capability: no deals.
    expect(refreshStartupDeals(s0, ctx).finance.startupDeals).toEqual([]);
    // Buying it.
    const b = applyAction(out, { type: 'buyStartup', dealId: d.id }, ctx);
    expect(b.error).toBeNull();
    for (const id of d.nodeIds) expect(b.state.research.owned[id]).toBe(s.tick);
    expect(b.state.research.purchasedCount).toBe(s.research.purchasedCount + d.nodeIds.length);
    expect(b.state.company.cash).toBeCloseTo(out.company.cash - d.price, 6);
    expect(b.state.company.winsLosses).toBe(-M.startups.morale);
    expect(b.state.finance.startupDeals).toEqual([]);
    const it = b.state.finance.integrations[0];
    expect(it?.rpRate[d.discipline]).toBe(d.rpRate);
    // Ending an integration costs severance.
    const e = applyAction(b.state, { type: 'endIntegration', integrationId: it?.id ?? '' }, ctx).state;
    expect(e.finance.integrations).toEqual([]);
    expect(e.company.cash).toBeCloseTo(b.state.company.cash - M.integrationSeveranceWeeks * (it?.weeklyCost ?? 0), 6);
    expect(applyAction(b.state, { type: 'buyStartup', dealId: d.id }, ctx).error).toMatch(/no longer/);
  });

  it('deals expire at the next quarter close', () => {
    const { s: s0, ctx } = deal();
    const s = refreshStartupDeals({ ...s0, world: { ...s0.world, era: 2 } }, ctx);
    const later = refreshStartupDeals({ ...s, tick: s.tick + M.startups.lifeWeeks }, ctx);
    expect(later.finance.startupDeals.map((d) => d.id)).not.toContain(s.finance.startupDeals[0]?.id);
  });
});

describe('§8.10 buyouts and rival offers', () => {
  it('solicitBuyout: richest bidder at valuation × (1 + 0.25 × rep/50), rep −3; acceptBuyout ends the run as a sale', () => {
    const { s, ctx } = deal();
    const rep = s.company.reputation.investor;
    const r = applyAction(s, { type: 'solicitBuyout' }, ctx);
    expect(r.error).toBeNull();
    const offer = r.state.finance.buyoutOffer;
    expect(offer?.price).toBeCloseTo(s.finance.valuation * (1 + (0.25 * rep) / 50), 6);
    expect(offer?.rivalId).toBe('r2'); // r1 ($500k) can't pay
    expect(r.state.company.reputation.investor).toBe(rep - M.solicitRep);
    expect(r.state.company.winsLosses).toBe(-M.solicitMorale);
    expect(applyAction(r.state, { type: 'solicitBuyout' }, ctx).error).toMatch(/already/);
    const sold = applyAction(r.state, { type: 'acceptBuyout' }, ctx);
    expect(sold.error).toBeNull();
    expect(sold.state.status).toBe('lost');
    expect(sold.state.outcome).toEqual({ kind: 'defeat', reason: 'sold', tick: s.tick });
    expect(rivalOf(sold.state, 'r2').cash).toBeCloseTo(rivalOf(s, 'r2').cash - (offer?.price ?? 0), 3);
  });

  it('private equity bids at a discount when no rival can pay; offers lapse into a cooldown', () => {
    const { s: s0, ctx } = deal();
    const s = { ...s0, rivals: s0.rivals.map((r) => ({ ...r, cash: 1 })) };
    const q = buyoutQuote(s, ctx);
    expect(q.rivalId).toBeNull();
    expect(q.price).toBeCloseTo(s.finance.valuation * (1 + (0.25 * s.company.reputation.investor) / 50) * M.peDiscount, 6);
    const asked = applyAction(s, { type: 'solicitBuyout' }, ctx).state;
    let cur = asked;
    for (let k = 0; k <= M.offerWeeks; k++) cur = { ...financeSystem(cur, ctx), tick: cur.tick + 1 };
    expect(cur.finance.buyoutOffer).toBeNull();
    expect(cur.finance.buyoutCooldownUntil).toBe(asked.tick + M.offerWeeks + M.buyoutCooldown);
    expect(applyAction(cur, { type: 'solicitBuyout' }, ctx).error).toMatch(/listen again/);
    expect(applyAction(cur, { type: 'acceptBuyout' }, ctx).error).toMatch(/no buyout offer/);
    expect(financeSummary(cur, ctx).buyout.blocked).toMatch(/listen again/);
  });

  it('accepting a sale re-checks that the buyer can still pay (rival offers and solicited buyouts)', () => {
    const { s, ctx } = deal();
    const real = makeContext(s, gameData, BALANCE);
    const q = queueOffer(s, { kind: 'buyout', eventId: 'rival_acquisition_offer', rivalId: 'r2', employeeId: null, productId: null, amount: 2e6 }, real);
    const offer = waitingOffers(q.events)[0];
    if (!offer) throw new Error('offer not queued');
    const accept = gameData.events.find((e) => e.id === 'rival_acquisition_offer')?.choices[1] as EventChoice;
    // The rival spent its cash meanwhile: Accept is unavailable and resolving it changes nothing.
    const poor = { ...q, rivals: q.rivals.map((r) => (r.id === 'r2' ? { ...r, cash: 1e6 } : r)) };
    const status = choiceStatus(poor, accept, offer.params, real);
    expect(status.available).toBe(false);
    expect(status.reason).toMatch(/can no longer pay/);
    const r = resolveOffer(poor, offer.id, 1, real);
    expect(r.error).toMatch(/can no longer pay/);
    expect(r.state).toBe(poor);
    // With the money: the sale goes through and the rival pays.
    const ok = resolveOffer(q, offer.id, 1, real);
    expect(ok.state.outcome).toEqual({ kind: 'defeat', reason: 'sold', tick: s.tick });
    expect(rivalOf(ok.state, 'r2').cash).toBeCloseTo(rivalOf(q, 'r2').cash - 2e6, 3);
    // Solicited buyouts too.
    const asked = applyAction(s, { type: 'solicitBuyout' }, ctx).state;
    const broke = { ...asked, rivals: asked.rivals.map((x) => ({ ...x, cash: 0 })) };
    expect(applyAction(broke, { type: 'acceptBuyout' }, ctx).error).toMatch(/can no longer pay/);
  });

  it('a distressed rival is offered once; buying it uses the acquireRival rules at the asking price, passing lets another absorb it', () => {
    const real = gameData;
    const STARTING = real.techTree.filter((n) => n.starting);
    const mk = (id: string, over: Partial<RivalState>): RivalState => withNodes(makeRival(id, [], { archetype: 'incumbent', ...over }), STARTING, 0, real);
    const g = marketGame(real, [], [mk('weak', { cash: 1_000, valuation: 2e6, revenueEma: 0 }), mk('big', { cash: 1e10, valuation: 1e9 })]);
    const s0: GameState = {
      ...g,
      world: { ...g.world, era: 1 },
      company: { ...g.company, cash: 1e8 },
      research: { ...g.research, unlocked: { ...g.research.unlocked, features: ['acquisitions'] } },
    };
    const ctx = makeContext(s0, real, BALANCE);
    const s1 = { ...rivalsSystem(s0, ctx), tick: s0.tick + 1 };
    const offer = waitingOffers(s1.events).find((o) => offerKindOf(o.eventId) === 'distressSale');
    expect(offer?.eventId).toBe('distressed_rival_sale');
    expect(offer?.params.amount).toBeCloseTo(2e6 * BALANCE.rivals.fireSaleMult, 6);
    expect(rivalOf(s1, 'weak').distressOffered).toBe(true);
    expect(rivalOf(s1, 'big').distressOffered).toBe(false);
    // Only once.
    const s2 = { ...rivalsSystem(s1, ctx), tick: s1.tick + 1 };
    expect(waitingOffers(s2.events).filter((o) => offerKindOf(o.eventId) === 'distressSale')).toHaveLength(1);
    if (!offer) return;
    const bought = resolveOffer(s1, offer.id, 1, ctx);
    expect(bought.error).toBeNull();
    expect(rivalOf(bought.state, 'weak').acquiredBy).toBe('player');
    expect(bought.state.company.cash).toBeLessThanOrEqual(1e8 - (offer.params.amount ?? 0) + Math.max(0, rivalOf(s1, 'weak').cash) + 1e-6);
    const passed = resolveOffer(s1, offer.id, 0, ctx);
    expect(passed.error).toBeNull();
    expect(rivalOf(passed.state, 'weak').status).toBe('acquired');
    expect(rivalOf(passed.state, 'weak').acquiredBy).toBe('big');
    // Without the capability no offer is made.
    const none = { ...s0, research: { ...s0.research, unlocked: { ...s0.research.unlocked, features: [] } } };
    expect(waitingOffers(rivalsSystem(none, ctx).events).some((o) => offerKindOf(o.eventId) === 'distressSale')).toBe(false);
  });
});

describe('M24 F17 unavailable reasons', () => {
  it('names the unlocking technology and the archetype rule', () => {
    const { s, ctx } = deal();
    const no = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, features: [] } } };
    const q = acquisitionQuote(no, 'r1', { payment: 'cash', price: null }, ctx);
    expect(q?.blocked).toMatch(/research "ACQ"/);
    expect(q?.blocked).toMatch(/\(Hardware, era 1\)/);
    const oc = { ...s, rivals: s.rivals.map((r) => (r.id === 'r2' ? { ...r, archetype: 'openCollective' as const } : r)) };
    const b = acquisitionQuote(oc, 'r2', { payment: 'cash', price: null }, ctx)?.blocked;
    expect(b).toMatch(/is an open collective/);
    // M30 D6: only open collectives stay unbuyable by the player.
    expect(b).toMatch(/open collectives can't be bought/);
    expect(b).not.toMatch(/fast followers/);
  });
});

// --- M27 chunk 3 (midlate-game.md §8 tests 6–7) ----------------------------------------------------------------

describe('M27 §8.6 strategic stakes', () => {
  const S = M.stakes;

  it('buy 0.1 → price 0.1 × V × (1.1 + grudge term); the rival keeps its cash; the stake counts 1× in the value', () => {
    const { s: s0, ctx } = deal({ rival: { grudge: 40 } });
    const s = deepFreeze(s0);
    const r = applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: 0.1 }, ctx);
    expect(r.error).toBeNull();
    const price = 0.1 * 1e6 * (1 + S.premium + (M.premiumGrudge * 40) / BALANCE.rivals.grudgeMax);
    expect(r.state.company.cash).toBeCloseTo(1e7 - price, 6);
    expect(rivalOf(r.state, 'r1').cash).toBe(500_000);
    expect(r.state.finance.stakes).toMatchObject([{ rivalId: 'r1', frac: 0.1, tick: s.tick }]);
    expect(r.state.finance.stakes[0]?.cost).toBeCloseTo(price, 6);
    // The next mark counts frac × rival value at 1×.
    expect(financeSystem(r.state, ctx).finance.valuationParts.stakeValue).toBeCloseTo(0.1 * rivalOf(r.state, 'r1').valuation, 6);
    // A second slice adds up (no float drift: 0.1 + 0.05 = 0.15).
    const r2 = applyAction(r.state, { type: 'buyStake', rivalId: 'r1', frac: 0.05 }, ctx);
    expect(r2.error).toBeNull();
    expect(r2.state.finance.stakes[0]?.frac).toBe(0.15);
  });

  it('stakes join cash in the idle pool (review fix): a public company with excess cash buying at premium 0 keeps its market cap', () => {
    const zero = structuredClone<Balance>(BALANCE);
    zero.finance.mna.stakes.premium = 0;
    const { s: s0, ctx } = deal({ balance: zero });
    const pub = { sentiment: 1.3 } as unknown as NonNullable<GameState['finance']['public']>;
    // $10M cash against a tiny revenue: almost all of it is excess, counted at excessCashWeight.
    const s: GameState = { ...s0, finance: { ...s0.finance, stage: 'public', public: pub, revenueEma: 1000 } };
    const capOf = (g: GameState): number => markParts(valuationOf(playerValuationInput(g, zero), g.world.era, g.world.macro.valuation, zero), 1.3, true, zero).value;
    const before = capOf(s);
    const out = applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: 0.3 }, ctx);
    expect(out.error).toBeNull();
    expect(out.state.company.cash).toBeCloseTo(1e7 - 0.3 * 1e6, 6);
    expect(capOf(out.state)).toBeCloseTo(before, 4);
    // The quote's now / after figures agree (the premium is the only cost).
    const q = stakeQuote(s, 'r1', 0.3, ctx);
    expect(q?.valueAfter).toBeCloseTo(q?.valueNow ?? NaN, 4);
    // With the default premium the value drops by the premium, counted at the excess weight.
    const q1 = stakeQuote(s, 'r1', 0.3, makeContext(s, DATA, BALANCE));
    expect((q1?.valueNow ?? 0) - (q1?.valueAfter ?? 0)).toBeCloseTo(0.3 * 1e6 * S.premium * BALANCE.finance.excessCashWeight, 4);
  });

  it('the value rows add up with a stake in the idle pool, including a stake larger than the working cash', () => {
    const parts = markParts({ ...valuationOf({ revenueEma: 100, revQ: [], quarterFrac: 0, investorRep: 50, netMargin: 0, cash: 2e5, debt: 0, techs: 0, liveProducts: 0, stakeValue: 5e6 }, 3, 1, BALANCE) }, 1.2, true, BALANCE);
    const rows = companyValueRows(parts, true, BALANCE);
    const sum = rows.rows.reduce((a, r) => a + r.amount, 0);
    expect(sum).toBeCloseTo(rows.total, 4);
    expect(rows.rows.find((r) => r.id === 'cash')?.amount).toBeCloseTo(2e5 - Math.min(2e5, parts.excessCash), 6);
    expect(rows.rows.find((r) => r.id === 'excessCash')?.label).toMatch(/Excess cash and stakes/);
    expect(rows.rows.find((r) => r.id === 'stakes')?.amount).toBeGreaterThanOrEqual(0);
  });

  it('rejects bad slices, non-stakeable archetypes, a missing capability, too little cash and the antitrust block', () => {
    const { s, ctx } = deal();
    expect(applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: 0.07 }, ctx).error).toMatch(/steps of 5%/);
    expect(applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: 0 }, ctx).error).toMatch(/steps/);
    const oc = { ...s, rivals: s.rivals.map((x) => (x.id === 'r1' ? { ...x, archetype: 'openCollective' as const } : x)) };
    expect(applyAction(oc, { type: 'buyStake', rivalId: 'r1', frac: 0.05 }, ctx).error).toMatch(/no outside investors/);
    const noCap = { ...s, research: { ...s.research, unlocked: { ...s.research.unlocked, features: [] } } };
    expect(applyAction(noCap, { type: 'buyStake', rivalId: 'r1', frac: 0.05 }, ctx).error).toMatch(/Acquisitions capability/);
    const poor = { ...s, company: { ...s.company, cash: 1 } };
    expect(applyAction(poor, { type: 'buyStake', rivalId: 'r1', frac: 0.05 }, ctx).error).toMatch(/Not enough cash/);
    const blocked = { ...s, market: { ...s.market, segmentShares: { home: { player: 0.4, r1: 0.31 } } } };
    expect(applyAction(blocked, { type: 'buyStake', rivalId: 'r1', frac: 0.05 }, ctx).error).toMatch(/Antitrust/);
  });

  it('max 0.45 (a whole number of steps): 0.45 is allowed, the next step is refused with the cap and the holding', () => {
    expect(S.max).toBe(0.45);
    const { s, ctx } = deal();
    let cur = applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: S.max }, ctx);
    expect(cur.error).toBeNull();
    expect(cur.state.finance.stakes[0]?.frac).toBe(S.max);
    cur = applyAction(cur.state, { type: 'buyStake', rivalId: 'r1', frac: S.step }, ctx);
    expect(cur.error).toBe('A stake is capped at 45% (you hold 45%).');
  });

  it('sell: frac × value × (1 − sellDiscount); the stake is removed', () => {
    const { s, ctx } = deal();
    const bought = applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: 0.2 }, ctx).state;
    const sold = applyAction(bought, { type: 'sellStake', rivalId: 'r1' }, ctx);
    expect(sold.error).toBeNull();
    expect(sold.state.company.cash).toBeCloseTo(bought.company.cash + 0.2 * 1e6 * (1 - S.sellDiscount), 6);
    expect(sold.state.finance.stakes).toEqual([]);
    expect(applyAction(sold.state, { type: 'sellStake', rivalId: 'r1' }, ctx).error).toMatch(/no stake/);
  });

  it('a stake ≥ 0.15 is a board seat: rival grudge ≤ 20 after a poach (at the next rivals step); below it, no clamp', () => {
    const { s, ctx } = deal();
    const seat = applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: S.seatAt }, ctx).state;
    const poached = { ...seat, rivals: seat.rivals.map((x) => (x.id === 'r1' ? { ...x, grudge: 60 } : x)) };
    const poach = applyAction(poached, { type: 'poachFromRival', rivalId: 'r1', role: 'engineer' }, ctx);
    expect(poach.error).toBeNull();
    const after = poach.state;
    expect(rivalOf(after, 'r1').grudge).toBe(60 + BALANCE.rivals.grudge.poach);
    expect(rivalOf(rivalsSystem(after, ctx), 'r1').grudge).toBeLessThanOrEqual(S.seatGrudgeCap);
    const small = applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: 0.1 }, ctx).state;
    const angry = { ...small, rivals: small.rivals.map((x) => (x.id === 'r1' ? { ...x, grudge: 60 } : x)) };
    expect(rivalOf(rivalsSystem(angry, ctx), 'r1').grudge).toBeGreaterThan(S.seatGrudgeCap);
  });

  it('fates: the rival dies → 0 and a log line; absorbed → frac × the absorb price; bought by the player → (1 − frac) × the rule price', () => {
    const { s, ctx } = deal();
    const held = applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: 0.2 }, ctx).state;
    // Dies.
    const dead = { ...held, rivals: held.rivals.map((x) => (x.id === 'r1' ? { ...x, status: 'dead' as const } : x)) };
    const afterDeath = financeSystem(dead, ctx);
    expect(afterDeath.finance.stakes).toEqual([]);
    expect(afterDeath.log.some((l) => l.kind === 'bad' && /R1 went out of business: your 20% stake/.test(l.text))).toBe(true);
    // Absorbed by r2 (the absorb price is valuation × (1 + acqPremium), rivalCore.absorbRival).
    const absorbed = { ...held, rivals: held.rivals.map((x) => (x.id === 'r1' ? { ...x, status: 'acquired' as const, acquiredBy: 'r2' } : x)) };
    const paid = 0.2 * 1e6 * (1 + BALANCE.rivals.arch.incumbent.acqPremium);
    const settled = settleStakes(absorbed, ctx);
    expect(settled.company.cash).toBeCloseTo(held.company.cash + paid, 6);
    expect(settled.finance.stakes).toEqual([]);
    // Bought by the player: pays (1 − frac) of the rule price; the stake is folded in and removed.
    const q = acquisitionQuote(held, 'r1', { payment: 'cash', price: null }, ctx);
    expect(q?.price).toBeCloseTo(0.8 * 1e6 * (1 + 0.4), 6);
    expect(q?.stake).toBe(0.2);
    const bought = applyAction(held, { type: 'acquireRival', rivalId: 'r1', payment: 'cash' }, ctx);
    expect(bought.error).toBeNull();
    expect(bought.state.finance.stakes).toEqual([]);
    expect(bought.state.company.cash).toBeCloseTo(held.company.cash - 0.8 * 1.4e6 + 500_000, 6);
  });

  it('stake quotes name the seat and the room left; a dead rival cannot be sold into', () => {
    const { s, ctx } = deal();
    const q = stakeQuote(s, 'r1', 0.15, ctx);
    expect(q?.seat).toBe(true);
    expect(q?.room).toBeCloseTo(0.45, 9);
    expect(stakeQuote(s, 'r1', 0.1, ctx)?.seat).toBe(false);
    const held = applyAction(s, { type: 'buyStake', rivalId: 'r1', frac: 0.1 }, ctx).state;
    const dead = { ...held, rivals: held.rivals.map((x) => (x.id === 'r1' ? { ...x, status: 'dead' as const } : x)) };
    expect(applyAction(dead, { type: 'sellStake', rivalId: 'r1' }, ctx).error).toMatch(/no longer in business/);
  });
});

describe('M27 §8.7 startup price scaled to the buyer', () => {
  it('early → the rule price; a big buyer → valueFrac × valuation × share of RP', () => {
    const { s: s0, ctx } = deal();
    const early = { ...s0, world: { ...s0.world, era: 2 }, finance: { ...s0.finance, valuation: 1 } };
    const d0 = refreshStartupDeals(early, ctx).finance.startupDeals[0];
    if (!d0) throw new Error('no deal');
    expect(d0.price).toBe(d0.rulePrice);
    // A $20T company with 20k RP/week: price = 0.5 × 2e13 × rp / (20000 + rp).
    const big = {
      ...early,
      company: { ...early.company, rpRate: { hardware: 10_000, software: 5_000, networking: 5_000, data: 0, design: 0 } },
      finance: { ...early.finance, valuation: 2e13 },
    };
    const d = refreshStartupDeals(big, ctx).finance.startupDeals[0];
    if (!d) throw new Error('no deal');
    const expected = (M.startups.valueFrac * 2e13 * d.rpRate) / (20_000 + d.rpRate);
    expect(d.price).toBeCloseTo(expected, 3);
    expect(d.price).toBeGreaterThan(d.rulePrice ?? Infinity);
    // Integrations count toward the buyer's RP.
    const withInt = { ...big, finance: { ...big.finance, integrations: [{ id: 'i', source: 'x', rpRate: { hardware: 0, software: 0, networking: 0, data: 10_000, design: 0 }, initialRp: 10_000, weeklyCost: 0 }] } };
    const d2 = refreshStartupDeals(withInt, ctx).finance.startupDeals[0];
    expect(d2?.price).toBeCloseTo((M.startups.valueFrac * 2e13 * d.rpRate) / (30_000 + d.rpRate), 3);
  });
});

describe('M27 §1.3 startup price term', () => {
  it('names the binding term: rule price, size, or a pre-M27 deal without rulePrice', () => {
    expect(startupPriceTerm({ price: 1e6, rulePrice: 1e6 }, BALANCE).bySize).toBe(false);
    const big = startupPriceTerm({ price: 5e6, rulePrice: 1e6 }, BALANCE);
    expect(big.bySize).toBe(true);
    expect(big.text).toMatch(/50% of your company value/);
    expect(startupPriceTerm({ price: 5e6 }, BALANCE).bySize).toBe(false);
  });
});
