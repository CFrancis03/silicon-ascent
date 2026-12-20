// Pipeline step 6 — rivals (docs/specs/rivals.md §3). Active rivals in array order rotated by tick: book last week's market
// results, scale & budget (austerity, R&D/dev/sales rates, marketing, aggregate capacity, spend), products
// (development, launch, live pricing/dims/shares, rehosting), funding/distress (fire-sale offer)/death, research along the
// archetype's priority list (writes research.observed), planning every planWeeks (retire, new version,
// update, enter a pool, one strategic reaction: buyout offer → patent suit → absorb a threat), weekly
// reactions (price war, poaching, copying a player hit), drift (reputation, grudge, valuation). Entrants
// arrive when the era changes. Cheap per rival-tick: O(products + 5) plus lazily shared player summaries.
import * as economyModule from '../economy';
import * as eventsModule from '../events';
import * as formatModule from '../format';
import * as marketModule from '../market';
import * as mathModule from '../math';
import * as modifiersModule from '../modifiers';
import type { MarketBalance } from '../products';
import * as productsModule from '../products';
import * as researchModule from '../research';
import * as rivalCoreModule from '../rivalCore';
import type { ArchBalance, PlanWorld, PoolChoice, RivalsBalance } from '../rivalCore';
import type { OfferInput } from '../rivalOffers';
import * as rivalOffersModule from '../rivalOffers';
import * as scaleModule from '../scale';
import * as typesModule from '../types';
import * as valuationModule from '../valuation';
import type { ValuationInput } from '../valuation';
import type {
  Discipline,
  Employee,
  FollowOn,
  GameState,
  LogEntry,
  LogKind,
  ProductCategory,
  ProductState,
  RivalArchetypeDef,
  RivalMove,
  RivalMoveKind,
  RivalProduct,
  RivalState,
  System,
  TechNode,
  TickContext,
} from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { marketSalary } = economyModule;
const { formatMoney } = formatModule;
const { driftedParams } = marketModule;
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { categoryInEra, contentIndex, eraAt, isLiveStage, maxPriceOf } = productsModule;
const { COMPLETE_EPS, techIndex } = researchModule;
const {
  RIVAL_ARCHETYPES,
  absorbRival,
  bestDesign,
  clampGrudge,
  featureValue,
  foundRival,
  hostFor,
  listPrice,
  modelFor,
  newRivalProduct,
  nodeSeen,
  planWorld,
  rankPools,
  resolveDesign,
  rivalBuild,
  rivalIndex,
  rivalMoonshotChance,
  rivalMoonshotStartable,
  rivalName,
  rivalNodeCost,
  rivalNetBurn,
  rivalProductName,
  rivalRpPrice,
  rivalRunway,
  rivalStartable,
  withNodes,
} = rivalCoreModule;
const { offerKindOf, queueOffer, waitingOffers } = rivalOffersModule;
const { waitingEvents } = eventsModule;
const { eraScale } = scaleModule;
const { DISCIPLINES } = typesModule;
const { macroValuationOf, playerValuation, quarterFracOf, valuationOf } = valuationModule;

// --- pure formulas (exported for tests and selectors) ------------------------------------------------------

/** aust = 1 if profitable, else clamp(runway / cutRunwayWeeks, minAusterity, 1)^(1 − risk) (§3.2). */
export function austerity(runway: number, profitable: boolean, risk: number, B: RivalsBalance): number {
  if (profitable) return 1;
  return clamp(runway / B.cutRunwayWeeks, B.minAusterity, 1) ** (1 - risk);
}

/**
 * Capacity chases demandEma × capHeadroom × aust (growth × capSpeed, shrink), floored at `floor` and
 * capped at `ceiling` (arch.capMaxShare of world weekly spend; M39 D3) (§3.2).
 */
export function nextCapacity(
  capacity: number,
  demandEma: number,
  aust: number,
  capSpeed: number,
  floor: number,
  ceiling: number,
  B: RivalsBalance,
): number {
  const target = demandEma * B.capHeadroom * aust;
  const rate = target > capacity ? B.capGrowth * capSpeed : B.capShrink;
  return clamp(capacity + (target - capacity) * rate, floor, Math.max(floor, ceiling));
}

export { rivalNetBurn, rivalRunway };

/** Weeks until a Fast-Follower copy may launch: round(copyWeeks / (M('rivalCopySpeed') × competence)). */
export function copyDelay(copySpeed: number, competence: number, B: RivalsBalance): number {
  return Math.round(B.copyWeeks / Math.max(1e-9, copySpeed * competence));
}

/** Weight of a poach target: skill × (1 − loyalty/100) × max(payFloor, payRef − salary/mkt) (§3.7). */
export function poachWeight(e: Pick<Employee, 'skill' | 'loyalty' | 'salary'>, mkt: number, B: RivalsBalance, scaleMax: number): number {
  const pay = mkt > 0 ? e.salary / mkt : 1;
  return Math.max(0, e.skill * (1 - e.loyalty / scaleMax) * Math.max(B.poachPayFloor, B.poachPayRef - pay));
}

// --- per-tick shared context ----------------------------------------------------------------------------------

interface PlayerPool {
  share: number;
  price: number;
}

interface PoachTarget {
  e: Employee;
  mkt: number;
  weight: number;
}

/** Everything one rivals step reads and accumulates (only this module mutates it, never `state`). */
interface Work {
  state: GameState;
  ctx: TickContext;
  B: RivalsBalance;
  K: MarketBalance;
  tick: number;
  era: number;
  eraF: number;
  W: number;
  comp: number;
  refRp: number;
  refDp: number;
  rpPrice: number;
  dpPrice: number;
  salesPrice: number;
  fulfillPrice: number;
  sizeTotal: number;
  capFloor: number;
  macroV: number;
  /** Rivals where the player holds a board seat (stake ≥ stakes.seatAt): grudge ≤ stakes.seatGrudgeCap (M27 §1.2). */
  seats: ReadonlySet<string> | null;
  rivals: RivalState[];
  observed: Record<string, number> | null;
  offers: OfferInput[];
  moves: RivalMove[];
  logs: LogEntry[];
  nextId: number;
  /** Version successions this tick: old product id → new (platform hosts move along). */
  successions: [string, string][];
  /** M39 D1/D2: changes to player products this tick (fast-follow counters, channel locks), by product id. */
  productPatches: Map<string, Partial<ProductState>> | null;
  // lazily computed, shared by all rivals this tick
  /** The player's live products by category. */
  playerByCat: Map<string, ProductState[]> | null;
  poachPool: PoachTarget[] | null;
  plan: PlanWorld | null;
  playerValue: number | null;
}

/** The player's live products by category, in state order (lazily, once per tick). */
function playerByCategory(w: Work): Map<string, ProductState[]> {
  if (w.playerByCat) return w.playerByCat;
  const out = new Map<string, ProductState[]>();
  for (const p of w.state.products) {
    if (!isLiveStage(p.stage)) continue;
    const list = out.get(p.categoryId);
    if (list) list.push(p);
    else out.set(p.categoryId, [p]);
  }
  w.playerByCat = out;
  return out;
}

/** The player's best share last week in pool (segment, category) and that product's price (first on ties). */
function playerPoolOf(w: Work, segmentId: string, categoryId: string): PlayerPool | undefined {
  const list = playerByCategory(w).get(categoryId);
  if (!list) return undefined;
  let best: ProductState | null = null;
  let share = 0;
  for (const p of list) {
    const s = p.last.shareBySegment[segmentId];
    if (s === undefined || (best !== null && !(s > share))) continue;
    best = p;
    share = s;
  }
  return best ? { share, price: best.price } : undefined;
}

/** Whether any live player product sold anywhere last week. */
function playerSells(w: Work): boolean {
  for (const list of playerByCategory(w).values()) {
    for (const p of list) for (const seg in p.last.shareBySegment) if (Object.hasOwn(p.last.shareBySegment, seg)) return true;
  }
  return false;
}

/** Whether a product id was live at the start of the tick (hosts; a scan is cheaper than a per-tick index). */
function wasLive(w: Work, id: string): boolean {
  for (const p of w.state.products) if (p.id === id) return isLiveStage(p.stage);
  for (const r of w.state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) if (p.id === id) return p.status === 'live';
  }
  return false;
}

