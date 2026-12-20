// Events engine (docs/specs/events-eras.md §2–§3): content lookup, the `statValue` selector, conditions, subject
// binding, choice availability, effect application, placeholder text, the queue and resolution. Shared by the
// events system (pipeline step 8), the `resolveEvent`/`respondToOffer` actions, rivals/finance (which push
// reactive events) and the selectors. Pure: randomness only through ctx.rng.
import * as calendarModule from './calendar';
import * as economyModule from './economy';
import { absorbByStrongest, applyFinanceEventEffect, companyValue, debtToRevenueOf, financeEffectBlocked, isFinanceEffect, isPublicCompany, roundsTaken, stockSentiment } from './financeLink';
import * as formatModule from './format';
import * as logModule from './log';
import * as mathModule from './math';
import * as modifiersModule from './modifiers';
import * as productsModule from './products';
import * as researchModule from './research';
import * as rivalCoreModule from './rivalCore';
import * as scaleModule from './scale';
import * as typesModule from './types';
import type {
  ActiveModifier,
  CashBase,
  Employee,
  EventChoice,
  EventCondition,
  EventDef,
  EventEffect,
  EventHistoryEntry,
  EventInstance,
  EventParams,
  EventsState,
  GameData,
  GameState,
  LogKind,
  ModifierKey,
  PendingEvent,
  ProductState,
  RivalProduct,
  RivalState,
  StatKey,
  TechNode,
  TickContext,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { yearOfTick } = calendarModule;
const { runwayWeeks } = economyModule;
const { formatMoney } = formatModule;
const { appendLog } = logModule;
const { clamp } = mathModule;
const { foldActiveMods, modOf } = modifiersModule;
const { PLAYER_ID, contentIndex, isLiveStage, isUserStock } = productsModule;
const { nodeCost, playerCacheOf, techIndex, victoryMoonshotKnobs } = researchModule;
const { clampGrudge, withNodes } = rivalCoreModule;
const { eraScale } = scaleModule;
const { MODIFIER_GOOD_DIRECTION, MODIFIER_KINDS } = typesModule;

/** What the read-only helpers need (selectors pass no rng). */
export type ReadCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

export const NO_PARAMS: Readonly<EventParams> = { rivalId: null, employeeId: null, productId: null, amount: null };

// --- content index ---------------------------------------------------------------------------------------------

export interface EventIndex {
  byId: ReadonlyMap<string, EventDef>;
  /** Anchored events in data order (step 5 tries them in this order). */
  anchored: readonly EventDef[];
  random: readonly EventDef[];
  /** Each event's trigger conditions, cheapest first (an AND of pure checks, so order only affects speed). */
  conditions: ReadonlyMap<string, readonly EventCondition[]>;
}

/** Relative evaluation cost of a condition kind (lower runs first). */
const CONDITION_COST: Record<EventCondition['kind'], number> = {
  era: 0,
  year: 0,
  node: 1,
  macro: 1,
  eraStarted: 1,
  eventFired: 1,
  cashAtLeast: 2,
  rival: 2,
  liveCategory: 3,
  stat: 4,
  any: 5,
};

const INDEX_CACHE = new WeakMap<object, EventIndex>();

/** Content events by id and mode (built once per GameData). */
export function eventIndex(data: GameData): EventIndex {
  const cached = INDEX_CACHE.get(data.events);
  if (cached) return cached;
  const byId = new Map<string, EventDef>();
  const anchored: EventDef[] = [];
  const random: EventDef[] = [];
  const conditions = new Map<string, readonly EventCondition[]>();
  for (const e of data.events) {
    byId.set(e.id, e);
    conditions.set(
      e.id,
      [...e.trigger.conditions].sort((a, b) => CONDITION_COST[a.kind] - CONDITION_COST[b.kind]),
    );
    if (e.trigger.mode === 'anchored') anchored.push(e);
    else if (e.trigger.mode === 'random') random.push(e);
  }
  const index: EventIndex = { byId, anchored, random, conditions };
  INDEX_CACHE.set(data.events, index);
  return index;
}

/** Content event by id. */
export function eventById(data: GameData, id: string): EventDef | null {
  return eventIndex(data).byId.get(id) ?? null;
}

// --- stat values -----------------------------------------------------------------------------------------------

/** Per-pass memo of stat values (subject stats are never memoized). */
export type StatMemo = Map<StatKey, number>;

function liveCount(state: GameState, data: GameData, kind: 'hardware' | 'service' | null): number {
  const cats = contentIndex(data).categories;
  let n = 0;
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    if (kind === null || cats.get(p.categoryId)?.kind === kind) n += 1;
  }
  return n;
}

/** The owner ('player' or a rival id) of a live product, or null. */
function ownerOfLive(state: GameState, productId: string): string | null {
  for (const p of state.products) if (p.id === productId) return isLiveStage(p.stage) ? PLAYER_ID : null;
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) if (p.id === productId) return p.status === 'live' ? r.id : null;
  }
  return null;
}

function isHostedOnRival(state: GameState, p: ProductState): boolean {
  if (!isLiveStage(p.stage) || p.platformId === null) return false;
  const owner = ownerOfLive(state, p.platformId);
  return owner !== null && owner !== PLAYER_ID;
}

