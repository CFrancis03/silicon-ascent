// M&A and exits (docs/specs/finance.md §4): buying rivals (cash or stock, antitrust, integration), startup
// deal flow, integrations (acquired RP that decays and costs salaries), soliciting and accepting buyouts,
// and selling the company (the scored 'sold' exit through victory.md's endRun). Pure; randomness only in
// deal generation, through ctx.rng.
import { gameData } from '../data';
import { withFounderEquity } from './equityLog';
import { nudgeInvestorRep, nudgeMorale, queueEvent } from './finance';
import * as formatModule from './format';
import * as logModule from './log';
import * as productsModule from './products';
import * as researchModule from './research';
import * as rivalCoreModule from './rivalCore';
import { SPRINT_NO_SALE } from './sprint';
import { endRun, playerRpRate } from './systems/victory';
import { debtOf, marketCapOf } from './valuation';
import * as typesModule from './types';
import type {
  Discipline,
  FinanceState,
  GameData,
  GameState,
  Integration,
  ProductState,
  RivalProduct,
  RivalState,
  Stake,
  StartupDeal,
  TechNode,
  TickContext,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { formatMoney } = formatModule;
const { appendLog } = logModule;
const { PLAYER_ID, activeProductCount, eraAt } = productsModule;
const { acquireNodes, isStartable, nodeCost } = researchModule;
const { absorbRival, rivalRpPrice, rivalRunway } = rivalCoreModule;
const { DISCIPLINES } = typesModule;

type ReadCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

/** Startup name suffixes (flavour text). */
const STARTUP_SUFFIXES = ['Labs', 'Systems', 'Logic', 'Works', 'Dynamics', 'Research'] as const;

function zeroRates(): Record<Discipline, number> {
  return { hardware: 0, software: 0, networking: 0, data: 0, design: 0 };
}

function hasAcquisitions(state: GameState): boolean {
  return state.research.unlocked.features.includes('acquisitions');
}

/** Message when the Acquisitions capability is missing; names the technology that unlocks it (M24 F17). */
function acquisitionsNeeded(data: GameData): string {
  const node = data.techTree.find((n) => n.effects.some((e) => e.kind === 'unlockFeature' && e.feature === 'acquisitions'));
  return node
    ? `You need the Acquisitions capability to buy companies: research "${node.name}" (${node.discipline.charAt(0).toUpperCase()}${node.discipline.slice(1)}, era ${String(node.era)}) in the Tech Tree.`
    : 'You need the Acquisitions capability (research) to buy companies.';
}

const ARCHETYPE_LABEL: Record<string, string> = {
  incumbent: 'incumbent',
  fastFollower: 'fast follower',
  blitzscaler: 'blitzscaler',
  openCollective: 'open collective',
  hardwareTitan: 'hardware titan',
};

/** Message when the rival's archetype never sells to the player; names the rule and the archetypes it covers (M24 F17, M30 D6). */
function neverSells(name: string, archetype: string, arch: Readonly<Record<string, { playerAcquirable: boolean }>>): string {
  const label = ARCHETYPE_LABEL[archetype] ?? archetype;
  const never = Object.keys(arch)
    .filter((k) => !arch[k]?.playerAcquirable)
    .map((k) => `${ARCHETYPE_LABEL[k] ?? k}s`);
  const list = never.length > 1 ? `${never.slice(0, -1).join(', ')} and ${never[never.length - 1] ?? ''}` : (never[0] ?? '');
  return `${name} is ${/^[aeiou]/.test(label) ? 'an' : 'a'} ${label}: ${list} can't be bought, at any price.`;
}

// --- selling the company -------------------------------------------------------------------------------------

/**
 * Sells the company for `price` to `buyerId` (a rival id, or null for a private-equity buyer): the rival pays,
 * and the run ends as a scored exit (`endRun` defeat 'sold'; founder wealth = price × founderEquity).
 */
export function sellCompany(state: GameState, price: number, buyerId: string | null, ctx: TickContext): GameState {
  if (state.status !== 'running') return state;
  const buyer = buyerId === null ? null : (state.rivals.find((r) => r.id === buyerId) ?? null);
  const paid = buyer ? { ...state, rivals: state.rivals.map((r) => (r === buyer ? { ...r, cash: r.cash - price } : r)) } : state;
  return endRun(
    paid,
    { kind: 'defeat', reason: 'sold', tick: state.tick },
    ctx,
    price,
    `${state.company.name} is sold to ${buyer?.name ?? 'a private-equity fund'} for ${formatMoney(price)}.`,
  );
}

/** M39 G: the run bans selling the company (meta.weekly.bans.sale, every weekly sprint). */
export function saleBanned(state: Pick<GameState, 'meta'>): boolean {
  return (state.meta as GameState['meta'] | undefined)?.weekly?.bans.sale === true;
}

/**
 * Why a sale to `buyerId` at `price` can't close now (null = it can): not in a weekly sprint (M39 G), and a rival
 * buyer must be active and able to pay.
 */
export function sellBlocked(state: GameState, price: number, buyerId: string | null): string | null {
  if (saleBanned(state)) return SPRINT_NO_SALE;
  if (buyerId === null) return null;
  const buyer = state.rivals.find((r) => r.id === buyerId);
  if (!buyer || buyer.status !== 'active') return 'The buyer is no longer in business.';
  if (buyer.cash < price) return `${buyer.name} can no longer pay ${formatMoney(price)}.`;
  return null;
}

// --- buyouts (solicitBuyout / acceptBuyout) ------------------------------------------------------------------------

export interface BuyoutQuote {
  /** null = private equity. */
  rivalId: string | null;
  price: number;
}

/**
 * What soliciting a buyout would bring now: price = valuation × (1 + buyoutPremium × investorRep / buyoutRepRef)
 * from the richest active rival (not the Open Collective) that can pay, else private equity at × peDiscount.
 */
export function buyoutQuote(state: GameState, ctx: Pick<TickContext, 'balance'>): BuyoutQuote {
  const M = ctx.balance.finance.mna;
  const price = state.finance.valuation * (1 + (M.buyoutPremium * state.company.reputation.investor) / M.buyoutRepRef);
  let bidder: RivalState | null = null;
  for (const r of state.rivals) {
    if (r.status !== 'active' || r.archetype === 'openCollective' || r.cash < price) continue;
    if (!bidder || r.cash > bidder.cash) bidder = r;
  }
  return bidder ? { rivalId: bidder.id, price } : { rivalId: null, price: price * M.peDiscount };
}

/** Why solicitBuyout isn't possible now (null = it is). */
export function solicitBuyoutBlocked(state: GameState): string | null {
  if (saleBanned(state)) return SPRINT_NO_SALE;
  const f = state.finance;
  if (f.buyoutOffer) return 'An offer is already on the table.';
  if (state.tick < f.buyoutCooldownUntil) return `Buyers will listen again in ${f.buyoutCooldownUntil - state.tick} weeks.`;
  return null;
}

export function solicitBuyout(state: GameState, ctx: TickContext): { state: GameState; error: string | null } {
  const blocked = solicitBuyoutBlocked(state);
  if (blocked) return { state, error: blocked };
  const M = ctx.balance.finance.mna;
  const q = buyoutQuote(state, ctx);
  let s: GameState = { ...state, finance: { ...state.finance, buyoutOffer: { rivalId: q.rivalId, price: q.price, expiresTick: state.tick + M.offerWeeks } } };
  s = nudgeMorale(nudgeInvestorRep(s, -M.solicitRep, ctx.balance), -M.solicitMorale, ctx.balance);
  const who = q.rivalId === null ? 'A private-equity fund' : (state.rivals.find((r) => r.id === q.rivalId)?.name ?? 'A rival');
  return { state: appendLog(s, 'warning', `${who} offers ${formatMoney(q.price)} for ${state.company.name} (open ${M.offerWeeks} weeks).`), error: null };
}

export function acceptBuyout(state: GameState, ctx: TickContext): { state: GameState; error: string | null } {
  const offer = state.finance.buyoutOffer;
  if (!offer || state.tick > offer.expiresTick) return { state, error: 'There is no buyout offer on the table.' };
  const blocked = sellBlocked(state, offer.price, offer.rivalId);
  if (blocked) return { state, error: blocked };
  return { state: sellCompany(state, offer.price, offer.rivalId, ctx), error: null };
}

// --- acquiring a rival -------------------------------------------------------------------------------------------

/** Terms of an acquisition: payment, and a fixed price (events: params.amount × mult) or null = the rule price. */
export interface AcquireTerms {
  payment: 'cash' | 'stock';
  price: number | null;
}

export interface AcquisitionQuote {
  rivalId: string;
  payment: 'cash' | 'stock';
  /** What you pay: fullPrice × (1 − stake). */
  price: number;
  /** M30 D6: the price before a held stake (the rule price with distress, or the event's fixed price). */
  fullPrice: number;
  /** M30 D6: what the held stake takes off the price, $ (fullPrice × stake; 0 without a stake). */
  stakeDiscount: number;
  /**
   * M30 D6: the cash a cash deal needs: price − the target's cash, which comes over at the close (≥ 0); 0 for a stock
   * deal.
   */
  cashNeeded: number;
  /** arch.acqPremium + premiumGrudge × grudge / grudgeMax (or the effective premium of a fixed price). */
  premium: number;
  /** Rival runway below distressRunwayWeeks: price × distressDiscount. */
  distressed: boolean;
  /** Stake already held in the rival (M27 §1.2): the price is (1 − stake) × the full price. */
  stake: number;
  /** Founder dilution of a stock deal (0 for cash). */
  dilution: number;
  /** Rival nodes the player would gain (each raises purchasedCount). */
  nodes: number;
  /** Live products that would move over (before the maxProducts cut). */
  products: number;
  /** RP/week of the integration at the start, and its weekly cost. */
  integrationRp: number;
  integrationCost: number;
  /** Investor reputation lost for overpaying. */
  overpayRep: number;
  /** The player's company value now (finance.valuation) and an estimate right after the deal, booked pro forma (M27 §2). */
  valueNow: number;
  valueAfter: number;
  /** null = allowed. */
  blocked: string | null;
}

/** Non-doctrine nodes the rival owns that the player neither owns nor has locked, in tech-tree order. */
function transferableNodes(state: GameState, r: RivalState, ctx: ReadCtx): TechNode[] {
  const out: TechNode[] = [];
  const res = state.research;
  for (const n of ctx.data.techTree) {
    if (r.owned[n.id] === undefined || n.type === 'doctrine' || res.owned[n.id] !== undefined || res.locked[n.id] !== undefined) continue;
    out.push(n);
  }
  return out;
}

/** Segment whose combined player + rival share reaches `limit`, or null. */
function combinedShareAtLeast(state: GameState, rivalId: string, limit: number): string | null {
  const shares = state.market.segmentShares;
  for (const seg in shares) {
    const row = shares[seg];
    if (!row) continue;
    if ((row.player ?? 0) + (row[rivalId] ?? 0) >= limit) return seg;
  }
  return null;
}

/** Price, gains, costs and availability of buying `rivalId` (finance.md §4 acquireRival). */
export function acquisitionQuote(state: GameState, rivalId: string, terms: AcquireTerms, ctx: ReadCtx): AcquisitionQuote | null {
  const r = state.rivals.find((x) => x.id === rivalId);
  if (!r) return null;
  const B = ctx.balance.finance;
  const M = B.mna;
  const arch = ctx.balance.rivals.arch[r.archetype];
  const distressed = r.status === 'active' && rivalRunway(r) < M.distressRunwayWeeks;
  const rulePremium = arch.acqPremium + (M.premiumGrudge * r.grudge) / ctx.balance.rivals.grudgeMax;
  const fullPrice = terms.price ?? r.valuation * (1 + rulePremium) * (distressed ? M.distressDiscount : 1);
  // M27 §1.2: a stake already held is not bought twice; the player pays (1 − frac) of the price.
  const held = stakeIn(state, r.id);
  const price = fullPrice * (1 - held);
  // M30 D6: the target's cash comes over at the close, so a cash deal needs only the price net of it.
  const cashNeeded = terms.payment === 'cash' ? Math.max(0, price - Math.max(0, r.cash)) : 0;
  const premium = terms.price === null ? rulePremium : fullPrice / Math.max(1, r.valuation) - 1;
  const pub = state.finance.public;
  const dilution = terms.payment === 'stock' && pub ? price / (pub.marketCap + price) : 0;
  let integrationRp = 0;
  for (const d of DISCIPLINES) integrationRp += r.rpRate[d] * M.integrationRetention;
  let products = 0;
  for (const p of r.products) if (p.status === 'live') products += 1;

  let blocked: string | null = null;
  const seg = combinedShareAtLeast(state, r.id, M.antitrustBlockShare);
  if (!hasAcquisitions(state)) blocked = acquisitionsNeeded(ctx.data);
  else if (r.status !== 'active') blocked = `${r.name} is no longer in business.`;
  else if (!arch.playerAcquirable) blocked = neverSells(r.name, r.archetype, ctx.balance.rivals.arch);
  else if (!(price > 0) || !Number.isFinite(price)) blocked = 'No valid price.';
  else if (terms.payment === 'stock' && !pub) blocked = 'Only a public company can pay in stock.';
  else if (terms.payment === 'stock' && pub && price > M.maxStockFrac * pub.marketCap) blocked = 'The deal is too large to pay in stock.';
  else if (terms.payment === 'cash' && state.company.cash < cashNeeded) {
    const theirs = Math.max(0, r.cash);
    blocked = `Not enough cash (${formatMoney(cashNeeded)} needed${theirs > 0 ? `: the ${formatMoney(price)} price less the ${formatMoney(theirs)} cash that comes with ${r.name}` : ''}).`;
  }
  else if (seg !== null) blocked = `Antitrust: the merger would control too much of the ${ctx.data.segments.find((s) => s.id === seg)?.name ?? seg} market.`;
  return {
    rivalId: r.id,
    payment: terms.payment,
    price,
    fullPrice,
    stakeDiscount: fullPrice - price,
    cashNeeded,
    premium,
    distressed,
    stake: held,
    dilution,
    nodes: transferableNodes(state, r, ctx).length,
    products,
    integrationRp,
    integrationCost: integrationRp * rivalRpPrice(state.world.era, ctx.balance),
    overpayRep: M.overpayRep * Math.max(0, premium - M.fairPremium),
    valueNow: state.finance.valuation,
    valueAfter: proFormaValue(state, r, terms.payment === 'cash' ? price : 0, ctx.balance, -held * r.valuation),
    blocked,
  };
}

/** Why the player can't buy `rivalId` on `terms` now (null = allowed). */
export function acquireRivalBlocked(state: GameState, rivalId: string, terms: AcquireTerms, ctx: ReadCtx): string | null {
  const q = acquisitionQuote(state, rivalId, terms, ctx);
  return q ? q.blocked : 'No such company.';
}

/** A rival's live product as a player product (same id; mature, fully developed, no team). */
export function toPlayerProduct(p: RivalProduct, tick: number): ProductState {
  return {
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    componentIds: [...p.componentIds],
    qualityTarget: p.qualityTarget,
    price: p.price,
    businessModel: p.businessModel,
    targetSegmentId: p.targetSegmentId,
    marketingBudget: p.marketingBudget,
    platformId: p.platformId,
    devMode: 'normal',
    stage: 'maturity',
    devRequired: p.devRequired,
    devProgress: p.devRequired,
    qpAccum: 0,
    update: null,
    version: { major: 1, minor: 0 },
    predecessorId: null,
    techDebtAdded: 0,
    createdTick: tick,
    launchedTick: p.launchedTick ?? tick,
    retiredTick: null,
    lastPriceChangeTick: null,
    quality: p.quality,
    awareness: p.awareness,
    freshness: p.freshness,
    installedBase: p.installedBase,
    users: p.users,
    shareEma: p.shareSlow,
    // No "big win" morale for a bought product.
    wonShare: true,
    last: p.last,
    uncontestedWeeks: 0,
    followedBy: null,
    lockUntil: 0,
    // M39 B2: the bought product's revenue history starts at its current revenue (maturity, not a fresh launch).
    revFast: p.last.revenue + p.last.feeRevenue,
    revSlow: p.last.revenue + p.last.feeRevenue,
    milk: false,
    milkExitUntil: 0,
  };
}

/**
 * The player's value right after buying `r` for `cashPaid` (0 for stock), booked pro forma at the player's current
 * multiple and sentiment: operating on (annual revenue + the target's), cash − cashPaid + the target's cash
 * (marketCapOf), stakes + stakeChange (a stake folded into the deal leaves the idle pool). Display estimate for the
 * acquisition and stake confirms; the next finance step re-marks for real.
 */
export function proFormaValue(
  state: GameState,
  r: Pick<RivalState, 'revenueEma' | 'cash'>,
  cashPaid: number,
  balance: ReadCtx['balance'],
  stakeChange = 0,
): number {
  const f = state.finance;
  const p = f.valuationParts;
  const stakeValue = p.stakeValue + stakeChange;
  const annualRevenue = p.annualRevenue + r.revenueEma * balance.time.weeksPerYear;
  const operating = Math.max(p.floor, annualRevenue * p.multiple);
  const cash = state.company.cash - cashPaid + Math.max(0, r.cash);
  const pub = f.public;
  return marketCapOf({ operating, annualRevenue, cash, debt: debtOf(f), stakeValue }, pub ? pub.sentiment : 1, pub !== null, balance);
}

/**
 * Acquisitions are booked pro forma (M27 §2): the target's revenue EMA joins the player's, and its quarter-close
 * history joins the player's aligned from the newest close (a close the target lacks uses its revenueEma), so bought
 * revenue counts at once and never shows up as growth (growthAdj and the street's g4 are unchanged).
 */
export function proFormaRevenue(
  f: Pick<FinanceState, 'revenueEma' | 'revQ'>,
  r: Pick<RivalState, 'revenueEma' | 'revQ'>,
  frac = 1,
): { revenueEma: number; revQ: number[] } {
  const n = f.revQ.length;
  const m = r.revQ.length;
  const revQ = f.revQ.map((x, i) => x + frac * (r.revQ[m - (n - i)] ?? r.revenueEma));
  return { revenueEma: f.revenueEma + frac * r.revenueEma, revQ };
}

/**
 * M29: the share of a rival's booked revenue that moves with an acquisition: 1 when every live product fits under
 * the product cap, else the kept products' share of the live products' revenue + fees (0 with no live revenue).
 * The acquisition confirm (acquirePreview) uses the same fraction.
 */
export function keptRevenueFrac(
  incoming: readonly Pick<RivalProduct, 'last'>[],
  kept: readonly Pick<RivalProduct, 'last'>[],
): number {
  if (kept.length >= incoming.length) return 1;
  const rev = (xs: readonly Pick<RivalProduct, 'last'>[]): number => xs.reduce((a, p) => a + p.last.revenue + p.last.feeRevenue, 0);
  const all = rev(incoming);
  return all > 0 ? rev(kept) / all : 0;
}

/**
 * acquireRival (finance.md §4): pays (cash, or new stock), takes the rival's cash, its non-doctrine nodes
 * (through research's acquireNodes: they count toward purchasedCount), its live products (same ids; overflow
 * past maxProducts dropped lowest-revenue first) and an integration of its research staff; books the costs
 * (integration debt, morale, overpay reputation) and marks the rival acquired. A post-merge share at
 * antitrustEventShare queues `antitrust_investigation`. Unchanged state + error when blocked.
 */
export function acquireRivalDeal(state: GameState, rivalId: string, terms: AcquireTerms, ctx: TickContext): { state: GameState; error: string | null } {
  const q = acquisitionQuote(state, rivalId, terms, ctx);
  if (!q) return { state, error: 'No such company.' };
  if (q.blocked) return { state, error: q.blocked };
  const r = state.rivals.find((x) => x.id === rivalId) as RivalState;
  const B = ctx.balance.finance;
  const M = B.mna;
  const tick = state.tick;
  const eventShare = combinedShareAtLeast(state, r.id, M.antitrustEventShare);

  // Payment.
  let f = state.finance;
  let co = state.company;
  if (terms.payment === 'cash') {
    co = { ...co, cash: co.cash - q.price };
  } else if (f.public) {
    const pub = f.public;
    const sharePrice = pub.marketCap / Math.max(1, pub.shares);
    f = withFounderEquity(
      { ...state, finance: { ...f, public: { ...pub, shares: pub.shares + q.price / Math.max(1e-9, sharePrice), marketCap: pub.marketCap + q.price } } },
      f.founderEquity * (1 - q.dilution),
      'stockDeal',
      r.id,
    ).finance;
  }
  co = { ...co, cash: co.cash + Math.max(0, r.cash), techDebt: co.techDebt + M.integrationDebtFrac * co.debtCapacity };

  // Integration of the rival's researchers.
  const rpPrice = rivalRpPrice(state.world.era, ctx.balance);
  const rpRate = zeroRates();
  let initialRp = 0;
  for (const d of DISCIPLINES) {
    rpRate[d] = r.rpRate[d] * M.integrationRetention;
    initialRp += rpRate[d];
  }
  const integrations: Integration[] =
    initialRp > 0 ? [...f.integrations, { id: `int-${state.nextId}`, source: r.name, rpRate, initialRp, weeklyCost: initialRp * rpPrice }] : f.integrations;

  // Products: live ones move over; overflow past maxProducts drops the lowest-revenue incoming ones.
  const incoming = r.products.filter((p) => p.status === 'live');
  const room = Math.max(0, ctx.balance.products.maxProducts - activeProductCount(state.products));
  let kept = incoming;
  if (incoming.length > room) {
    const keep = new Set(
      incoming
        .map((p, i) => ({ i, rev: p.last.revenue + p.last.feeRevenue }))
        .sort((a, b) => b.rev - a.rev || a.i - b.i)
        .slice(0, room)
        .map((x) => x.i),
    );
    kept = incoming.filter((_, i) => keep.has(i));
  }
  const products = kept.length > 0 ? [...state.products, ...kept.map((p) => toPlayerProduct(p, tick))] : state.products;

  const stakes = q.stake > 0 ? f.stakes.filter((x) => x.rivalId !== r.id) : f.stakes;
  let s: GameState = {
    ...state,
    nextId: initialRp > 0 ? state.nextId + 1 : state.nextId,
    company: co,
    // M29: only the kept products' revenue is booked (products shut down at the cap bring none).
    finance: { ...f, integrations, stakes, ...proFormaRevenue(f, r, keptRevenueFrac(incoming, kept)) },
    products,
    rivals: state.rivals.map((x) =>
      x.id === r.id ? { ...x, status: 'acquired', acquiredBy: 'player', endedTick: tick, products: [], cash: 0, capacity: 0 } : x,
    ),
  };
  const nodes = acquireNodes(
    s,
    transferableNodes(state, r, ctx).map((n) => n.id),
    ctx.data,
  );
  s = nodes.state;
  s = nudgeMorale(s, -M.integrationMorale, ctx.balance);
  s = nudgeInvestorRep(s, -q.overpayRep, ctx.balance);
  const dropped = incoming.length - kept.length;
  s = appendLog(
    s,
    'good',
    `${state.company.name} acquires ${r.name} for ${formatMoney(q.price)}${terms.payment === 'stock' ? ' in stock' : ''}: ` +
      `${nodes.acquired.length} technologies, ${kept.length} products${dropped > 0 ? ` (${dropped} shut down)` : ''}.`,
  );
  if (eventShare !== null) s = queueEvent(s, 'antitrust_investigation', { rivalId: r.id }, ctx);
  return { state: s, error: null };
}

/**
 * `rivalAbsorbed` (events-eras.md, the "Pass" on a distressed sale): the strongest other active rival that can
 * afford it absorbs `rivalId` (rivals.md absorb); with no such buyer nothing happens.
 */
export function absorbRivalByStrongest(state: GameState, rivalId: string, ctx: TickContext): GameState {
  const target = state.rivals.find((r) => r.id === rivalId);
  if (!target || target.status !== 'active' || !ctx.balance.rivals.arch[target.archetype].acquirable) return state;
  const price = target.valuation * (1 + ctx.balance.rivals.arch[target.archetype].acqPremium);
  let buyer: RivalState | null = null;
  for (const r of state.rivals) {
    if (r.id === rivalId || r.status !== 'active' || r.cash < price) continue;
    if (!buyer || r.valuation > buyer.valuation) buyer = r;
  }
  if (!buyer) return appendLog(state, 'info', `No buyer stepped in for ${target.name}.`);
  const res = absorbRival(buyer, target, state.tick, ctx.data, ctx.balance);
  const rivals = state.rivals.map((r) => (r.id === res.buyer.id ? res.buyer : r.id === res.target.id ? res.target : r));
  return appendLog({ ...state, rivals }, 'info', `${buyer.name} acquired ${target.name} for ${formatMoney(res.price)}.`);
}

// --- startups -----------------------------------------------------------------------------------------------------

/** The `candidates` cheapest startable non-doctrine, non-moonshot nodes of `d` with era ≤ world era. */
function startupCandidates(state: GameState, d: Discipline, ctx: ReadCtx): { node: TechNode; cost: number }[] {
  const R = ctx.balance.research;
  const era = state.world.era;
  const out: { node: TechNode; cost: number }[] = [];
  for (const n of ctx.data.techTree) {
    if (n.discipline !== d || n.type !== 'tech' || n.era > era) continue;
    if (!isStartable(n, state.research, era, state.tick, R)) continue;
    out.push({ node: n, cost: nodeCost(n, state.research, era, R, ctx.diff) });
  }
  out.sort((a, b) => a.cost - b.cost || (a.node.id < b.node.id ? -1 : 1));
  return out.slice(0, ctx.balance.finance.mna.startups.candidates);
}

/**
 * Quarterly deal flow (finance.md 7f): drops expired deals, then (era ≥ minEra and the Acquisitions
 * capability) adds up to perQuarter new startups while fewer than maxDeals are open.
 */
export function refreshStartupDeals(state: GameState, ctx: TickContext): GameState {
  const S = ctx.balance.finance.mna.startups;
  const f = state.finance;
  const live = f.startupDeals.filter((d) => state.tick < d.expiresTick);
  let deals = live.length === f.startupDeals.length ? f.startupDeals : live;
  let nextId = state.nextId;
  if (state.world.era >= S.minEra && hasAcquisitions(state)) {
    const era = state.world.era;
    const rpRate = S.rpShare * eraAt(ctx.balance.rivals.refRp, era);
    const rpPrice = rivalRpPrice(era, ctx.balance);
    const pools = new Map<Discipline, { node: TechNode; cost: number }[]>();
    for (const d of DISCIPLINES) {
      const c = startupCandidates(state, d, ctx);
      if (c.length > 0) pools.set(d, c);
    }
    const disciplines = DISCIPLINES.filter((d) => pools.has(d));
    // M27 §1.3: at least valueFrac × company value × the startup's share of the buyer's research after the deal.
    const valueShare = (S.valueFrac * f.valuation * rpRate) / Math.max(1, playerRpRate(state) + rpRate);
    for (let k = 0; k < S.perQuarter && deals.length < S.maxDeals && disciplines.length > 0; k++) {
      const d = ctx.rng.weighted(disciplines, (x) => state.company.rpRate[x] + 1);
      const pool = pools.get(d) ?? [];
      const n = Math.min(pool.length, ctx.rng.int(1, S.maxNodes));
      const picks = ctx.rng.shuffle(pool).slice(0, n);
      let techCost = 0;
      for (const p of picks) techCost += p.cost;
      const names = ctx.data.names.last;
      const name = `${names.length > 0 ? ctx.rng.pick(names) : 'Garage'} ${ctx.rng.pick(STARTUP_SUFFIXES)}`;
      const rulePrice = (techCost * rpPrice + rpRate * rpPrice * S.rpWeeks) * S.premium;
      const deal: StartupDeal = {
        id: `deal-${nextId}`,
        name,
        discipline: d,
        nodeIds: picks.map((p) => p.node.id),
        rpRate,
        weeklyCost: rpRate * rpPrice,
        price: Math.max(rulePrice, valueShare),
        rulePrice,
        expiresTick: state.tick + S.lifeWeeks,
      };
      nextId += 1;
      deals = [...deals, deal];
    }
  }
  if (deals === f.startupDeals) return state;
  return { ...state, nextId, finance: { ...f, startupDeals: deals } };
}

/**
 * Which term sets a startup's price (M27 §1.3): its techs and team (the rule price), or the buyer's size
 * (valueFrac × company value × its share of the buyer's research). Saves from before M27 carry no rulePrice.
 */
export function startupPriceTerm(deal: Pick<StartupDeal, 'price' | 'rulePrice'>, balance: ReadCtx['balance']): { bySize: boolean; text: string } {
  const rule = deal.rulePrice ?? deal.price;
  if (deal.price > rule * (1 + STEP_EPS)) {
    const pct = String(Math.round(balance.finance.mna.startups.valueFrac * 100));
    return { bySize: true, text: `Set by your size: ${pct}% of your company value x its share of your research (its techs and team alone: ${formatMoney(rule)}).` };
  }
  return { bySize: false, text: 'Set by its techs and team (research cost at the rival rate, plus a premium).' };
}

/** Why buyStartup can't run (null = it can). */
export function buyStartupBlocked(state: GameState, dealId: string): string | null {
  const deal = state.finance.startupDeals.find((d) => d.id === dealId);
  if (!hasAcquisitions(state)) return acquisitionsNeeded(gameData);
  if (!deal || state.tick > deal.expiresTick) return 'That startup is no longer for sale.';
  if (state.company.cash < deal.price) return `Not enough cash (${formatMoney(deal.price)} needed).`;
  return null;
}

/** buyStartup: pay, acquire its nodes (count toward purchasedCount), add its team as an integration, morale −1. */
export function buyStartup(state: GameState, dealId: string, ctx: TickContext): { state: GameState; error: string | null } {
  const blocked = buyStartupBlocked(state, dealId);
  if (blocked) return { state, error: blocked };
  const deal = state.finance.startupDeals.find((d) => d.id === dealId) as StartupDeal;
  const f = state.finance;
  const rpRate = zeroRates();
  rpRate[deal.discipline] = deal.rpRate;
  const integration: Integration = { id: `int-${state.nextId}`, source: deal.name, rpRate, initialRp: deal.rpRate, weeklyCost: deal.weeklyCost };
  let s: GameState = {
    ...state,
    nextId: state.nextId + 1,
    company: { ...state.company, cash: state.company.cash - deal.price },
    finance: { ...f, startupDeals: f.startupDeals.filter((d) => d.id !== deal.id), integrations: [...f.integrations, integration] },
  };
  const nodes = acquireNodes(s, deal.nodeIds, ctx.data);
  s = nudgeMorale(nodes.state, -ctx.balance.finance.mna.startups.morale, ctx.balance);
  return { state: appendLog(s, 'good', `Bought ${deal.name} for ${formatMoney(deal.price)} (${nodes.acquired.length} technologies).`), error: null };
}

/** endIntegration: severance = integrationSeveranceWeeks × weeklyCost; the integration is removed. */
export function endIntegration(state: GameState, integrationId: string, ctx: TickContext): { state: GameState; error: string | null } {
  const f = state.finance;
  const it = f.integrations.find((i) => i.id === integrationId);
  if (!it) return { state, error: 'No such integration.' };
  const severance = ctx.balance.finance.mna.integrationSeveranceWeeks * it.weeklyCost;
  const s: GameState = {
    ...state,
    company: { ...state.company, cash: state.company.cash - severance },
    finance: { ...f, integrations: f.integrations.filter((i) => i.id !== it.id) },
  };
  return { state: appendLog(s, 'info', `The ${it.source} team is let go (${formatMoney(severance)} severance).`), error: null };
}

// --- strategic stakes (M27 §1.2, midlate-game.md) ---------------------------------------------------------------

/** proFormaValue's target for a stake purchase: no revenue or cash joins the player. */
const NO_TARGET: Pick<RivalState, 'revenueEma' | 'cash'> = { revenueEma: 0, cash: 0 };

/** Float tolerance when checking that a stake is a whole number of steps. Not a tunable. */
const STEP_EPS = 1e-9;
/** Stake fractions are stored rounded to this many decimals, so repeated steps never drift (0.05 × 3 = 0.15). */
const FRAC_DECIMALS = 1e9;

const roundFrac = (x: number): number => Math.round(x * FRAC_DECIMALS) / FRAC_DECIMALS;

/** The fraction of `rivalId` the player holds (0 = none). */
export function stakeIn(state: Pick<GameState, 'finance'>, rivalId: string): number {
  for (const st of state.finance.stakes) if (st.rivalId === rivalId) return st.frac;
  return 0;
}

/** True when `frac` is a positive whole number of `step`s. */
export function isStakeStep(frac: number, step: number): boolean {
  if (!Number.isFinite(frac) || !(frac > 0) || !(step > 0)) return false;
  const k = frac / step;
  return Math.abs(k - Math.round(k)) < STEP_EPS && Math.round(k) >= 1;
}

export interface StakeQuote {
  rivalId: string;
  /** Fraction to buy, already held, and held after the purchase. */
  frac: number;
  held: number;
  after: number;
  /** The rival's value now. */
  valuation: number;
  /** stakes.premium + premiumGrudge × grudge / grudgeMax, and the grudge part alone. */
  premium: number;
  grudgePremium: number;
  /** frac × valuation × (1 + premium). */
  price: number;
  /** The stake after the purchase carries a board seat (after ≥ seatAt). */
  seat: boolean;
  /** What the whole stake after the purchase would sell for now (× (1 − sellDiscount)). */
  saleValue: number;
  /** The most that can still be bought (max − held, in whole steps). */
  room: number;
  /**
   * The player's company value at today's cash, and right after the purchase (proFormaValue: cash − price, stakes +
   * frac × value, in the same idle pool). The difference is the premium, plus the excess-cash weight when the purchase
   * moves money between the working cash and the excess.
   */
  valueNow: number;
  valueAfter: number;
  /** null = allowed. */
  blocked: string | null;
}

/** Price and availability of buying `frac` more of `rivalId` (finance.md §4 buyStake). Null for an unknown rival. */
export function stakeQuote(state: GameState, rivalId: string, frac: number, ctx: ReadCtx): StakeQuote | null {
  const r = state.rivals.find((x) => x.id === rivalId);
  if (!r) return null;
  const M = ctx.balance.finance.mna;
  const S = M.stakes;
  const held = stakeIn(state, r.id);
  const grudgePremium = (M.premiumGrudge * r.grudge) / ctx.balance.rivals.grudgeMax;
  const premium = S.premium + grudgePremium;
  const price = frac * r.valuation * (1 + premium);
  const after = roundFrac(held + frac);
  const room = Math.max(0, Math.floor((S.max - held) / S.step + STEP_EPS)) * S.step;
  let blocked: string | null = null;
  const seg = combinedShareAtLeast(state, r.id, M.antitrustBlockShare);
  if (!hasAcquisitions(state)) blocked = acquisitionsNeeded(ctx.data).replace('to buy companies', 'to invest in companies');
  else if (r.status !== 'active') blocked = `${r.name} is no longer in business.`;
  else if (!ctx.balance.rivals.arch[r.archetype].stakeable) blocked = `${r.name} (${ARCHETYPE_LABEL[r.archetype] ?? r.archetype}) takes no outside investors.`;
  else if (!isStakeStep(frac, S.step)) blocked = `Stakes are bought in steps of ${String(Math.round(S.step * 100))}%.`;
  else if (after > S.max + STEP_EPS) blocked = `A stake is capped at ${String(Math.round(S.max * 100))}% (you hold ${String(Math.round(held * 100))}%).`;
  else if (!(price > 0) || !Number.isFinite(price)) blocked = 'No valid price.';
  else if (state.company.cash < price) blocked = `Not enough cash (${formatMoney(price)} needed).`;
  else if (seg !== null) blocked = `Antitrust: a stake would tie you to too much of the ${ctx.data.segments.find((x) => x.id === seg)?.name ?? seg} market.`;
  return {
    rivalId: r.id,
    frac,
    held,
    after,
    valuation: r.valuation,
    premium,
    grudgePremium,
    price,
    seat: after >= S.seatAt - STEP_EPS,
    saleValue: after * r.valuation * (1 - S.sellDiscount),
    room,
    valueNow: proFormaValue(state, NO_TARGET, 0, ctx.balance),
    valueAfter: proFormaValue(state, NO_TARGET, price, ctx.balance, frac * r.valuation),
    blocked,
  };
}

/** buyStake: pays the quote, the stake's frac and cost grow. The rival's cash does not change (a secondary purchase). */
export function buyStakeDeal(state: GameState, rivalId: string, frac: number, ctx: TickContext): { state: GameState; error: string | null } {
  const q = stakeQuote(state, rivalId, frac, ctx);
  if (!q) return { state, error: 'No such company.' };
  if (q.blocked) return { state, error: q.blocked };
  const r = state.rivals.find((x) => x.id === rivalId) as RivalState;
  const f = state.finance;
  const prev = f.stakes.find((x) => x.rivalId === r.id);
  const stake: Stake = prev ? { ...prev, frac: q.after, cost: prev.cost + q.price } : { rivalId: r.id, frac: q.after, cost: q.price, tick: state.tick };
  const stakes = prev ? f.stakes.map((x) => (x === prev ? stake : x)) : [...f.stakes, stake];
  const s: GameState = { ...state, company: { ...state.company, cash: state.company.cash - q.price }, finance: { ...f, stakes } };
  const pct = (x: number): string => `${String(Math.round(x * 100))}%`;
  const seatText = q.seat && !(q.held >= ctx.balance.finance.mna.stakes.seatAt - STEP_EPS) ? ' You take a board seat.' : '';
  return { state: appendLog(s, 'info', `Bought ${pct(frac)} of ${r.name} for ${formatMoney(q.price)}; you now hold ${pct(q.after)}.${seatText}`), error: null };
}

/** What selling the whole stake in `rivalId` brings now: frac × value × (1 − sellDiscount). Null when none is held. */
export function stakeSaleQuote(state: GameState, rivalId: string, ctx: ReadCtx): { frac: number; proceeds: number; cost: number; blocked: string | null } | null {
  const st = state.finance.stakes.find((x) => x.rivalId === rivalId);
  if (!st) return null;
  const r = state.rivals.find((x) => x.id === rivalId);
  const proceeds = r && r.status === 'active' ? st.frac * r.valuation * (1 - ctx.balance.finance.mna.stakes.sellDiscount) : 0;
  const blocked = !r || r.status !== 'active' ? `${r?.name ?? 'The company'} is no longer in business; the stake settles this week.` : null;
  return { frac: st.frac, proceeds, cost: st.cost, blocked };
}

/** sellStake: cash += frac × value × (1 − sellDiscount); the stake is removed. */
export function sellStakeDeal(state: GameState, rivalId: string, ctx: TickContext): { state: GameState; error: string | null } {
  const q = stakeSaleQuote(state, rivalId, ctx);
  if (!q) return { state, error: 'You hold no stake in that company.' };
  if (q.blocked) return { state, error: q.blocked };
  const r = state.rivals.find((x) => x.id === rivalId) as RivalState;
  const f = state.finance;
  const s: GameState = {
    ...state,
    company: { ...state.company, cash: state.company.cash + q.proceeds },
    finance: { ...f, stakes: f.stakes.filter((x) => x.rivalId !== rivalId) },
  };
  return { state: appendLog(s, 'info', `Sold your ${String(Math.round(q.frac * 100))}% of ${r.name} for ${formatMoney(q.proceeds)}.`), error: null };
}

/**
 * Stake fates (M27 §1.2), run by the finance step: a stake in a rival that died is worth 0 (logged); one absorbed by
 * another rival pays frac × the absorb price (valuation × (1 + acqPremium), rivalCore.absorbRival); one the player
 * bought was already folded into the price. Unchanged state when every stake's rival is active.
 */
export function settleStakes(state: GameState, ctx: ReadCtx): GameState {
  const f = state.finance;
  if (f.stakes.length === 0) return state;
  let cash = state.company.cash;
  const kept: Stake[] = [];
  let log = state.log;
  for (const st of f.stakes) {
    const r = state.rivals.find((x) => x.id === st.rivalId);
    if (r && r.status === 'active') {
      kept.push(st);
      continue;
    }
    const pct = `${String(Math.round(st.frac * 100))}%`;
    const name = r?.name ?? 'a former rival';
    if (r && r.status === 'acquired' && r.acquiredBy !== null && r.acquiredBy !== PLAYER_ID) {
      const paid = st.frac * r.valuation * (1 + ctx.balance.rivals.arch[r.archetype].acqPremium);
      cash += paid;
      const buyer = state.rivals.find((x) => x.id === r.acquiredBy)?.name ?? 'a rival';
      log = log.concat({ tick: state.tick, kind: 'info', text: `${buyer} bought ${name}: your ${pct} stake pays ${formatMoney(paid)}.` });
    } else if (!(r && r.acquiredBy === PLAYER_ID)) {
      log = log.concat({ tick: state.tick, kind: 'bad', text: `${name} went out of business: your ${pct} stake (cost ${formatMoney(st.cost)}) is worth nothing.` });
    }
  }
  if (kept.length === f.stakes.length) return state;
  return { ...state, company: { ...state.company, cash }, finance: { ...f, stakes: kept }, log };
}

/** True when the player's stake in `rivalId` carries a board seat (frac ≥ stakes.seatAt). */
export function hasBoardSeat(state: Pick<GameState, 'finance'>, rivalId: string, balance: ReadCtx['balance']): boolean {
  return stakeIn(state, rivalId) >= balance.finance.mna.stakes.seatAt - STEP_EPS;
}