/** The player's poachable stars: non-founders with skill ≥ poachMinSkill, top poachPool by skill. */
function poachPool(w: Work): PoachTarget[] {
  if (w.poachPool) return w.poachPool;
  const B = w.B;
  const co = w.state.company;
  const taken = new Set<string>();
  for (const o of waitingEvents(w.state.events)) if (o.params.employeeId !== null) taken.add(o.params.employeeId);
  const stars = co.staff
    .filter((e) => !e.isFounder && e.skill >= B.poachMinSkill && !taken.has(e.id))
    .sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1))
    .slice(0, B.poachPool);
  const econ = w.ctx.balance.economy;
  w.poachPool = stars.map((e) => {
    const mkt = marketSalary(e.role, e.skill, co, econ, w.state.research.modifiers, w.ctx.diff);
    return { e, mkt, weight: poachWeight(e, mkt, B, econ.scaleMax) };
  });
  return w.poachPool;
}

/** The poach pool less employees already targeted by an offer queued this tick. */
function poachTargets(w: Work): PoachTarget[] {
  return poachPool(w).filter((t) => !w.offers.some((o) => o.employeeId === t.e.id));
}

/**
 * `poachTargets(w).length > 0` without sorting the roster or pricing anyone while no offer queued this
 * tick names an employee (the common case: the pool is then empty only when there are no stars at all).
 */
function poachable(w: Work): boolean {
  if (w.poachPool || w.offers.some((o) => o.employeeId !== null) || w.B.poachPool <= 0) return poachTargets(w).length > 0;
  const pending = waitingEvents(w.state.events);
  for (const e of w.state.company.staff) {
    if (e.isFounder || e.skill < w.B.poachMinSkill) continue;
    if (!pending.some((o) => o.params.employeeId === e.id)) return true;
  }
  return false;
}

/**
 * The planner's world view, from the start of the week (last week's prices and shares) for every rival that
 * plans this week, whichever acts first (hosts and wasLive read the same snapshot).
 */
function planOf(w: Work): PlanWorld {
  if (!w.plan) w.plan = planWorld(w.state, w.ctx.data, w.ctx.balance);
  return w.plan;
}

function playerValueOf(w: Work): number {
  if (w.playerValue === null) w.playerValue = playerValuation(w.state, w.ctx.balance);
  return w.playerValue;
}

function move(w: Work, r: RivalState, kind: RivalMoveKind, text: string, log: LogKind | null = null): void {
  w.moves.push({ tick: w.tick, rivalId: r.id, kind, text });
  if (log) w.logs.push({ tick: w.tick, kind: log, text });
}

/** aggr(r) for the rival as it stands in this step (its grudge now), via the one formula in rivalAggression. */
function aggrOf(r: RivalState, w: Work): number {
  return rivalAggression(r, w.state, w.ctx);
}

/**
 * aggr(r) as the rivals step of the tick after `state` reads it: rivalAggressionMult × (1 + grudge / grudgeRef) ×
 * (1 + victory.pressure), where victory.pressure is the value the victory step wrote last tick (M27 §1.4).
 */
export function rivalAggression(r: Pick<RivalState, 'grudge'>, state: Pick<GameState, 'victory'>, ctx: Pick<TickContext, 'diff' | 'balance'>): number {
  return ctx.diff.rivalAggressionMult * (1 + r.grudge / ctx.balance.rivals.grudgeRef) * (1 + (state.victory.pressure ?? 0));
}

/** Float tolerance on the seat threshold (stakes are whole steps). Not a tunable. */
const SEAT_EPS = 1e-9;

/** Board seats this tick (null when the player holds none). */
function seatsOf(state: GameState, ctx: TickContext): ReadonlySet<string> | null {
  const stakes = state.finance.stakes;
  if (!stakes || stakes.length === 0) return null;
  // Same test as mna.hasBoardSeat (stake fractions are stored rounded to whole steps).
  const seatAt = ctx.balance.finance.mna.stakes.seatAt - SEAT_EPS;
  let out: Set<string> | null = null;
  for (const st of stakes) if (st.frac >= seatAt) (out ??= new Set()).add(st.rivalId);
  return out;
}

/** A board seat caps the rival's grudge (M27 §1.2); it does not touch front-runner pressure. */
function seatClamp(r: RivalState, w: Work): void {
  if (w.seats !== null && w.seats.has(r.id)) {
    const cap = w.ctx.balance.finance.mna.stakes.seatGrudgeCap;
    if (r.grudge > cap) r.grudge = cap;
  }
}

function makeWork(state: GameState, ctx: TickContext): Work {
  const B = ctx.balance.rivals;
  const K = ctx.balance.market;
  const econ = ctx.balance.economy;
  const era = state.world.era;
  const W = ctx.balance.time.weeksPerYear;
  const ramp = B.refStartFrac + (1 - B.refStartFrac) * state.world.eraProgress;
  const wage = eraAt(econ.wageIndex, era);
  const prod = eraAt(econ.eraProd, era);
  let sizeTotal = 0;
  for (const id in state.market.segments) sizeTotal += state.market.segments[id]?.size ?? 0;
  return {
    state,
    ctx,
    B,
    K,
    tick: state.tick,
    era,
    eraF: era + state.world.eraProgress,
    W,
    comp: ctx.diff.rivalCompetence,
    refRp: eraAt(B.refRp, era) * ramp,
    refDp: eraAt(B.refDp, era) * ramp,
    rpPrice: rivalRpPrice(era, ctx.balance),
    dpPrice: ((econ.roleBaseSalary.engineer * wage) / (prod * ctx.balance.products.dpPerOut * B.aggBrooks)) * B.costOverhead,
    salesPrice: (econ.roleBaseSalary.sales * wage) / prod,
    fulfillPrice: ((econ.roleBaseSalary.ops * wage) / prod) * B.costOverhead,
    sizeTotal,
    capFloor: (B.capMinShare * sizeTotal) / W,
    macroV: macroValuationOf(state),
    seats: seatsOf(state, ctx),
    rivals: state.rivals.slice(),
    observed: null,
    offers: [],
    moves: [],
    logs: [],
    nextId: state.nextId,
    successions: [],
    productPatches: null,
    playerByCat: null,
    poachPool: null,
    plan: null,
    playerValue: null,
  };
}

function observe(w: Work, nodeId: string): void {
  if (w.state.research.observed[nodeId] !== undefined || w.observed?.[nodeId] !== undefined) return;
  if (!w.observed) w.observed = { ...w.state.research.observed };
  w.observed[nodeId] = w.tick;
}

// --- the system ----------------------------------------------------------------------------------------------

export const rivalsSystem: System = (state, ctx) => {
  const eraChanged = state.world.era > state.rivalActivity.lastEra;
  if (state.rivals.length === 0 && !eraChanged) return state;
  const w = makeWork(state, ctx);
  // Active rivals act in array order rotated by the tick, so no rival always gets first pick of contested
  // targets (a star to poach, a pool, a rival to absorb). Deterministic, and no rng draw.
  const order: number[] = [];
  for (let i = 0; i < w.rivals.length; i++) if ((w.rivals[i] as RivalState).status === 'active') order.push(i);
  const start = order.length > 0 ? state.tick % order.length : 0;
  for (let k = 0; k < order.length; k++) {
    const i = order[(start + k) % order.length] as number;
    // A rival absorbed earlier this week is no longer active.
    if ((w.rivals[i] as RivalState).status === 'active') stepRival(i, w);
  }
  if (ctx.balance.rivals.follow.weeks > 0) fastFollows(w);
  if (eraChanged) spawnEntrants(w);
  return finish(w);
};

function finish(w: Work): GameState {
  const { state, ctx } = w;
  let rivals = w.rivals;
  let products = state.products;
  const patches = w.productPatches;
  if (patches) {
    products = products.map((p) => {
      const patch = patches.get(p.id);
      return patch ? { ...p, ...patch } : p;
    });
  }
  for (const [oldId, newId] of w.successions) {
    if (products.some((p) => p.platformId === oldId)) products = products.map((p) => (p.platformId === oldId ? { ...p, platformId: newId } : p));
    if (rivals.some((r) => r.products.some((p) => p.platformId === oldId))) {
      rivals = rivals.map((r) =>
        r.products.some((p) => p.platformId === oldId) ? { ...r, products: r.products.map((p) => (p.platformId === oldId ? { ...p, platformId: newId } : p)) } : r,
      );
    }
  }
  const act = state.rivalActivity;
  const kept = ctx.balance.rivals.movesKept;
  const moves = w.moves.length > 0 ? act.moves.concat(w.moves).slice(-kept) : act.moves;
  let s: GameState = {
    ...state,
    rivals,
    products,
    nextId: w.nextId,
    research: w.observed ? { ...state.research, observed: w.observed } : state.research,
    rivalActivity: moves !== act.moves || act.lastEra !== state.world.era ? { ...act, moves, lastEra: state.world.era } : act,
    log: w.logs.length > 0 ? state.log.concat(w.logs) : state.log,
  };
  for (const o of w.offers) s = queueOffer(s, o, ctx);
  return s;
}