function computeStat(state: GameState, key: StatKey, ctx: ReadCtx, params: Readonly<EventParams>): number {
  const co = state.company;
  const B = ctx.balance;
  switch (key) {
    case 'runwayWeeks':
      return runwayWeeks(co) ?? Infinity;
    case 'cashScaled':
      return co.cash / eraScale(state.world.era, B);
    case 'revenueScaled':
      return co.revenueLastWeek / eraScale(state.world.era, B);
    case 'valuationScaled':
      return companyValue(state, B) / eraScale(state.world.era, B);
    case 'debtToRevenue':
      return debtToRevenueOf(state, B);
    case 'staff':
      return co.staff.length;
    case 'moraleAvg':
      return co.morale.avg;
    case 'burnoutAvg': {
      if (co.staff.length === 0) return 0;
      let sum = 0;
      for (const e of co.staff) sum += e.burnout;
      return sum / co.staff.length;
    }
    case 'stars': {
      let n = 0;
      for (const e of co.staff) if (!e.isFounder && e.skill >= B.events.starSkill) n += 1;
      return n;
    }
    case 'subjectLoyalty':
      return co.staff.find((e) => e.id === params.employeeId)?.loyalty ?? 0;
    case 'subjectSkill':
      return co.staff.find((e) => e.id === params.employeeId)?.skill ?? 0;
    case 'debtRatio':
      return co.debtRatio;
    case 'repConsumer':
      return co.reputation.consumer;
    case 'repEnterprise':
      return co.reputation.enterprise;
    case 'repInvestor':
      return co.reputation.investor;
    case 'dataLog':
      return Math.log10(1 + Math.max(0, co.data.amount));
    case 'dataLiability':
      return co.data.liability;
    case 'usersLog': {
      let users = 0;
      for (const p of state.products) if (isLiveStage(p.stage)) users += p.users;
      return Math.log10(1 + Math.max(0, users));
    }
    case 'liveProducts':
      return liveCount(state, ctx.data, null);
    case 'liveHardware':
      return liveCount(state, ctx.data, 'hardware');
    case 'liveService':
      return liveCount(state, ctx.data, 'service');
    case 'hostedOnRivals': {
      let n = 0;
      for (const p of state.products) if (isHostedOnRival(state, p)) n += 1;
      return n;
    }
    case 'topSegmentShare': {
      let top = 0;
      for (const s in state.market.segmentShares) top = Math.max(top, state.market.segmentShares[s]?.[PLAYER_ID] ?? 0);
      return top;
    }
    case 'segmentsAbove50': {
      let n = 0;
      for (const s in state.market.segmentShares) if ((state.market.segmentShares[s]?.[PLAYER_ID] ?? 0) >= B.events.segmentShareHigh) n += 1;
      return n;
    }
    case 'legacyShare':
      return state.market.legacyShare[PLAYER_ID] ?? 0;
    case 'boardPressure':
      return state.finance.boardPressure;
    case 'founderEquity':
      return state.finance.founderEquity;
    case 'isPublic':
      return isPublicCompany(state) ? 1 : 0;
    case 'sentiment':
      return stockSentiment(state);
    case 'rounds':
      return roundsTaken(state);
    case 'computeRented':
      return co.compute.rented;
    case 'macroValuation':
      return state.world.macro.valuation;
    case 'activeRivals': {
      let n = 0;
      for (const r of state.rivals) if (r.status === 'active') n += 1;
      return n;
    }
    case 'roundsBanned':
      return state.meta.weekly?.bans.rounds === true ? 1 : 0;
  }
}

/**
 * statValue(state, key) (events-eras.md §2): money ÷ eraScale, counts plain, `…Log` = log10(1 + x). Subject
 * stats read the bound employee from `params`. `runwayWeeks` is Infinity for a profitable company.
 */
export function statValue(state: GameState, key: StatKey, ctx: ReadCtx, params: Readonly<EventParams> = NO_PARAMS, memo: StatMemo | null = null): number {
  if (memo === null || key === 'subjectLoyalty' || key === 'subjectSkill') return computeStat(state, key, ctx, params);
  let v = memo.get(key);
  if (v === undefined) {
    v = computeStat(state, key, ctx, params);
    memo.set(key, v);
  }
  return v;
}

const productRevenue = (p: ProductState): number => p.last.revenue + p.last.feeRevenue;

/**
 * M29 D5: the weekly burn an event prices "weeks of burn" on, and the B7 floor measures: salaries + rent + other opex.
 * Compute and the fulfilment-contract retainer are left out: they are pass-through costs of serving sales (from era 4
 * compute alone is most of burn), so they would price a people or legal choice in compute bills.
 */
export function eventBurn(company: Pick<GameState['company'], 'burn'>): number {
  const b = company.burn;
  return b.salaries + b.rent + b.other;
}

/** M29 L5: the subject product of a product-scoped event (params.productId), while it still exists. */
function subjectProduct(state: GameState, params: Readonly<EventParams>): ProductState | null {
  if (params.productId === null) return null;
  return state.products.find((p) => p.id === params.productId) ?? null;
}

/**
 * The weekly revenue a `weeklyRevenue` effect reads (M29 L5): the subject product's revenue (sales + platform fees)
 * when the event is about a product, else the company's revenue last week.
 */
export function eventRevenueBase(state: GameState, params: Readonly<EventParams>): number {
  const p = subjectProduct(state, params);
  return p ? productRevenue(p) : state.company.revenueLastWeek;
}

/**
 * The B7 size floor's multiplier on harmful flat amounts before the order cap: max(1, size / (ref × eraScale)), size
 * = the subject product's revenue (L5) or max(company revenue, eventBurn) (D5). 1 before flatFloor.fromEra.
 */
function flatFloorMult(state: GameState, params: Readonly<EventParams>, ctx: ReadCtx): number {
  const F = ctx.balance.events.flatFloor;
  if (state.world.era < F.fromEra) return 1;
  const p = subjectProduct(state, params);
  const size = p ? productRevenue(p) : Math.max(state.company.revenueLastWeek, eventBurn(state.company));
  return Math.max(1, size / (F.ref * eraScale(state.world.era, ctx.balance)));
}

/**
 * M29 L4: one flat-cost scale per event, so the B7 floor never reorders its choices. Each choice's certain harmful
 * cash (chance branches excluded) splits into flat F_i (|value| × eraScale) and the rest O_i (weeks of revenue or burn,
 * a share of cash, a parameter). The scale s ∈ [1, flatFloorMult] is the largest at which, for every pair with
 * F_i + O_i < F_j + O_j at s = 1, s·F_i + O_i ≤ r·(s·F_j + O_j), r = max(flatFloor.dearerFrac, (F_i + O_i) / (F_j + O_j)):
 * a choice that cost less than another before the floor costs at most dearerFrac of it after (or its old fraction, if
 * larger). Events whose costs are all flat (or all non-flat) keep the full floor.
 */
export function eventFlatScale(state: GameState, def: EventDef | null, params: Readonly<EventParams>, ctx: ReadCtx): number {
  const sFloor = flatFloorMult(state, params, ctx);
  if (sFloor <= 1 || def === null || def.choices.length < 2) return sFloor;
  const es = eraScale(state.world.era, ctx.balance);
  const flat: number[] = [];
  const rest: number[] = [];
  for (const ch of def.choices) {
    let f = 0;
    let o = 0;
    for (const e of ch.effects) {
      if (e.kind !== 'cash' || e.value >= 0) continue;
      if (e.base === 'flat') f -= e.value * es;
      else o += Math.max(0, -cashBaseAmount(state, e.base, e.value, params, ctx));
    }
    flat.push(f);
    rest.push(o);
  }
  const dearerFrac = ctx.balance.events.flatFloor.dearerFrac;
  let s = sFloor;
  for (let i = 0; i < flat.length; i++) {
    const fi = flat[i] as number;
    if (fi <= 0) continue;
    const ui = fi + (rest[i] as number);
    for (let j = 0; j < flat.length; j++) {
      const fj = flat[j] as number;
      const uj = fj + (rest[j] as number);
      if (j === i || !(ui < uj)) continue;
      const r = Math.max(dearerFrac, ui / uj);
      const a = fi - r * fj;
      if (a > 0) s = Math.min(s, (r * (rest[j] as number) - (rest[i] as number)) / a);
    }
  }
  return Math.max(1, s);
}

/**
 * Amount of a cash base before severity: flat = 1978 $ × eraScale(E) (harmful amounts × eventFlatScale from
 * flatFloor.fromEra); weekly revenue (the subject product's, L5); weeks of eventBurn (D5; a beneficial amount reads at
 * least fundingBurnFloor × eraScale, E14); cash; param; company value (M30 D8). `scope` is the event the amount belongs
 * to (the L4 order cap);
 * without it a harmful flat amount gets the uncapped floor.
 */
export function cashBaseAmount(
  state: GameState,
  base: CashBase,
  value: number,
  params: Readonly<EventParams>,
  ctx: ReadCtx,
  scope: EventDef | null = null,
): number {
  const co = state.company;
  switch (base) {
    case 'flat': {
      // M28 B7: a harmful flat amount has a size floor in late eras, so a $50B/wk company does not pay a seed-round sum.
      const v0 = value * eraScale(state.world.era, ctx.balance);
      if (value >= 0) return v0;
      return v0 * eventFlatScale(state, scope, params, ctx);
    }
    case 'weeklyRevenue':
      return value * eventRevenueBase(state, params);
    case 'weeklyBurn': {
      const b = eventBurn(co);
      // M29 E14: funding sized in weeks of burn is not worth less to a frugal garage than to a minimal team.
      return value * (value > 0 ? Math.max(b, ctx.balance.events.fundingBurnFloor * eraScale(state.world.era, ctx.balance)) : b);
    }
    case 'cash':
      return value * Math.max(0, co.cash);
    case 'param':
      return value * (params.amount ?? 0);
    case 'valuation':
      // M30 D8: an equity-for-cash choice pays a share of the company value (the private mark, or the market cap).
      return value * Math.max(0, state.finance.valuation);
  }
}

const EFFECT_EVENT = new WeakMap<object, ReadonlyMap<EventEffect, EventDef>>();

/** The content event a cash effect object belongs to (chance branches included); null for a copy or a test effect. */
export function eventOfEffect(data: GameData, e: EventEffect): EventDef | null {
  let map = EFFECT_EVENT.get(data.events);
  if (!map) {
    const m = new Map<EventEffect, EventDef>();
    const walk = (list: readonly EventEffect[], def: EventDef): void => {
      for (const x of list) {
        m.set(x, def);
        if (x.kind === 'chance') {
          walk(x.then, def);
          walk(x.else, def);
        }
      }
    };
    for (const def of data.events) for (const ch of def.choices) walk(ch.effects, def);
    EFFECT_EVENT.set(data.events, m);
    map = m;
  }
  return map.get(e) ?? null;
}

/** cashBaseAmount of a cash effect, scoped to `scope` or else to the content event the effect object belongs to. */
export function cashEffectAmount(
  state: GameState,
  e: Extract<EventEffect, { kind: 'cash' }>,
  params: Readonly<EventParams>,
  ctx: ReadCtx,
  scope: EventDef | null = null,
): number {
  return cashBaseAmount(state, e.base, e.value, params, ctx, scope ?? (e.base === 'flat' ? eventOfEffect(ctx.data, e) : null));
}

/** Live products an event `product` effect hits (who: subject / best / all). */
export function eventProductsHit(state: GameState, who: 'subject' | 'best' | 'all', productId: string | null): ProductState[] {
  const best = who === 'best' ? bestLiveProduct(state) : null;
  return state.products.filter((p) => isLiveStage(p.stage) && (who === 'all' || (who === 'best' ? p === best : p.id === productId)));
}

/**
 * M28 B6: a `users` effect on a product that sells units (no user stock) is cash worth `unitUsersWeeks` weeks of that
 * product's gross profit per unit of `usersFrac` (severity on harmful values). User-stock products are unaffected.
 */
export function unitUsersCash(state: GameState, e: Extract<EventEffect, { kind: 'product' }>, params: Readonly<EventParams>, ctx: ReadCtx): number {
  if (e.usersFrac === 0) return 0;
  const f = e.usersFrac < 0 ? e.usersFrac * ctx.diff.eventSeverityMult : e.usersFrac;
  let cash = 0;
  for (const p of eventProductsHit(state, e.who, params.productId)) {
    if (isUserStock(p.businessModel)) continue;
    cash += f * ctx.balance.events.unitUsersWeeks * Math.max(0, p.last.revenue - p.last.cogs);
  }
  return cash;
}

// --- conditions ------------------------------------------------------------------------------------------------

/** Tick the given era started (null if the world has not reached it). */
function eraStartedAt(state: GameState, era: number): number | null {
  for (const h of state.world.eraHistory) if (h.era === era) return h.tick;
  return null;
}

/** Whether `c` holds now (events-eras.md §2 `EventCondition`). */
export function conditionHolds(
  state: GameState,
  c: EventCondition,
  ctx: ReadCtx,
  params: Readonly<EventParams> = NO_PARAMS,
  memo: StatMemo | null = null,
  year: number | null = null,
): boolean {
  switch (c.kind) {
    case 'era':
      return state.world.era >= c.min && state.world.era <= c.max;
    case 'year': {
      const y = year ?? yearOfTick(state.tick, ctx.balance.time.epoch);
      return y >= c.min && y <= c.max;
    }
    case 'stat': {
      const v = statValue(state, c.stat, ctx, params, memo);
      return c.op === '>=' ? v >= c.value : v <= c.value;
    }
    case 'node':
      return (state.research.owned[c.nodeId] !== undefined) === c.owned;
    case 'liveCategory':
      return state.products.some((p) => p.categoryId === c.categoryId && isLiveStage(p.stage));
    case 'macro': {
      const m = state.world.macro;
      if (m.phase !== c.phase || m.episodeId !== c.episodeId) return false;
      return c.startedWithinWeeks === null || state.tick - m.phaseStartTick <= c.startedWithinWeeks;
    }
    case 'eraStarted': {
      const t = eraStartedAt(state, c.era);
      return t !== null && state.tick >= t && state.tick - t <= c.withinWeeks;
    }
    case 'eventFired': {
      const t = state.events.lastFired[c.eventId];
      const fired = t !== undefined && (c.withinWeeks === null || state.tick - t <= c.withinWeeks);
      return fired === c.fired;
    }
    case 'rival':
      return state.rivals.some((r) => r.status === 'active' && (c.archetype === null || r.archetype === c.archetype));
    case 'cashAtLeast':
      return state.company.cash >= cashBaseAmount(state, c.base, c.value, params, ctx);
    case 'any':
      return c.of.some((x) => conditionHolds(state, x, ctx, params, memo, year));
  }
}

// --- subjects --------------------------------------------------------------------------------------------------

function bestBy<T>(items: readonly T[], score: (x: T) => number): T | null {
  let best: T | null = null;
  let bestScore = -Infinity;
  for (const x of items) {
    const v = score(x);
    if (v > bestScore) {
      best = x;
      bestScore = v;
    }
  }
  return best;
}