/**
 * One rival's week. `r` is a fresh copy owned by this step (the input state is never mutated): fields are
 * assigned in place and nested records are replaced, never edited.
 */
function stepRival(i: number, w: Work): void {
  const { B, K, tick, ctx } = w;
  const orig = w.rivals[i] as RivalState;
  const arch = B.arch[orig.archetype];
  const W = w.W;

  // 1. Book last week's market results.
  let rev = 0;
  let cogs = 0;
  let demand = 0;
  for (const p of orig.products) {
    if (p.status !== 'live') continue;
    rev += p.last.revenue + p.last.feeRevenue;
    cogs += p.last.cogs;
    demand += p.last.demand;
  }
  const a = B.emaAlpha;
  let r: RivalState = { ...orig };
  seatClamp(r, w);
  r.cash = orig.cash + rev - cogs;
  r.revenueEma = orig.revenueEma + a * (rev - orig.revenueEma);
  r.cogsEma = orig.cogsEma + a * (cogs - orig.cogsEma);
  r.demandEma = orig.demandEma + a * (demand - orig.demandEma);
  if ((tick + 1) % ctx.balance.time.weeksPerQuarter === 0) r.revQ = [...r.revQ, r.revenueEma].slice(-ctx.balance.finance.revQKept);

  // 2. Scale & budget.
  const scale =
    w.sizeTotal > 0 ? clamp(((r.revenueEma * W) / (w.sizeTotal * B.refShare)) ** B.scaleExp, B.scaleMin, arch.scaleMax) : B.scaleMin;
  const burn0 = rivalNetBurn(r);
  const aust = austerity(r.cash / Math.max(1, burn0), burn0 <= 0, arch.risk, B);
  const mods = r.modifiers;
  const rpTotal = w.refRp * arch.rdX * scale * w.comp * aust * Math.max(0, 1 + r.rpBoost);
  const rpAll = modOf(mods, 'rp.all');
  const disc = arch.disc;
  const rpRate: Record<Discipline, number> = {
    hardware: rpTotal * disc.hardware * modOf(mods, 'rp.hardware') * rpAll,
    software: rpTotal * disc.software * modOf(mods, 'rp.software') * rpAll,
    networking: rpTotal * disc.networking * modOf(mods, 'rp.networking') * rpAll,
    data: rpTotal * disc.data * modOf(mods, 'rp.data') * rpAll,
    design: rpTotal * disc.design * modOf(mods, 'rp.design') * rpAll,
  };
  const dpRate = w.refDp * arch.devX * scale * w.comp * aust * modOf(mods, 'devSpeed');
  const salesPower = eraAt(K.salesRef, w.era) * arch.salesX * scale * aust;
  // M39 D3: the capacity ceiling is per archetype (arch.capMaxShare of world weekly spend).
  const capacity = nextCapacity(r.capacity, r.demandEma, aust, arch.capSpeed, w.capFloor, (arch.capMaxShare * w.sizeTotal) / W, B);
  r.scale = scale;
  r.rpRate = rpRate;
  r.dpRate = dpRate;
  r.salesPower = salesPower;
  r.capacity = capacity;

  // 5. Products: development, launches, live updates (marketing budgets are part of the spend below).
  const marketing = stepProducts(r, w, aust);

  const rd = rpTotal * w.rpPrice * arch.paidRpFrac;
  const dev = dpRate * w.dpPrice;
  const sales = salesPower * w.salesPrice;
  const fulfillment = (capacity / (eraAt(K.capPerOut, w.era) * B.capChannelMult)) * w.fulfillPrice;
  // Opex is a share of gross profit (spec: of revenue). With era-1 hardware gross margins of ≈ 35–40%, a
  // revenue share of 0.35–0.5 bankrupts every hardware rival; on software the two barely differ.
  const overhead = B.overheadFrac * (rd + dev + sales + fulfillment) + arch.opexRevFrac * Math.max(0, r.revenueEma - r.cogsEma);
  const total = rd + dev + marketing + sales + fulfillment + overhead;
  r.spend = { rd, dev, marketing, sales, fulfillment, overhead, total };
  r.cash -= total;

  // 3. Funding, death.
  const burn = rivalNetBurn(r);
  const netBurn = Math.max(1, burn);
  let runway = burn <= 0 ? Infinity : r.cash / netBurn;
  if (arch.raiseChance > 0 && runway < B.raiseRunway && ctx.rng.chance(arch.raiseChance * w.macroV * w.macroV)) {
    const raised = B.raiseWeeks * netBurn * w.macroV;
    r.cash += raised;
    r.raises += 1;
    runway = r.cash / netBurn;
    move(w, r, 'raise', `${r.name} raised ${formatMoney(raised)} from investors.`);
  }
  // Distress: a one-time fire-sale offer to the player (rivals.md §3.3; resolved as distressed_rival_sale).
  // M30 D6: offered to the player when the player may buy this archetype.
  if (runway < B.distressRunway && !r.distressOffered && arch.playerAcquirable && w.state.research.unlocked.features.includes('acquisitions')) {
    const amount = r.valuation * B.fireSaleMult;
    w.offers.push({ kind: 'distressSale', eventId: 'distressed_rival_sale', rivalId: r.id, employeeId: null, productId: null, amount });
    r.distressOffered = true;
    move(w, r, 'forSale', `${r.name} is running out of money and is for sale (${formatMoney(amount)}).`);
  }
  r.negativeCashWeeks = r.cash <= 0 ? r.negativeCashWeeks + 1 : 0;
  if (r.negativeCashWeeks >= B.bankruptWeeks) {
    w.rivals[i] = r;
    fail(i, w);
    return;
  }

  // 4. Research.
  r = research(r, w);

  // 6. Plan.
  if (tick >= r.nextPlanTick) r = plan(i, r, w);
  if (r.status !== 'active') {
    w.rivals[i] = r;
    return;
  }

  // 7. Weekly reactions.
  reactions(r, w, runway);

  // 9. Drift.
  let maxShareSlow = 0;
  let live = 0;
  for (const p of r.products) {
    if (p.status !== 'live') continue;
    live += 1;
    if (p.shareSlow > maxShareSlow) maxShareSlow = p.shareSlow;
  }
  const scaleMax = ctx.balance.economy.scaleMax;
  const lift = B.repShareK * maxShareSlow;
  const rep = r.reputation;
  const stockout = Math.max(0, (w.state.market.stockoutEma[r.id] ?? 0) - K.stockoutTolerance);
  const reputation = {
    consumer: clamp(rep.consumer + (arch.rep.consumer + lift - rep.consumer) * B.repLerp - K.stockoutRep * stockout, 0, scaleMax),
    enterprise: clamp(rep.enterprise + (arch.rep.enterprise + lift - rep.enterprise) * B.repLerp, 0, scaleMax),
    investor: clamp(rep.investor + (arch.rep.investor + lift - rep.investor) * B.repLerp, 0, scaleMax),
  };
  const netMargin = r.revenueEma > 0 ? (r.revenueEma - r.cogsEma - r.spend.total) / r.revenueEma : 0;
  VALUATION_INPUT.revenueEma = r.revenueEma;
  VALUATION_INPUT.revQ = r.revQ;
  VALUATION_INPUT.quarterFrac = quarterFracOf(tick, ctx.balance);
  VALUATION_INPUT.investorRep = reputation.investor;
  VALUATION_INPUT.netMargin = netMargin;
  VALUATION_INPUT.cash = r.cash;
  VALUATION_INPUT.techs = r.purchasedCount;
  VALUATION_INPUT.liveProducts = live;
  r.valuation = valuationOf(VALUATION_INPUT, w.era, w.macroV, ctx.balance).fundamental;
  r.reputation = reputation;
  r.grudge *= 1 - B.grudgeDecay;
  seatClamp(r, w);
  r.rpBoost *= 1 - B.rpBoostDecay;
  w.rivals[i] = r;
}

/** Reused valuation input (read synchronously by valuationOf, never stored). */
const VALUATION_INPUT: ValuationInput = {
  revenueEma: 0,
  revQ: [],
  quarterFrac: 0,
  investorRep: 0,
  netMargin: 0,
  cash: 0,
  debt: 0,
  techs: 0,
  liveProducts: 0,
};

// --- products (§3.5) -------------------------------------------------------------------------------------------

/** Development, launches and the weekly live-product update; mutates the working rival, returns Σ marketing. */
function stepProducts(r: RivalState, w: Work, aust: number): number {
  const { B, K, tick, ctx } = w;
  const arch = B.arch[r.archetype];
  const index = contentIndex(ctx.data);
  let nDev = 0;
  for (const p of r.products) if (p.status === 'development') nDev += 1;

  // Development and launches.
  if (nDev > 0) {
    const products = r.products;
    const share = r.dpRate / nDev;
    const next: RivalProduct[] = [];
    let retired: Set<string> | null = null;
    for (const p of products) {
      if (p.status !== 'development') {
        next.push(p);
        continue;
      }
      let q: RivalProduct = { ...p, devProgress: p.devProgress + share };
      if (q.devProgress >= q.devRequired * (1 - COMPLETE_EPS) && tick >= q.readyTick) {
        const launched = launch(q, r, products, w);
        if (launched) {
          q = launched.p;
          if (launched.predecessor) {
            retired ??= new Set();
            retired.add(launched.predecessor.id);
            w.successions.push([launched.predecessor.id, q.id]);
          }
          r.stats = { ...r.stats, launched: r.stats.launched + 1 };
        }
      }
      next.push(q);
    }
    const gone = retired;
    r.products = gone ? next.filter((p) => !gone.has(p.id)) : next;
  }

  // Live products.
  const brand = { consumer: r.reputation.consumer, enterprise: r.reputation.enterprise };
  const brandModC = modOf(r.modifiers, 'brandConsumer');
  const brandModE = modOf(r.modifiers, 'brandEnterprise');
  const sovBudget = arch.sovX * Math.min(1, r.scale) * K.sovRef;
  const eraProgress = w.state.world.eraProgress;
  let grudge = r.grudge;
  let total = 0;
  const out: RivalProduct[] = [];
  for (const p of r.products) {
    if (p.status !== 'live') {
      out.push(p);
      continue;
    }
    const cat = index.categories.get(p.categoryId);
    const seg = index.segments.get(p.targetSegmentId);
    let dims = p.dims;
    let unitCost = p.unitCost;
    let dimsEraF = p.dimsEraF;
    if (dimsEraF < 0 || Math.abs(w.eraF - dimsEraF) >= B.dimsEraStep) {
      const build = rivalBuild(p.componentIds, w.eraF, r.modifiers, K, index);
      dims = build.dims;
      unitCost = build.unitCost;
      dimsEraF = w.eraF;
    }
    // Price: list × war cut, floored at unit cost × minMarkup, capped like the player's.
    let basePrice = p.basePrice;
    let price = 0;
    if (p.businessModel !== 'ads') {
      if (arch.monetize && p.shareSlow >= B.monetizeShare && cat) {
        basePrice += (eraAt(cat.refPrice, w.era) * B.monetizePrice - basePrice) * B.monetizeLerp;
      }
      price = Math.max(basePrice * (p.priceWarUntil > tick ? 1 - arch.warCut : 1), unitCost * arch.minMarkup);
      if (cat) price = Math.min(price, maxPriceOf(cat, w.era, K));
    }
    // Share EMAs and the overtake grudge.
    const s = p.last.shareBySegment[p.targetSegmentId] ?? 0;
    const pp = playerPoolOf(w, p.targetSegmentId, p.categoryId);
    const playerAhead = pp !== undefined && pp.share > s && s > 0;
    if (playerAhead && !p.playerAhead) grudge += B.grudge.overtake;
    // Marketing: a target share of voice in its pool, or a share of its revenue.
    let poolWeekly = 0;
    if (seg && seg.eras.length > 0) {
      const mix = driftedParams(seg, w.era, eraProgress, K).categoryMix[p.categoryId] ?? 0;
      poolWeekly = ((w.state.market.segments[seg.id]?.size ?? 0) * mix) / w.W;
    }
    const marketingBudget = aust * Math.max(sovBudget * poolWeekly, arch.mktRevFrac * p.last.revenue);
    total += marketingBudget;
    // Rehost: every rehostWeeks, or at once when the host is gone.
    let platformId = p.platformId;
    let lastHostCheck = p.lastHostCheck;
    if (cat && cat.hostCategories.length > 0 && (platformId === null || tick - lastHostCheck >= K.rehostWeeks || !wasLive(w, platformId))) {
      platformId = hostFor(w.state, r, cat, arch.ownPlatform, ctx.data, K) ?? platformId;
      lastHostCheck = tick;
    }
    const same = p.brandMod.consumer === brandModC && p.brandMod.enterprise === brandModE;
    out.push({
      ...p,
      dims,
      unitCost,
      dimsEraF,
      basePrice,
      price,
      shareFast: p.shareFast + B.shareFastA * (s - p.shareFast),
      shareSlow: p.shareSlow + B.shareSlowA * (s - p.shareSlow),
      playerAhead,
      marketingBudget,
      marketingPower: 0,
      salesPower: r.salesPower,
      brand,
      brandMod: same ? p.brandMod : { consumer: brandModC, enterprise: brandModE },
      platformId,
      lastHostCheck,
    });
  }
  r.products = out;
  r.grudge = clampGrudge(grudge, B);
  return total;
}

/** Launches a finished product (null while its parts, category or host aren't available yet). */
function launch(
  p: RivalProduct,
  r: RivalState,
  products: readonly RivalProduct[],
  w: Work,
): { p: RivalProduct; predecessor: RivalProduct | null } | null {
  const { B, K, ctx, tick } = w;
  const index = contentIndex(ctx.data);
  const cat = index.categories.get(p.categoryId);
  const seg = index.segments.get(p.targetSegmentId);
  if (!cat || !seg || seg.eras.length === 0 || !categoryInEra(cat, w.era) || !r.unlocked.categories.includes(cat.id)) return null;
  const def = rivalIndex(ctx.data).defs.get(r.archetype);
  const fw = driftedParams(seg, w.era, w.state.world.eraProgress, K).featureWeights;
  const componentIds = resolveDesign(r, cat, p.componentIds, fw, w.eraF, K, ctx.data);
  if (!componentIds) return null;
  const model =
    r.unlocked.businessModels.includes(p.businessModel) && cat.businessModels.includes(p.businessModel)
      ? p.businessModel
      : modelFor(r, cat, def?.modelPrefs ?? []);
  if (!model) return null;
  let platformId = p.platformId;
  if (cat.hostCategories.length > 0 && (platformId === null || !wasLive(w, platformId))) {
    platformId = hostFor(w.state, r, cat, B.arch[r.archetype].ownPlatform, ctx.data, K);
    if (platformId === null) return null;
  }
  const quality = clamp(
    p.qualityTarget * (B.execBase + (1 - B.execBase) * Math.min(1, w.comp)) + modOf(r.modifiers, 'qualityBonus') + ctx.rng.normal(0, B.qualityNoise),
    1,
    ctx.balance.products.qualityMax,
  );
  const pred = p.predecessorId === null ? null : (products.find((x) => x.id === p.predecessorId && x.status === 'live') ?? null);
  const P = ctx.balance.products;
  const next: RivalProduct = {
    ...p,
    componentIds,
    businessModel: model,
    platformId,
    status: 'live',
    quality,
    freshness: 1,
    launchedTick: tick,
    lastHostCheck: tick,
    dimsEraF: -1,
    // M39 D2: a locked-out fast follow starts at the awareness floor (the market also gives it no launch buzz).
    awareness: pred && !p.followLocked ? Math.max(K.awarenessMin, pred.awareness * P.migrationFrac) : K.awarenessMin,
    installedBase: pred ? pred.installedBase * P.migrationFrac : 0,
    users: pred ? pred.users * P.migrationFrac : 0,
    price: model === 'ads' ? 0 : p.basePrice,
    basePrice: model === 'ads' ? 0 : p.basePrice,
  };
  const copied = p.copyOf === null ? null : (w.state.products.find((x) => x.id === p.copyOf) ?? null);
  const followed = p.followOf === null ? null : (w.state.products.find((x) => x.id === p.followOf) ?? null);
  // M39 D2: the locked channel's utility edge runs lockWeeks from the entrant's launch.
  if (followed && p.followLocked) patchProduct(w, followed.id, { lockUntil: tick + B.follow.lockWeeks });
  const text = copied
    ? `${r.name} launched ${next.name}, a copy of your ${copied.name}.`
    : followed
      ? `${r.name} launched ${next.name}, going after your ${followed.name}.`
      : pred
      ? `${r.name} launched ${next.name}, replacing ${pred.name}.`
      : `${r.name} launched ${next.name}.`;
  move(w, r, 'launch', text, copied || followed ? 'warning' : 'info');
  return { p: next, predecessor: pred };
}

// --- funding & death (§3.3) ------------------------------------------------------------------------------------