function liveProducts(state: GameState, data: GameData, filter: EventDef['subject']['product']): ProductState[] {
  const cats = contentIndex(data).categories;
  const out: ProductState[] = [];
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    if (filter === 'service' || filter === 'hardware') {
      if (cats.get(p.categoryId)?.kind !== filter) continue;
    } else if (filter === 'hostedOnRival' && !isHostedOnRival(state, p)) continue;
    out.push(p);
  }
  return out;
}


function employeePool(state: GameState, kind: NonNullable<EventDef['subject']['employee']>): Employee[] {
  return state.company.staff.filter((e) => !e.isFounder && (kind !== 'bestResearcher' || e.role === 'researcher'));
}

function activeRivals(state: GameState): RivalState[] {
  return state.rivals.filter((r) => r.status === 'active');
}

/** Whether every declared subject of `def` can be bound now (no rng drawn). */
export function subjectsBindable(state: GameState, def: EventDef, data: GameData): boolean {
  const sub = def.subject;
  if (sub.employee !== null && employeePool(state, sub.employee).length === 0) return false;
  if (sub.product !== null && liveProducts(state, data, sub.product).length === 0) return false;
  if (sub.rival === 'host') return sub.product === 'hostedOnRival';
  if (sub.rival !== null && activeRivals(state).length === 0) return false;
  return true;
}

/** Binds `def`'s subjects (rng only for 'random' subjects). Call after `subjectsBindable`. */
export function bindSubjects(state: GameState, def: EventDef, ctx: TickContext): EventParams {
  const sub = def.subject;
  let employeeId: string | null = null;
  if (sub.employee !== null) {
    const pool = employeePool(state, sub.employee);
    const e = sub.employee === 'random' ? ctx.rng.pick(pool) : bestBy(pool, (x) => x.skill);
    employeeId = e?.id ?? null;
  }
  let product: ProductState | null = null;
  if (sub.product !== null) {
    const pool = liveProducts(state, ctx.data, sub.product);
    product = sub.product === 'newest' ? bestBy(pool, (p) => p.launchedTick ?? p.createdTick) : bestBy(pool, productRevenue);
  }
  let rivalId: string | null = null;
  if (sub.rival === 'host') {
    rivalId = product?.platformId ? ownerOfLive(state, product.platformId) : null;
  } else if (sub.rival !== null) {
    const pool = activeRivals(state);
    const r = sub.rival === 'random' ? ctx.rng.pick(pool) : bestBy(pool, (x) => x.valuation);
    rivalId = r?.id ?? null;
  }
  return { rivalId, employeeId, productId: product?.id ?? null, amount: null };
}

/** False once a bound rival is inactive, a bound employee left or a bound product is no longer live. */
export function subjectsAlive(state: GameState, params: Readonly<EventParams>): boolean {
  if (params.rivalId !== null && !state.rivals.some((r) => r.id === params.rivalId && r.status === 'active')) return false;
  if (params.employeeId !== null && !state.company.staff.some((e) => e.id === params.employeeId)) return false;
  if (params.productId !== null && !state.products.some((p) => p.id === params.productId && isLiveStage(p.stage))) return false;
  return true;
}

// --- text ------------------------------------------------------------------------------------------------------

/** Fills {rival} {employee} {product} {amount} ("{amount}%" renders a signed percentage, "{amount} weeks" a week count, else money). */
export function renderEventText(text: string, state: GameState, params: Readonly<EventParams>): string {
  if (!text.includes('{')) return text;
  const rival = params.rivalId === null ? null : state.rivals.find((r) => r.id === params.rivalId);
  const employee = params.employeeId === null ? null : state.company.staff.find((e) => e.id === params.employeeId);
  const product = params.productId === null ? null : state.products.find((p) => p.id === params.productId);
  const amount = params.amount ?? 0;
  const pct = `${amount > 0 ? '+' : ''}${Math.round(amount)}%`;
  return text
    .replaceAll('{rival}', rival?.name ?? 'A rival')
    .replaceAll('{employee}', employee?.name ?? 'your employee')
    .replaceAll('{product}', product?.name ?? 'your product')
    .replaceAll('{amount}%', pct)
    // M39 D2: "{amount} weeks" is a count of weeks (rival_follow_announce), not money.
    .replaceAll('{amount} weeks', `${String(Math.round(amount))} weeks`)
    .replaceAll('{amount}', formatMoney(amount));
}

// --- choice availability ---------------------------------------------------------------------------------------

export interface ChoiceStatus {
  available: boolean;
  /** Why not (null when available). */
  reason: string | null;
}

/** Player-owned, non-starting tech nodes the rival lacks and isn't locked out of, newest first. */
export function transferableTech(state: GameState, rivalId: string, data: GameData): TechNode[] {
  const r = state.rivals.find((x) => x.id === rivalId);
  if (!r) return [];
  const tech = techIndex(data);
  const out: { n: TechNode; t: number }[] = [];
  for (const id in state.research.owned) {
    const n = tech.byId.get(id);
    if (!n || n.starting || n.type !== 'tech' || r.owned[id] !== undefined || r.locked[id] !== undefined) continue;
    out.push({ n, t: state.research.owned[id] ?? 0 });
  }
  out.sort((a, b) => b.t - a.t || (a.n.id < b.n.id ? -1 : 1));
  return out.map((x) => x.n);
}

/** Rival ids a `rival` effect targets now. */
export function rivalTargets(state: GameState, who: 'subject' | 'strongest' | 'all', params: Readonly<EventParams>): string[] {
  const active = activeRivals(state);
  if (who === 'all') return active.map((r) => r.id);
  if (who === 'strongest') {
    const s = bestBy(active, (r) => r.valuation);
    return s ? [s.id] : [];
  }
  return params.rivalId !== null && active.some((r) => r.id === params.rivalId) ? [params.rivalId] : [];
}

/**
 * Whether `choice` can be taken now: every `requires` condition holds, every effect is supported on this
 * build, and a choice that hands a technology over has one to give.
 */
export function choiceStatus(state: GameState, choice: EventChoice, params: Readonly<EventParams>, ctx: ReadCtx): ChoiceStatus {
  if (!choice.requires.every((c) => conditionHolds(state, c, ctx, params))) {
    const banned = choice.requires.some((c) => c.kind === 'stat' && c.stat === 'roundsBanned') && state.meta.weekly?.bans.rounds === true;
    return { available: false, reason: banned ? 'Weekly twist: no venture rounds.' : 'Requirements not met.' };
  }
  for (const e of choice.effects) {
    if (e.kind !== 'rival' || e.giveTech <= 0) continue;
    if (!rivalTargets(state, e.who, params).some((id) => transferableTech(state, id, ctx.data).length > 0)) {
      return { available: false, reason: 'You have no technology they lack.' };
    }
  }
  for (const e of choice.effects) {
    if (e.kind !== 'rivalFollow' || e.mode === 'allow') continue;
    const blocked = followAnswerBlocked(state, e.mode, params, ctx);
    if (blocked !== null) return { available: false, reason: blocked };
  }
  // Deals are re-checked by finance: a buyer must still afford the price, an acquisition must still be legal.
  for (const e of choice.effects) {
    if (!isFinanceEffect(e)) continue;
    const blocked = financeEffectBlocked(state, e, params, ctx);
    if (blocked !== null) return { available: false, reason: blocked };
  }
  return { available: true, reason: null };
}