function fail(i: number, w: Work): void {
  const { B, ctx, tick } = w;
  const r = w.rivals[i] as RivalState;
  let buyerIdx = -1;
  if (B.arch[r.archetype].acquirable) {
    for (let j = 0; j < w.rivals.length; j++) {
      const b = w.rivals[j] as RivalState;
      if (j === i || b.status !== 'active' || B.arch[b.archetype].absorb <= 0 || b.cash < r.valuation) continue;
      if (buyerIdx < 0 || b.cash > (w.rivals[buyerIdx] as RivalState).cash) buyerIdx = j;
    }
  }
  if (buyerIdx >= 0) {
    const buyer = w.rivals[buyerIdx] as RivalState;
    if (ctx.rng.chance(B.arch[buyer.archetype].absorb)) {
      absorbInto(buyerIdx, i, w);
      return;
    }
  }
  w.rivals[i] = { ...r, status: 'dead', endedTick: tick, products: [], capacity: 0 };
  move(w, r, 'bankrupt', `${r.name} ran out of money and shut down.`, 'info');
}

function absorbInto(buyerIdx: number, targetIdx: number, w: Work): void {
  const buyer = w.rivals[buyerIdx] as RivalState;
  const target = w.rivals[targetIdx] as RivalState;
  const res = absorbRival(buyer, target, w.tick, w.ctx.data, w.ctx.balance);
  w.rivals[buyerIdx] = res.buyer;
  w.rivals[targetIdx] = res.target;
  move(w, buyer, 'absorb', `${buyer.name} acquired ${target.name} for ${formatMoney(res.price)}.`, 'info');
}

// --- research (§3.4) -------------------------------------------------------------------------------------------

/**
 * Research memo for a rival's owned set (keyed by its `owned` object; valid for one archetype, era, `locked`
 * record, content and research balance): the next target per discipline, and the last node per discipline
 * found startable. Every input of rivalStartable is in the key, so both are exact.
 */
interface TargetMemo {
  archetype: string;
  era: number;
  /** The `locked` record the memo was computed with (locks can change without new owned nodes). */
  locked: RivalState['locked'];
  data: TickContext['data'];
  R: TickContext['balance']['research'];
  /** Discipline index → node id, null = none, undefined = not computed yet. */
  byDisc: (string | null | undefined)[];
  /** Discipline index → id of a node known to be rivalStartable (non-moonshot), or undefined. */
  startable: (string | undefined)[];
}
const TARGET_MEMO = new WeakMap<object, TargetMemo>();

function targetMemo(r: RivalState, w: Work): TargetMemo {
  const data = w.ctx.data;
  const R = w.ctx.balance.research;
  let memo = TARGET_MEMO.get(r.owned);
  if (!memo || memo.archetype !== r.archetype || memo.era !== w.era || memo.locked !== r.locked || memo.data !== data || memo.R !== R) {
    memo = { archetype: r.archetype, era: w.era, locked: r.locked, data, R, byDisc: [], startable: [] };
    TARGET_MEMO.set(r.owned, memo);
  }
  return memo;
}

/** rivalStartable for a non-moonshot node, memoized per discipline. */
function startableIn(memo: TargetMemo, node: TechNode, r: RivalState, di: number, w: Work): boolean {
  if (memo.startable[di] === node.id) return true;
  if (!rivalStartable(node, r, w.era, w.ctx.balance.research)) return false;
  memo.startable[di] = node.id;
  return true;
}

function pickTarget(r: RivalState, d: Discipline, di: number, w: Work, memo: TargetMemo): TechNode | null {
  const R = w.ctx.balance.research;
  const tech = techIndex(w.ctx.data);
  for (const id of r.copyNeeds) {
    const n = tech.byId.get(id);
    if (n && n.discipline === d && rivalStartable(n, r, w.era, R)) return n;
  }
  const hit = memo.byDisc[di];
  if (hit !== undefined) return hit === null ? null : (tech.byId.get(hit) ?? null);
  const index = rivalIndex(w.ctx.data);
  let found: TechNode | null = null;
  for (const n of index.priorityByDisc.get(r.archetype)?.get(d) ?? []) {
    if (rivalStartable(n, r, w.era, R)) {
      found = n;
      break;
    }
  }
  if (!found) {
    let best = Infinity;
    for (const n of index.nodesByDisc.get(d) ?? []) {
      if (!rivalStartable(n, r, w.era, R)) continue;
      const c = n.baseCost * eraAt(R.eraMult, n.era) * (n.era > w.era ? R.aheadMult : 1);
      if (c < best) {
        best = c;
        found = n;
      }
    }
  }
  memo.byDisc[di] = found ? found.id : null;
  return found;
}

/** Research step; mutates the working rival and returns it (a new object when nodes were completed). */
function research(r: RivalState, w: Work): RivalState {
  const { B, ctx } = w;
  const R = ctx.balance.research;
  const arch = B.arch[r.archetype];
  const tech = techIndex(ctx.data);
  const banks = { ...r.banks };
  const targets = { ...r.targets };
  const progress0 = r.progress;
  const memo = targetMemo(r, w);
  let progress = progress0;
  let done: TechNode[] | null = null;
  for (let di = 0; di < DISCIPLINES.length; di++) {
    const d = DISCIPLINES[di] as Discipline;
    const rate = r.rpRate[d];
    let bank = Math.min(banks[d] + rate, B.bankCapWeeks * rate);
    const cur = targets[d];
    let node = cur === null ? null : (tech.byId.get(cur) ?? null);
    const moonshot = node !== null && node.type === 'moonshot';
    if (!node || !(moonshot ? rivalMoonshotStartable(node, r, w.era, w.tick, R) : startableIn(memo, node, r, di, w))) {
      node = pickTarget(r, d, di, w, memo);
      targets[d] = node ? node.id : null;
    }
    if (node && bank > 0) {
      const seen = nodeSeen(node.id, w.state.research.owned, w.rivals, r.id);
      const cost = rivalNodeCost(node, r, seen, r.copyNeeds.length > 0 && r.copyNeeds.includes(node.id), w.era, R, arch, B);
      const have = progress[node.id] ?? 0;
      const spend = Math.max(0, Math.min(bank, cost - have, cost / B.minWeeks));
      bank -= spend;
      if (progress === progress0) progress = { ...progress0 };
      progress[node.id] = have + spend;
      if (have + spend >= cost * (1 - COMPLETE_EPS)) {
        targets[d] = null;
        if (node.moonshot && node.type === 'moonshot' && !ctx.rng.chance(rivalMoonshotChance(node, r))) {
          progress[node.id] = cost * node.moonshot.failure.keepFrac;
          r.moonshotCooldown = { ...r.moonshotCooldown, [node.id]: w.tick + node.moonshot.failure.cooldownWeeks };
          move(w, r, 'research', `${r.name}'s attempt at ${node.name} failed.`);
        } else {
          (done ??= []).push(node);
        }
      }
    }
    banks[d] = bank;
  }
  r.banks = banks;
  r.targets = targets;
  r.progress = progress;
  if (!done) return r;
  const next = withNodesTracked(r, done, w);
  for (const n of done) {
    if (n.type === 'doctrine') move(w, next, 'research', `${next.name} adopted ${n.name}.`);
    else if (n.type === 'moonshot') move(w, next, 'research', `${next.name} achieved ${n.name}. It no longer wins you the game.`, 'warning');
  }
  return next;
}

/** withNodes plus research.observed and copy-need bookkeeping. */
function withNodesTracked(r: RivalState, nodes: readonly TechNode[], w: Work): RivalState {
  const next = withNodes(r, nodes, w.tick, w.ctx.data);
  for (const n of nodes) observe(w, n.id);
  const done = new Set(nodes.map((n) => n.id));
  return r.copyNeeds.some((id) => done.has(id)) ? { ...next, copyNeeds: next.copyNeeds.filter((id) => !done.has(id)) } : next;
}

// --- planning (§3.6) -------------------------------------------------------------------------------------------

/** Planning (every planWeeks); mutates the working rival and returns the one to continue with. */
function plan(i: number, r: RivalState, w: Work): RivalState {
  const { B, K, ctx, tick } = w;
  const arch = B.arch[r.archetype];
  const index = contentIndex(ctx.data);
  const def = rivalIndex(ctx.data).defs.get(r.archetype);
  const P = ctx.balance.products;
  r.nextPlanTick = Math.max(r.nextPlanTick + arch.planWeeks, tick + 1);

  // a. Lifecycle: retire, new version or update.
  const keep: RivalProduct[] = [];
  for (const p of r.products) {
    const cat = index.categories.get(p.categoryId);
    const outOfEra = !cat || !categoryInEra(cat, w.era);
    const weak = p.status === 'live' && p.launchedTick !== null && tick - p.launchedTick >= B.retireMinWeeks && p.shareSlow < B.retireShare;
    if (outOfEra || weak) move(w, r, 'retire', `${r.name} retired ${p.name}.`);
    else keep.push(p);
  }
  if (keep.length !== r.products.length) r.products = keep;
  let nDev = r.products.filter((p) => p.status === 'development').length;
  let updateCost = 0;
  let versioned = false;
  const newVersions: RivalProduct[] = [];
  const products = r.products.map((p) => {
    if (p.status !== 'live') return p;
    const cat = index.categories.get(p.categoryId);
    const seg = index.segments.get(p.targetSegmentId);
    if (!cat || !seg || seg.eras.length === 0) return p;
    if (!versioned && nDev < B.maxDevParallel && !r.products.some((x) => x.predecessorId === p.id)) {
      const fw = driftedParams(seg, w.era, w.state.world.eraProgress, K).featureWeights;
      const design = bestDesign(r, cat, fw, w.eraF, K, ctx.data);
      if (design && !sameIds(design, p.componentIds)) {
        const fb = featureValue(rivalBuild(design, w.eraF, r.modifiers, K, index).dims, fw);
        if (fb >= (1 + B.refreshGain) * featureValue(p.dims, fw)) {
          versioned = true;
          nDev += 1;
          const id = `rp-${w.nextId}`;
          w.nextId += 1;
          newVersions.push(
            newRivalProduct(
              {
                id,
                name: rivalProductName(r, cat, p),
                ownerId: r.id,
                cat,
                targetSegmentId: p.targetSegmentId,
                componentIds: design,
                model: p.businessModel,
                qualityTarget: arch.quality,
                basePrice: p.businessModel === 'ads' ? 0 : listPrice(cat, p.businessModel, w.era, arch.priceMult, ctx.rng.normal(0, B.priceNoise)),
                platformId: p.platformId,
                tick,
                readyTick: tick + B.minDevWeeks,
                copyOf: null,
                predecessorId: p.id,
              },
              P,
              ctx.data,
            ),
          );
          move(w, r, 'enter', `${r.name} is building a new version of ${p.name}.`);
          return p;
        }
      }
    }
    if (p.freshness < B.updateFresh) {
      updateCost += p.devRequired * P.updateFrac * w.dpPrice;
      const cap = Math.min(P.qualityMax, p.qualityTarget + P.updateQualityHeadroom);
      return { ...p, freshness: Math.min(1, p.freshness + P.updateFreshness), quality: Math.max(p.quality, Math.min(cap, p.quality + P.updateQuality)) };
    }
    return p;
  });
  if (updateCost > 0) {
    // Updates are development work: booked in this week's spend (dev and total) as well as cash.
    r.cash -= updateCost;
    r.spend = { ...r.spend, dev: r.spend.dev + updateCost, total: r.spend.total + updateCost };
  }
  r.products = newVersions.length > 0 ? [...products, ...newVersions] : products;

  // b. Enter a new pool.
  // b′. At a full portfolio, rotate into a strongly preferred new category (M18).
  let top: PoolChoice[] | null = null;
  if (def && r.products.length === arch.maxProducts && nDev < B.maxDevParallel) {
    const rot = rotation(r, def, w);
    if (rot) {
      r.products = r.products.filter((p) => p.id !== rot.victim.id);
      move(w, r, 'retire', `${r.name} retired ${rot.victim.name}.`);
      top = rot.top;
    }
  }
  if (def && r.products.length < arch.maxProducts && nDev < B.maxDevParallel) {
    top ??= rankPools(r, arch, def, planOf(w), aggrOf(r, w)).slice(0, B.topPools);
    if (top.length > 0) {
      const pick = ctx.rng.weighted(top, (x) => x.score);
      const id = `rp-${w.nextId}`;
      w.nextId += 1;
      const basePrice = listPrice(pick.cat, pick.model, w.era, arch.priceMult, ctx.rng.normal(0, B.priceNoise));
      const p = newRivalProduct(
        {
          id,
          name: rivalProductName(r, pick.cat, null, pick.segment),
          ownerId: r.id,
          cat: pick.cat,
          targetSegmentId: pick.segment.id,
          componentIds: pick.componentIds,
          model: pick.model,
          qualityTarget: arch.quality,
          basePrice,
          platformId: pick.platformId,
          tick,
          readyTick: tick + B.minDevWeeks,
          copyOf: null,
          predecessorId: null,
        },
        P,
        ctx.data,
      );
      r.products = [...r.products, p];
      move(w, r, 'enter', `${r.name} is developing a ${pick.cat.name} for the ${pick.segment.name} market.`);
    }
  }

  // Victory moonshots (balance lever, off by default): only in the last era.
  if (B.moonshotAttemptChance > 0 && w.era >= ctx.balance.world.eraCount) attemptMoonshots(r, w);

  // c. One strategic reaction.
  return strategic(i, r, w);
}

/**
 * New-category rotation (rivals.md §3.6 b′): the best pools in rotation categories (strong preference, opened at
 * most `rotate.eraLag` eras ago, none of the rival's products in it) and the product to retire for them, or null.
 */
function rotation(r: RivalState, def: RivalArchetypeDef, w: Work): { victim: RivalProduct; top: PoolChoice[] } | null {
  const { B, ctx } = w;
  const index = contentIndex(ctx.data);
  const has = new Set(r.products.map((p) => p.categoryId));
  const cats = new Set<string>();
  for (const [catId, pref] of Object.entries(def.categoryPrefs)) {
    const cat = index.categories.get(catId);
    if (!cat || pref < B.rotate.prefMin || has.has(catId) || cat.eraFrom < w.era - B.rotate.eraLag || !B.rotate.kinds.includes(cat.kind)) continue;
    if (categoryInEra(cat, w.era) && r.unlocked.categories.includes(catId)) cats.add(catId);
  }
  if (cats.size === 0) return null;
  const victim = weakestVictim(r, w);
  if (!victim) return null;
  const top = rankPools(r, B.arch[r.archetype], def, planOf(w), aggrOf(r, w))
    .filter((x) => cats.has(x.cat.id))
    .slice(0, B.topPools);
  return top.length > 0 ? { victim, top } : null;
}

/** Targets startable victory moonshots on chance(moonshotAttemptChance × arch.risk); mutates the working rival. */
function attemptMoonshots(r: RivalState, w: Work): void {
  const { B, ctx, tick } = w;
  const R = ctx.balance.research;
  const risk = B.arch[r.archetype].risk;
  for (const n of rivalIndex(ctx.data).victoryMoonshots) {
    const cur = r.targets[n.discipline];
    if (cur === n.id || (cur !== null && techIndex(ctx.data).byId.get(cur)?.type === 'moonshot')) continue;
    if (!rivalMoonshotStartable(n, r, w.era, tick, R) || !ctx.rng.chance(B.moonshotAttemptChance * risk)) continue;
    r.targets = { ...r.targets, [n.discipline]: n.id };
    move(w, r, 'research', `${r.name} is attempting ${n.name}.`, 'warning');
  }
}

function strategic(i: number, r: RivalState, w: Work): RivalState {
  const { B, ctx, tick } = w;
  const arch = B.arch[r.archetype];
  const aggr = aggrOf(r, w);
  const cd = r.cooldownUntil;
  const pending = waitingOffers(w.state.events);

  // Offer to buy the player.
  if (arch.offer > 0 && tick >= cd.offer && !pending.some((o) => o.params.rivalId === r.id && offerKindOf(o.eventId) === 'buyout')) {
    const vp = playerValueOf(w);
    const price = vp * (1 + arch.acqPremium);
    if (vp >= B.offerMinFrac * r.valuation && vp <= B.offerMaxFrac * r.valuation && r.cash >= price) {
      if (ctx.rng.chance(arch.offer * aggr)) {
        w.offers.push({ kind: 'buyout', eventId: 'rival_acquisition_offer', rivalId: r.id, employeeId: null, productId: null, amount: price });
        move(w, r, 'buyoutOffer', `${r.name} offered ${formatMoney(price)} for ${w.state.company.name}.`);
        r.cooldownUntil = { ...cd, offer: tick + B.offerCooldown };
        return r;
      }
    }
  }

  // Patent suit over a component the rival owned first.
  if (arch.patent > 0 && tick >= cd.patent) {
    const target = infringing(r, w);
    if (target && ctx.rng.chance(arch.patent * aggr)) {
      const amount = Math.max(B.suitWeeks * target.last.revenue, B.suitMin * eraScale(w.era, ctx.balance));
      w.offers.push({ kind: 'patentSuit', eventId: 'patent_suit', rivalId: r.id, employeeId: null, productId: target.id, amount });
      move(w, r, 'patentSuit', `${r.name} sued over ${target.name}, demanding ${formatMoney(amount)}.`);
      r.cooldownUntil = { ...cd, patent: tick + B.suitCooldown };
      r.stats = { ...r.stats, suits: r.stats.suits + 1 };
      return r;
    }
  }

  // Absorb a threatening rival.
  if (arch.absorb > 0 && tick >= cd.absorb) {
    let best = -1;
    for (let j = 0; j < w.rivals.length; j++) {
      const t = w.rivals[j] as RivalState;
      if (j === i || t.status !== 'active' || !B.arch[t.archetype].acquirable) continue;
      if (t.valuation > B.buyCashFrac * r.cash) continue;
      if (!isThreat(r, t, B)) continue;
      if (best < 0 || t.valuation > (w.rivals[best] as RivalState).valuation) best = j;
    }
    if (best >= 0 && ctx.rng.chance(arch.absorb * ctx.diff.rivalAggressionMult)) {
      w.rivals[i] = r;
      absorbInto(i, best, w);
      return w.rivals[i];
    }
  }
  return r;
}