/** Severity-scaled $ effect of a choice's direct cash effects (UI hint; chance branches excluded). */
export function choiceCashHint(state: GameState, choice: EventChoice, params: Readonly<EventParams>, ctx: ReadCtx): number {
  let total = 0;
  for (const e of choice.effects) {
    if (e.kind === 'product') {
      total += unitUsersCash(state, e, params, ctx);
      continue;
    }
    if (e.kind === 'rivalFollow') {
      if (e.mode !== 'allow') total -= followAnswerCost(state, e.mode, params, ctx);
      continue;
    }
    if (e.kind !== 'cash') continue;
    const v = cashEffectAmount(state, e, params, ctx);
    total += v < 0 ? v * ctx.diff.eventSeverityMult : v;
  }
  return total;
}

// --- timed modifiers -------------------------------------------------------------------------------------------

/** The odds of one `chance` effect (playtest M38 #4): the content's base, the stat bonus and the clamped chance rolled. */
export interface RollOdds {
  /** The content's p. */
  base: number;
  /** bonus.per × the stat now (0 without a bonus). */
  bonus: number;
  /** clamp(base + bonus, 0, 1): the chance the roll uses. */
  p: number;
  /** The stat the bonus reads (null without one). */
  stat: StatKey | null;
}

/** The chance a roll uses right now: its base p plus the stat bonus, clamped to [0, 1]. The effect rolls with this. */
export function rollOdds(state: GameState, e: Extract<EventEffect, { kind: 'chance' }>, ctx: ReadCtx, params: Readonly<EventParams> = NO_PARAMS): RollOdds {
  const bonus = e.bonus ? e.bonus.per * statValue(state, e.bonus.stat, ctx, params) : 0;
  return { base: e.p, bonus, p: clamp(e.p + bonus, 0, 1), stat: e.bonus ? e.bonus.stat : null };
}

/** Replaces the active timed modifiers, refolds `events.tempMods` and recombines `research.modifiers`. */
export function withActiveMods(state: GameState, activeMods: ActiveModifier[], data: GameData): GameState {
  const tempMods = foldActiveMods(activeMods);
  const { modifiers } = playerCacheOf(state, data, state.research.owned, tempMods);
  return { ...state, events: { ...state.events, activeMods, tempMods }, research: { ...state.research, modifiers } };
}

/** Harmful per the key's good direction (events-eras.md §10 rule 3). */
export function modifierHarmful(key: ModifierKey, op: 'add' | 'mul', value: number): boolean {
  const delta = op === 'mul' ? value - 1 : value;
  return delta !== 0 && delta > 0 !== MODIFIER_GOOD_DIRECTION[key] > 0;
}

// --- effects ---------------------------------------------------------------------------------------------------

/** Where an effect is applied from: an action (before this tick's systems) or the events step (after them). */
export type ResolvePhase = 'action' | 'system';

interface EffectEnv {
  eventId: string;
  params: Readonly<EventParams>;
  ctx: TickContext;
  /** First tick whose systems see a new timed modifier. */
  modTick: number;
}

function mapStaff(state: GameState, who: 'subject' | 'all', employeeId: string | null, f: (e: Employee) => Employee): GameState {
  const staff = state.company.staff.map((e) => (!e.isFounder && (who === 'all' || e.id === employeeId) ? f(e) : e));
  return { ...state, company: { ...state.company, staff } };
}

function mapRival(state: GameState, id: string, f: (r: RivalState) => RivalState): GameState {
  return { ...state, rivals: state.rivals.map((r) => (r.id === id ? f(r) : r)) };
}

export function bestLiveProduct(state: GameState): ProductState | null {
  return bestBy(
    state.products.filter((p) => isLiveStage(p.stage)),
    productRevenue,
  );
}

/** Applies one effect (events-eras.md §3). Harmful magnitudes × ctx.diff.eventSeverityMult; beneficial ones unscaled. */
/** Starts the log line that reports an event roll's outcome (the UI turns it into a toast). */
export const ROLL_LOG_PREFIX = 'Chance: ';