/** A player live product using a component whose unlocking node this rival owned first (highest revenue). */
function infringing(r: RivalState, w: Work): ProductState | null {
  const unlock = rivalIndex(w.ctx.data).unlockNodeOf;
  const mine = w.state.research.owned;
  let best: ProductState | null = null;
  for (const p of w.state.products) {
    if (!isLiveStage(p.stage)) continue;
    let hit = false;
    for (const c of p.componentIds) {
      const n = unlock.get(c);
      const theirs = n === undefined ? undefined : r.owned[n];
      const ours = n === undefined ? undefined : mine[n];
      if (theirs !== undefined && ours !== undefined && theirs < ours) {
        hit = true;
        break;
      }
    }
    if (hit && (!best || p.last.revenue > best.last.revenue)) best = p;
  }
  if (best && waitingEvents(w.state.events).some((o) => o.params.productId === best.id)) return null;
  return best;
}

/** Same ids in the same order. */
function sameIds(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false;
  return true;
}

/** YoY growth ≥ threatGrowth, or a shared pool where the target holds ≥ threatShare. */
function isThreat(r: RivalState, t: RivalState, B: RivalsBalance): boolean {
  const first = t.revQ[0];
  if (t.revQ.length >= 5 && first !== undefined && first > 0 && t.revenueEma / first - 1 >= B.threatGrowth) return true;
  for (const p of t.products) {
    if (p.status !== 'live' || p.shareSlow < B.threatShare) continue;
    if (r.products.some((q) => q.categoryId === p.categoryId && q.targetSegmentId === p.targetSegmentId)) return true;
  }
  return false;
}

// --- weekly reactions (§3.7) -----------------------------------------------------------------------------------

/** Weekly reactions; mutate the working rival. */
function reactions(r: RivalState, w: Work, runway: number): void {
  const { B, ctx, tick } = w;
  const arch = B.arch[r.archetype];
  const aggr = aggrOf(r, w);

  // Price war.
  if (arch.priceWar > 0 && tick >= r.cooldownUntil.priceWar && runway >= B.warMinRunway && playerSells(w)) {
    let idx = -1;
    for (let k = 0; k < r.products.length; k++) {
      const p = r.products[k] as RivalProduct;
      if (p.status !== 'live' || p.priceWarUntil > tick || p.businessModel === 'ads') continue;
      const pp = playerPoolOf(w, p.targetSegmentId, p.categoryId);
      if (!pp) continue;
      const mine = p.last.shareBySegment[p.targetSegmentId] ?? 0;
      if (pp.share > mine && (p.shareFast < p.shareSlow * (1 - B.warDrop) || pp.price <= p.price * (1 - B.undercut))) {
        idx = k;
        break;
      }
    }
    if (idx >= 0 && ctx.rng.chance(arch.priceWar * aggr)) {
      const p = r.products[idx] as RivalProduct;
      const until = tick + B.warWeeks;
      const price = Math.max(p.basePrice * (1 - arch.warCut), p.unitCost * arch.minMarkup);
      const products = r.products.slice();
      products[idx] = { ...p, priceWarUntil: until, price: p.price > 0 ? price : p.price };
      r.products = products;
      r.grudge = clampGrudge(r.grudge + B.grudge.undercut, B);
      r.cooldownUntil = { ...r.cooldownUntil, priceWar: tick + B.warCooldown };
      r.stats = { ...r.stats, priceWars: r.stats.priceWars + 1 };
      move(w, r, 'priceWar', `${r.name} slashed the price of ${p.name} by ${Math.round(arch.warCut * 100)}% to fight you.`, 'warning');
    }
  }

  // Poach a star.
  if (arch.poach > 0 && tick >= r.cooldownUntil.poach && poachable(w)) {
    if (ctx.rng.chance(B.poachBase * arch.poach * aggr * modOf(w.state.research.modifiers, 'poachChance'))) {
      const pool = poachTargets(w);
      const t = pool.some((x) => x.weight > 0) ? ctx.rng.weighted(pool, (x) => x.weight) : ctx.rng.pick(pool);
      const amount = t.mkt * (B.poachOffer + B.poachCompOffer * (w.comp - 1));
      w.offers.push({ kind: 'poach', eventId: 'star_poached', rivalId: r.id, employeeId: t.e.id, productId: null, amount });
      r.cooldownUntil = { ...r.cooldownUntil, poach: tick + B.poachCooldown };
      move(w, r, 'poach', `${r.name} made an offer to ${t.e.name}.`);
    }
  }

  // Copy a player hit.
  if (arch.copy > 0 && tick >= r.cooldownUntil.copy && r.products.length < arch.maxProducts) {
    let hit: ProductState | null = null;
    let hitShare = 0;
    for (const p of w.state.products) {
      if (!isLiveStage(p.stage) || p.launchedTick === null || tick - p.launchedTick < B.hitMinWeeks || r.copied.includes(p.id)) continue;
      const s = p.last.shareBySegment[p.targetSegmentId] ?? 0;
      if (s >= B.hitShare && s > hitShare) {
        hit = p;
        hitShare = s;
      }
    }
    if (hit && ctx.rng.chance(arch.copy * aggr)) copyProduct(r, hit, w);
  }
}

/** Starts a copy of a player hit; mutates the working rival. */
function copyProduct(r: RivalState, hit: ProductState, w: Work): void {
  const { B, K, ctx, tick } = w;
  const arch = B.arch[r.archetype];
  const index = contentIndex(ctx.data);
  const ri = rivalIndex(ctx.data);
  const cat = index.categories.get(hit.categoryId);
  if (!cat) return;
  const def = ri.defs.get(r.archetype);
  const model =
    r.unlocked.businessModels.includes(hit.businessModel) && cat.businessModels.includes(hit.businessModel)
      ? hit.businessModel
      : (modelFor(r, cat, def?.modelPrefs ?? []) ?? hit.businessModel);
  const needs = copyNeedsFor(r, hit, cat, w);
  const delay = copyDelay(modOf(w.state.research.modifiers, 'rivalCopySpeed'), w.comp, B);
  const id = `rp-${w.nextId}`;
  w.nextId += 1;
  const p = newRivalProduct(
    {
      id,
      name: rivalProductName(r, cat, null, contentIndex(ctx.data).segments.get(hit.targetSegmentId) ?? null),
      ownerId: r.id,
      cat,
      targetSegmentId: hit.targetSegmentId,
      componentIds: hit.componentIds.slice(),
      model,
      qualityTarget: Math.min(B.copyQualityMax, hit.quality * B.copyQuality),
      basePrice: hit.price * arch.copyPriceMult,
      platformId: cat.hostCategories.length > 0 ? hostFor(w.state, r, cat, arch.ownPlatform, ctx.data, K) : null,
      tick,
      readyTick: tick + delay,
      copyOf: hit.id,
      predecessorId: null,
    },
    ctx.balance.products,
    ctx.data,
  );
  r.products = [...r.products, p];
  r.copied = [...r.copied, hit.id];
  r.copyNeeds = needs;
  r.cooldownUntil = { ...r.cooldownUntil, copy: tick + B.copyCooldown };
  r.stats = { ...r.stats, copies: r.stats.copies + 1 };
  move(w, r, 'copy', `${r.name} is copying your ${hit.name}.`, 'warning');
}

/** The rival's copy needs plus the nodes it lacks for `hit`'s components and category (copies and fast follows). */
function copyNeedsFor(r: RivalState, hit: ProductState, cat: ProductCategory, w: Work): string[] {
  const ri = rivalIndex(w.ctx.data);
  const needs = new Set(r.copyNeeds);
  for (const c of hit.componentIds) {
    const n = ri.unlockNodeOf.get(c);
    if (n !== undefined && !r.unlocked.components.includes(c) && r.owned[n] === undefined) needs.add(n);
  }
  const catNode = ri.categoryNodeOf.get(cat.id);
  if (catNode !== undefined && !r.unlocked.categories.includes(cat.id) && r.owned[catNode] === undefined) needs.add(catNode);
  return needs.size === r.copyNeeds.length ? r.copyNeeds : [...needs];
}

// --- fast follows (M39 D1, m39-living-market.md §D1) --------------------------------------------------------------

/** Records a change to a player product, applied in `finish` (merged with earlier changes this tick). */
function patchProduct(w: Work, id: string, patch: Partial<ProductState>): void {
  w.productPatches ??= new Map();
  const prev = w.productPatches.get(id);
  w.productPatches.set(id, prev ? { ...prev, ...patch } : patch);
}

/** Whether an archetype's `followOn` admits category `cat` (any; b2b; hardware / software by category kind). */
export function followAdmits(on: FollowOn, cat: Pick<ProductCategory, 'b2b' | 'kind'>): boolean {
  if (on === 'any') return true;
  if (on === 'b2b') return cat.b2b;
  return cat.kind === on;
}

/**
 * The follower's weight for category `catId`: arch.follow × max(catPref, follow.prefFloor) × (1 + grudge / grudgeRef);
 * 0 when the archetype never follows or its `followOn` excludes the category.
 */
export function followWeight(
  r: Pick<RivalState, 'archetype' | 'grudge'>,
  cat: Pick<ProductCategory, 'id' | 'b2b' | 'kind'>,
  catPref: number,
  B: RivalsBalance,
): number {
  const arch = B.arch[r.archetype];
  if (!(arch.follow > 0) || !followAdmits(arch.followOn, cat)) return 0;
  return arch.follow * Math.max(catPref, B.follow.prefFloor) * (1 + r.grudge / B.grudgeRef);
}

/** The weakest non-platform live product a rival may retire for a new entry (the b′ victim rule), or null. */
function weakestVictim(r: RivalState, w: Work): RivalProduct | null {
  const index = contentIndex(w.ctx.data);
  let victim: RivalProduct | null = null;
  let low = Infinity;
  for (const p of r.products) {
    if (p.status !== 'live' || p.launchedTick === null || w.tick - p.launchedTick < w.B.retireMinWeeks) continue;
    if (index.categories.get(p.categoryId)?.isPlatform !== false) continue;
    if (r.products.some((x) => x.predecessorId === p.id)) continue;
    const rev = p.last.revenue + p.last.feeRevenue;
    if (rev < low || (rev === low && victim !== null && p.id < victim.id)) {
      low = rev;
      victim = p;
    }
  }
  return victim;
}

/**
 * M39 D1: counts each live player product's uncontested weeks (no live or in-development rival product in its
 * category, last week's revenue ≥ follow.minRev × eraScale) and, at follow.weeks, starts one fast follow by the
 * argmax follower (ties by array order; no rng draw) and queues its announcement (rival_follow_announce).
 */
function fastFollows(w: Work): void {
  const { B, ctx, tick } = w;
  const F = B.follow;
  const index = contentIndex(ctx.data);
  const defs = rivalIndex(ctx.data).defs;
  const contested = new Set<string>();
  for (const r of w.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) contested.add(p.categoryId);
  }
  const bar = F.minRev * eraScale(w.era, ctx.balance);
  for (const p of w.state.products) {
    if (!isLiveStage(p.stage)) continue;
    const open = !contested.has(p.categoryId) && p.last.revenue >= bar;
    let weeks = open ? p.uncontestedWeeks + 1 : 0;
    const cat = index.categories.get(p.categoryId);
    if (weeks >= F.weeks && cat && categoryInEra(cat, w.era)) {
      let best = -1;
      let bestW = 0;
      for (let k = 0; k < w.rivals.length; k++) {
        const r = w.rivals[k] as RivalState;
        if (r.status !== 'active' || tick < r.cooldownUntil.follow) continue;
        const weight = followWeight(r, cat, defs.get(r.archetype)?.categoryPrefs[cat.id] ?? 0, B);
        if (!(weight > bestW)) continue;
        if (r.products.length >= B.arch[r.archetype].maxProducts && weakestVictim(r, w) === null) continue;
        best = k;
        bestW = weight;
      }
      if (best >= 0) {
        startFollow(best, p, cat, w);
        contested.add(p.categoryId);
        weeks = 0;
      } else weeks = F.weeks;
    }
    if (weeks !== p.uncontestedWeeks) patchProduct(w, p.id, { uncontestedWeeks: weeks });
  }
}

/** Starts rival `idx`'s fast follow of player product `hit` (like copyProduct, at the archetype's own quality). */
function startFollow(idx: number, hit: ProductState, cat: ProductCategory, w: Work): void {
  const { B, K, ctx, tick } = w;
  const r: RivalState = { ...(w.rivals[idx] as RivalState) };
  const arch = B.arch[r.archetype];
  if (r.products.length >= arch.maxProducts) {
    const victim = weakestVictim(r, w);
    if (!victim) return;
    r.products = r.products.filter((p) => p.id !== victim.id);
    move(w, r, 'retire', `${r.name} retired ${victim.name}.`);
  }
  const def = rivalIndex(ctx.data).defs.get(r.archetype);
  const model =
    r.unlocked.businessModels.includes(hit.businessModel) && cat.businessModels.includes(hit.businessModel)
      ? hit.businessModel
      : (modelFor(r, cat, def?.modelPrefs ?? []) ?? hit.businessModel);
  const lead = Math.round(B.follow.leadWeeks / Math.max(1e-9, modOf(w.state.research.modifiers, 'rivalCopySpeed') * w.comp));
  const id = `rp-${w.nextId}`;
  w.nextId += 1;
  const p = newRivalProduct(
    {
      id,
      name: rivalProductName(r, cat, null, contentIndex(ctx.data).segments.get(hit.targetSegmentId) ?? null),
      ownerId: r.id,
      cat,
      targetSegmentId: hit.targetSegmentId,
      componentIds: hit.componentIds.slice(),
      model,
      qualityTarget: arch.quality,
      basePrice: hit.price * arch.copyPriceMult,
      platformId: cat.hostCategories.length > 0 ? hostFor(w.state, r, cat, arch.ownPlatform, ctx.data, K) : null,
      tick,
      readyTick: tick + lead,
      copyOf: null,
      predecessorId: null,
      followOf: hit.id,
    },
    ctx.balance.products,
    ctx.data,
  );
  r.products = [...r.products, p];
  r.copyNeeds = copyNeedsFor(r, hit, cat, w);
  w.rivals[idx] = r;
  patchProduct(w, hit.id, { followedBy: r.id });
  move(w, r, 'follow', `${r.name} announced a new ${cat.name} to take on your ${hit.name}.`, 'warning');
  w.offers.push({ kind: 'follow', eventId: 'rival_follow_announce', rivalId: r.id, employeeId: null, productId: hit.id, amount: lead });
}

// --- entrants (§3.10) ------------------------------------------------------------------------------------------

function spawnEntrants(w: Work): void {
  const { B, ctx } = w;
  const active = w.rivals.filter((r) => r.status === 'active').length;
  const target = ctx.diff.rivalCount;
  if (target <= 0) return;
  const n = Math.max(0, Math.min(B.entrantsPerEra, target + B.extraAlive - active), target - 1 - active);
  const ri = rivalIndex(ctx.data);
  const weights = eraAt(B.entrantWeights, w.era);
  const kinds = RIVAL_ARCHETYPES.filter((a) => ri.defs.has(a) && weights[a] > 0);
  if (kinds.length === 0) return;
  for (let k = 0; k < n; k++) {
    const archetype = ctx.rng.weighted(kinds, (a) => weights[a]);
    const name = rivalName(ri.defs.get(archetype), w.rivals, ctx.rng);
    const id = `rival-${w.nextId}`;
    w.nextId += 1;
    const view = { ...w.state, rivals: w.rivals };
    const res = foundRival(
      view,
      { id, name, archetype, tick: w.tick, order: k, entrant: true, nextId: w.nextId, diff: ctx.diff },
      ctx.data,
      ctx.balance,
      ctx.rng,
    );
    w.nextId = res.nextId;
    for (const node of res.seeded) observe(w, node.id);
    w.rivals.push(res.rival);
    move(w, res.rival, 'founded', `${name} enters the market.`, 'info');
  }
}

export type { ArchBalance };