export function applyEventEffect(state: GameState, e: EventEffect, env: EffectEnv): GameState {
  if (state.status !== 'running') return state;
  const { ctx, params } = env;
  const sev = ctx.diff.eventSeverityMult;
  const harm = (v: number, harmful: boolean): number => (harmful ? v * sev : v);
  const co = state.company;
  const E = ctx.balance.economy;
  switch (e.kind) {
    case 'cash': {
      const v = cashEffectAmount(state, e, params, ctx, eventById(ctx.data, env.eventId));
      return { ...state, company: { ...co, cash: co.cash + harm(v, v < 0) } };
    }
    case 'reputation': {
      const v = co.reputation[e.track] + harm(e.delta, e.delta < 0);
      return { ...state, company: { ...co, reputation: { ...co.reputation, [e.track]: clamp(v, 0, E.scaleMax) } } };
    }
    case 'morale':
      return { ...state, company: { ...co, winsLosses: clamp(co.winsLosses + harm(e.delta, e.delta < 0), -E.winsLossesMax, E.winsLossesMax) } };
    case 'staff': {
      const d = harm(e.delta, e.field === 'burnout' ? e.delta > 0 : e.delta < 0);
      return mapStaff(state, e.who, params.employeeId, (x) => ({ ...x, [e.field]: clamp(x[e.field] + d, 0, E.scaleMax) }));
    }
    case 'salary': {
      // A match (base 'param') pays the offer as is; a raise of current pay (mult > 1) scales its excess.
      const mult = e.base === 'current' && e.mult > 1 ? 1 + (e.mult - 1) * sev : e.mult;
      return mapStaff(state, e.who, params.employeeId, (x) => ({
        ...x,
        salary: Math.max(0, (e.base === 'param' ? (params.amount ?? x.salary) : x.salary) * mult),
      }));
    }
    case 'loseStaff':
      return loseStaff(state, e, env);
    case 'layoff':
      return layoff(state, clamp(e.frac * sev, 0, 1), ctx);
    case 'techDebt': {
      const d = harm(e.capacityFrac, e.capacityFrac > 0) * co.debtCapacity;
      return { ...state, company: { ...co, techDebt: Math.max(0, co.techDebt + d) } };
    }
    case 'rp': {
      const weeks = harm(e.weeks, e.weeks < 0);
      const banks = { ...state.research.banks };
      for (const d of typesModule.DISCIPLINES) {
        if (e.discipline !== 'all' && e.discipline !== d) continue;
        banks[d] = Math.max(0, banks[d] + weeks * co.rpRate[d]);
      }
      return { ...state, research: { ...state.research, banks } };
    }
    case 'researchProgress': {
      const id = state.research.active[0];
      const node = id === undefined ? undefined : techIndex(ctx.data).byId.get(id);
      if (!node) return state;
      const cost = nodeCost(node, state.research, state.world.era, ctx.balance.research, ctx.diff, victoryMoonshotKnobs(state, ctx.balance));
      const done = state.research.progress[node.id] ?? 0;
      const next = clamp(done + harm(e.frac, e.frac < 0) * cost, 0, cost);
      return { ...state, research: { ...state.research, progress: { ...state.research.progress, [node.id]: next } } };
    }
    case 'product': {
      const K = ctx.balance.market;
      const P = ctx.balance.products;
      const hitSet = new Set(eventProductsHit(state, e.who, params.productId));
      const hit = (p: ProductState): boolean => hitSet.has(p);
      const unitCash = unitUsersCash(state, e, params, ctx);
      const products = state.products.map((p) =>
        hit(p)
          ? {
              ...p,
              quality: clamp(p.quality + harm(e.quality, e.quality < 0), P.qualityMin, P.qualityMax),
              users: isUserStock(p.businessModel) ? Math.max(0, p.users * (1 + Math.max(-1, harm(e.usersFrac, e.usersFrac < 0)))) : p.users,
              awareness: clamp(p.awareness * (1 + harm(e.awarenessFrac, e.awarenessFrac < 0)), K.awarenessMin, 1),
              freshness: clamp(p.freshness + harm(e.freshness, e.freshness < 0), 0, 1),
            }
          : p,
      );
      return { ...state, products, company: unitCash === 0 ? co : { ...co, cash: co.cash + unitCash } };
    }
    case 'data': {
      const amount = Math.max(0, co.data.amount * (1 + Math.max(-1, harm(e.amountFrac, e.amountFrac < 0))));
      const liability = clamp(co.data.liability + harm(e.liability, e.liability > 0), 0, E.scaleMax);
      return { ...state, company: { ...co, data: { amount, liability } } };
    }
    // Finance effects go through finance's applyFinanceEffect (severity on harmful magnitudes applied in financeLink).
    case 'boardPressure':
    case 'equity':
    case 'sentiment':
    case 'guidance':
    case 'investorTarget':
    case 'acquireRival':
    case 'sellCompany':
      return applyFinanceEventEffect(state, e, params, ctx, env.eventId);
    case 'modifier':
      return addModifier(state, e, env);
    case 'rival':
      return rivalEffect(state, e, env);
    case 'rivalAbsorbed':
      return params.rivalId === null ? state : absorbByStrongest(state, params.rivalId, ctx);
    case 'rivalFollow':
      return e.mode === 'allow' ? state : rivalFollowEffect(state, e.mode, env);
    case 'schedule': {
      const ev = state.events;
      return {
        ...state,
        events: { ...ev, scheduled: [...ev.scheduled, { eventId: e.eventId, tick: state.tick + Math.max(0, e.delayWeeks), params: { ...params } }] },
      };
    }
    case 'chance': {
      const p = rollOdds(state, e, ctx, params).p;
      const won = ctx.rng.chance(p);
      const branch = won ? e.then : e.else;
      let s = state;
      // M29 E10: the roll's outcome is reported (the log, and a toast from the UI) so a failed retention offer is not silent.
      if (e.then.length + e.else.length > 0) {
        const title = eventById(ctx.data, env.eventId)?.title ?? 'Event';
        s = appendLog(s, won ? 'good' : 'bad', `${ROLL_LOG_PREFIX}${title}: the ${String(Math.round(p * 100))}% roll ${won ? 'went your way' : 'went against you'}.`);
      }
      for (const x of branch) s = applyEventEffect(s, x, env);
      return s;
    }
  }
}

function addModifier(state: GameState, e: Extract<EventEffect, { kind: 'modifier' }>, env: EffectEnv): GameState {
  if (MODIFIER_KINDS[e.key] === undefined) return state;
  const sev = env.ctx.diff.eventSeverityMult;
  let value = e.value;
  if (modifierHarmful(e.key, e.op, e.value)) value = e.op === 'mul' ? 1 + (e.value - 1) * sev : e.value * sev;
  const untilTick = env.modTick + Math.max(0, e.weeks);
  const active = state.events.activeMods;
  const i = active.findIndex((m) => m.eventId === env.eventId && m.key === e.key);
  if (i >= 0) {
    // Same (event, key): refresh the duration, never stack.
    const next = active.slice();
    next[i] = { ...(active[i] as ActiveModifier), untilTick };
    return { ...state, events: { ...state.events, activeMods: next } };
  }
  return withActiveMods(state, [...active, { eventId: env.eventId, key: e.key, op: e.op, value, untilTick }], env.ctx.data);
}

function loseStaff(state: GameState, e: Extract<EventEffect, { kind: 'loseStaff' }>, env: EffectEnv): GameState {
  const { ctx, params } = env;
  const R = ctx.balance.rivals;
  const count = e.who === 'subject' ? 1 : Math.max(1, Math.round(e.count * ctx.diff.eventSeverityMult));
  let s = state;
  for (let k = 0; k < count; k++) {
    const pool = s.company.staff.filter((x) => !x.isFounder && (e.role === null || x.role === e.role));
    let target: Employee | null = null;
    if (e.who === 'subject') target = pool.find((x) => x.id === params.employeeId) ?? null;
    else if (e.who === 'best') target = bestBy(pool, (x) => x.skill);
    else if (pool.length > 0) target = ctx.rng.pick(pool);
    if (!target) break;
    const gone = target;
    const co = s.company;
    const vacancies = economyModule.vacanciesAfterQuit(co, gone, s.tick);
    s = { ...s, company: { ...co, staff: co.staff.filter((x) => x.id !== gone.id), recentQuitTicks: [...co.recentQuitTicks, s.tick], vacancies } };
    const rival = e.toRival && params.rivalId !== null ? s.rivals.find((r) => r.id === params.rivalId && r.status === 'active') : undefined;
    if (rival) {
      s = mapRival(s, rival.id, (r) => ({ ...r, rpBoost: r.rpBoost + R.poachRpGain * gone.skill, stats: { ...r.stats, poaches: r.stats.poaches + 1 } }));
      s = appendLog(s, 'bad', `${gone.name} left for ${rival.name}.`);
    } else {
      s = appendLog(s, 'bad', `${gone.name} left the company.`);
    }
  }
  return s;
}

/**
 * Lays off the lowest-skill `frac` of non-founder staff (at least one when frac > 0) under the economy's
 * `fire` rules: severance per person; the remaining staff take the fire morale/loyalty hit once (one announcement).
 */
function layoff(state: GameState, frac: number, ctx: TickContext): GameState {
  const B = ctx.balance.economy;
  const co = state.company;
  const pool = co.staff.filter((e) => !e.isFounder);
  const n = frac > 0 ? Math.min(pool.length, Math.ceil(frac * pool.length)) : 0;
  if (n === 0) return state;
  const sorted = pool.slice().sort((a, b) => a.skill - b.skill || (a.id < b.id ? -1 : 1));
  const gone = new Set(sorted.slice(0, n).map((e) => e.id));
  let severance = 0;
  const staff: Employee[] = [];
  for (const e of co.staff) {
    if (gone.has(e.id)) {
      severance += B.severanceWeeks * e.salary;
      continue;
    }
    staff.push(e.isFounder ? e : { ...e, morale: Math.max(0, e.morale - B.fireMoraleHit), loyalty: Math.max(0, e.loyalty - B.fireLoyaltyHit) });
  }
  const s: GameState = { ...state, company: { ...co, cash: co.cash - severance, staff } };
  return appendLog(s, 'bad', `Laid off ${n} staff (${formatMoney(severance)} severance).`);
}

function rivalEffect(state: GameState, e: Extract<EventEffect, { kind: 'rival' }>, env: EffectEnv): GameState {
  const { ctx, params } = env;
  const B = ctx.balance.rivals;
  const sev = ctx.diff.eventSeverityMult;
  const targets = rivalTargets(state, e.who, params);
  if (targets.length === 0) return state;
  const set = new Set(targets);
  const grudge = e.grudge > 0 ? e.grudge * sev : e.grudge;
  const cashFrac = e.cashFrac > 0 ? e.cashFrac * sev : e.cashFrac;
  let s: GameState = {
    ...state,
    rivals: state.rivals.map((r) =>
      set.has(r.id) ? { ...r, grudge: clampGrudge(r.grudge + grudge, B), cash: r.cash + cashFrac * Math.max(0, r.cash) } : r,
    ),
  };
  if (e.giveTech > 0) {
    for (const id of targets) {
      const nodes = transferableTech(s, id, ctx.data).slice(0, e.giveTech);
      if (nodes.length === 0) continue;
      s = mapRival(s, id, (r) => withNodes(r, nodes, s.tick, ctx.data));
      const r = s.rivals.find((x) => x.id === id);
      s = appendLog(s, 'warning', `${r?.name ?? 'A rival'} licenses ${nodes.map((n) => n.name).join(', ')} from you.`);
    }
  }
  return s;
}

// --- fast-follow answers (M39 D2) -------------------------------------------------------------------------------

/** The announced fast follow an event is about: the rival, the player product and the rival's entry (or null). */
export function followSubjects(
  state: GameState,
  params: Readonly<EventParams>,
): { rival: RivalState; product: ProductState; entry: RivalProduct | null } | null {
  const rival = params.rivalId === null ? undefined : state.rivals.find((r) => r.id === params.rivalId && r.status === 'active');
  const product = subjectProduct(state, params);
  if (!rival || !product) return null;
  return { rival, product, entry: rival.products.find((x) => x.followOf === product.id) ?? null };
}

/** Cash a fast-follow answer costs: lockCostWeeks or payoffWeeks × the product's weekly revenue (sales + fees). */
export function followAnswerCost(state: GameState, mode: 'lock' | 'payoff', params: Readonly<EventParams>, ctx: ReadCtx): number {
  const F = ctx.balance.rivals.follow;
  const p = subjectProduct(state, params);
  return p ? (mode === 'lock' ? F.lockCostWeeks : F.payoffWeeks) * Math.max(0, productRevenue(p)) : 0;
}

/** Why a fast-follow answer can't be taken now (null = it can). */
function followAnswerBlocked(state: GameState, mode: 'lock' | 'payoff', params: Readonly<EventParams>, ctx: ReadCtx): string | null {
  const sub = followSubjects(state, params);
  if (!sub || !sub.entry) return 'The entry is no longer coming.';
  if (mode === 'payoff' && ctx.balance.rivals.follow.noPayoff.includes(sub.rival.archetype)) return `${sub.rival.name} will not take money to stay out.`;
  if (state.company.cash < followAnswerCost(state, mode, params, ctx)) return 'Not enough cash.';
  return null;
}

function rivalFollowEffect(state: GameState, mode: 'lock' | 'payoff', env: EffectEnv): GameState {
  const { ctx, params } = env;
  const F = ctx.balance.rivals.follow;
  const sub = followSubjects(state, params);
  if (!sub || !sub.entry) return state;
  const { rival, product, entry } = sub;
  const cost = followAnswerCost(state, mode, params, ctx);
  const co = { ...state.company, cash: state.company.cash - cost };
  if (mode === 'lock') {
    // Before launch the entrant is flagged (the rivals step starts the edge at its launch); after, the edge runs from it.
    const launched = entry.status === 'live' && entry.launchedTick !== null;
    const s: GameState = {
      ...mapRival({ ...state, company: co }, rival.id, (r) => ({
        ...r,
        products: r.products.map((x) => (x.id === entry.id ? { ...x, followLocked: true } : x)),
      })),
      products: launched
        ? state.products.map((p) => (p.id === product.id ? { ...p, lockUntil: Math.max(p.lockUntil, (entry.launchedTick ?? state.tick) + F.lockWeeks) } : p))
        : state.products,
    };
    return appendLog(s, 'info', `You locked in the channel for ${product.name} against ${rival.name} (${formatMoney(cost)}).`);
  }
  const s = mapRival({ ...state, company: co }, rival.id, (r) => ({
    ...r,
    cash: r.cash + cost,
    products: r.products.filter((x) => x.id !== entry.id),
    cooldownUntil: { ...r.cooldownUntil, follow: state.tick + F.payoffCooldown },
  }));
  return appendLog(s, 'info', `You paid ${rival.name} ${formatMoney(cost)} to stay out of ${product.name}'s market.`);
}

// --- queue -----------------------------------------------------------------------------------------------------

/** Every event instance waiting for the player: the pending one first, then the queue. */
export function waitingEvents(events: EventsState): EventInstance[] {
  return events.pending ? [events.pending, ...events.queue] : events.queue;
}

/** Inserts `inst` by priority (desc), FIFO within a priority; drops the tail beyond `maxQueue`. */
function enqueue(queue: readonly EventInstance[], inst: EventInstance, data: GameData, maxQueue: number): EventInstance[] {
  const prio = (x: EventInstance): number => eventById(data, x.eventId)?.priority ?? 0;
  const p = prio(inst);
  const out = queue.slice();
  let i = out.findIndex((x) => prio(x) < p);
  if (i < 0) i = out.length;
  out.splice(i, 0, inst);
  return out.length > maxQueue ? out.slice(0, maxQueue) : out;
}

/**
 * Pushes event `eventId` with `params` onto the queue (any system: rivals, finance; also `schedule`). Unknown
 * events are ignored. The instance id comes from `nextId`; it expires after `queueLifeWeeks`.
 */
export function queueEvent(state: GameState, eventId: string, params: Partial<EventParams>, ctx: ReadCtx): GameState {
  if (!eventById(ctx.data, eventId)) return state;
  const B = ctx.balance.events;
  const inst: EventInstance = {
    id: `ev-${state.nextId}`,
    eventId,
    params: { ...NO_PARAMS, ...params },
    queuedTick: state.tick,
    expiresTick: state.tick + B.queueLifeWeeks,
  };
  const queue = enqueue(state.events.queue, inst, ctx.data, B.maxQueue);
  return { ...state, nextId: state.nextId + 1, events: { ...state.events, queue } };
}

// --- firing & resolving ----------------------------------------------------------------------------------------

function logKindOf(def: EventDef): LogKind {
  return def.tone === 'good' ? 'good' : def.tone === 'bad' ? 'bad' : 'warning';
}

/**
 * Makes `inst` the pending event and books the firing (events-eras.md §3): cooldown, once flag, lastFired,
 * a log line with the title. Random fires also move `lastRandomTick`.
 */
export function firePending(state: GameState, inst: EventInstance, def: EventDef, ctx: ReadCtx, random: boolean): GameState {
  const tick = state.tick;
  const ev = state.events;
  const pending: PendingEvent = { ...inst, firedTick: tick, autoResolveTick: tick + ctx.balance.events.autoResolveWeeks, major: def.major };
  const next: EventsState = {
    ...ev,
    pending,
    cooldowns: def.trigger.cooldownWeeks > 0 ? { ...ev.cooldowns, [def.id]: tick + def.trigger.cooldownWeeks } : ev.cooldowns,
    fired: def.trigger.once && !ev.fired.includes(def.id) ? [...ev.fired, def.id] : ev.fired,
    lastFired: { ...ev.lastFired, [def.id]: tick },
    lastRandomTick: random ? tick : ev.lastRandomTick,
  };
  return appendLog({ ...state, events: next }, logKindOf(def), def.title);
}

export interface ResolveResult {
  state: GameState;
  error: string | null;
}

/**
 * Applies choice `choiceIndex` of the waiting event instance `instanceId` (the pending one or one still in the
 * queue) and removes it. `auto` = ignored until autoResolveTick (choice 0). Errors leave the state unchanged.
 */
export function resolveEventInstance(
  state: GameState,
  instanceId: string,
  choiceIndex: number,
  ctx: TickContext,
  phase: ResolvePhase,
  auto = false,
): ResolveResult {
  if (state.status !== 'running') return { state, error: 'The game is over.' };
  const ev = state.events;
  const isPending = ev.pending !== null && ev.pending.id === instanceId;
  const inst = isPending ? ev.pending : ev.queue.find((x) => x.id === instanceId);
  if (!inst) return { state, error: 'That event is no longer waiting for an answer.' };
  const def = eventById(ctx.data, inst.eventId);
  if (!def) return { state, error: 'Unknown event.' };
  if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= def.choices.length) return { state, error: 'No such choice.' };
  const choice = def.choices[choiceIndex] as EventChoice;
  const status = choiceStatus(state, choice, inst.params, ctx);
  if (!status.available) return { state, error: status.reason };

  const H = ctx.balance.events.historySize;
  const entry: EventHistoryEntry = { tick: state.tick, eventId: def.id, choiceIndex, auto, params: { ...inst.params } };
  const history = ev.history.length >= H ? [...ev.history.slice(ev.history.length - H + 1), entry] : [...ev.history, entry];
  const removed: GameState = {
    ...state,
    events: {
      ...ev,
      pending: isPending ? null : ev.pending,
      queue: isPending ? ev.queue : ev.queue.filter((x) => x.id !== instanceId),
      history,
    },
  };
  let s = appendLog(removed, 'info', `${def.title}: ${auto ? 'no answer given — ' : ''}${renderEventText(choice.label, state, inst.params)}.`);
  const env: EffectEnv = { eventId: def.id, params: inst.params, ctx, modTick: phase === 'action' ? state.tick : state.tick + 1 };
  for (const e of choice.effects) s = applyEventEffect(s, e, env);
  return { state: s, error: null };
}

/** Drops the waiting instance `instanceId` unresolved (its subject vanished), recording it in the history. */
export function dropEventInstance(state: GameState, instanceId: string, ctx: ReadCtx): GameState {
  const ev = state.events;
  const isPending = ev.pending !== null && ev.pending.id === instanceId;
  const inst = isPending ? ev.pending : ev.queue.find((x) => x.id === instanceId);
  if (!inst) return state;
  const H = ctx.balance.events.historySize;
  const entry: EventHistoryEntry = { tick: state.tick, eventId: inst.eventId, choiceIndex: -1, auto: true, params: { ...inst.params } };
  const history = ev.history.length >= H ? [...ev.history.slice(ev.history.length - H + 1), entry] : [...ev.history, entry];
  return {
    ...state,
    events: { ...ev, pending: isPending ? null : ev.pending, queue: isPending ? ev.queue : ev.queue.filter((x) => x.id !== instanceId), history },
  };
}

// --- chance ----------------------------------------------------------------------------------------------------

/**
 * Weekly fire chance p_i (events-eras.md §3): chance × clamp(1 + k × stat, 0, max) × Π mod(chanceMods) ×
 * (bad tone ? ctx.diff.badEventChanceMult : 1).
 */
export function eventChance(state: GameState, def: EventDef, ctx: ReadCtx, memo: StatMemo | null = null): number {
  const t = def.trigger;
  let p = t.chance;
  if (t.scale) p *= clamp(1 + t.scale.k * statValue(state, t.scale.stat, ctx, NO_PARAMS, memo), 0, t.scale.max);
  for (const key of t.chanceMods) p *= modOf(state.research.modifiers, key);
  if (def.tone === 'bad') p *= ctx.diff.badEventChanceMult;
  return p;
}

/** Whether `def` may fire now: conditions hold, not once-fired, off cooldown, subjects bindable. */
export function eventEligible(state: GameState, def: EventDef, ctx: ReadCtx, memo: StatMemo | null, year: number): boolean {
  const t = def.trigger;
  if (t.once && state.events.fired.includes(def.id)) return false;
  const cd = state.events.cooldowns[def.id];
  if (cd !== undefined && state.tick < cd) return false;
  const conds = eventIndex(ctx.data).conditions.get(def.id) ?? t.conditions;
  for (const c of conds) if (!conditionHolds(state, c, ctx, NO_PARAMS, memo, year)) return false;
  return subjectsBindable(state, def, ctx.data);
}
