// Rival offers: decisions rivals force on the player (rivals.md §3.7–3.8) — a star poached, a patent suit,
// an offer to buy the company. Until the M5 events system owns `events.queue`, they wait in
// `rivalActivity.pendingOffers` and are resolved with `respondToOffer` (or choice 0 when ignored for
// BALANCE.events.autoResolveWeeks). Text and choices come from the content events of the same id; their
// effects run through a small interpreter for the effect kinds these events use (events-eras.md §2/§3).
// A choice with an effect kind not supported here is unavailable (and never auto-applied).
import * as financeModule from './finance';
import * as financeEffectsModule from './financeEffects';
import type { FinanceEventParams } from './finance';
import type { FinanceEffect } from './financeEffects';
import * as formatModule from './format';
import * as logModule from './log';
import * as mathModule from './math';
import * as productsModule from './products';
import * as researchModule from './research';
import * as rivalCoreModule from './rivalCore';
import * as mnaModule from './mna';
import * as scaleModule from './scale';
import type {
  CashBase,
  Employee,
  EventChoice,
  EventCondition,
  EventDef,
  EventEffect,
  GameData,
  GameState,
  ProductState,
  RivalOffer,
  RivalState,
  StatKey,
  TechNode,
  TickContext,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { isPublic } = financeModule;
const { applyFinanceEffect, financeEffectBlocked, isFinanceEffect } = financeEffectsModule;
const { absorbRivalByStrongest } = mnaModule;
const { formatMoney } = formatModule;
const { appendLog } = logModule;
const { clamp } = mathModule;
const { isLiveStage } = productsModule;
const { techIndex } = researchModule;
const { clampGrudge, withNodes } = rivalCoreModule;
const { eraScale } = scaleModule;

// --- content lookup -----------------------------------------------------------------------------------------

const EVENT_INDEX = new WeakMap<object, ReadonlyMap<string, EventDef>>();

/** What the read-only helpers need (selectors pass no rng). */
export type ReadCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

/** Content event by id (index built once per GameData). */
export function eventById(data: GameData, id: string): EventDef | null {
  let index = EVENT_INDEX.get(data);
  if (!index) {
    index = new Map(data.events.map((e) => [e.id, e]));
    EVENT_INDEX.set(data, index);
  }
  return index.get(id) ?? null;
}

// --- subjects ------------------------------------------------------------------------------------------------

interface Subject {
  rival: RivalState | null;
  employee: Employee | null;
  product: ProductState | null;
}

function subjectOf(state: GameState, offer: RivalOffer): Subject {
  return {
    rival: state.rivals.find((r) => r.id === offer.rivalId) ?? null,
    employee: offer.employeeId === null ? null : (state.company.staff.find((e) => e.id === offer.employeeId) ?? null),
    product: offer.productId === null ? null : (state.products.find((p) => p.id === offer.productId) ?? null),
  };
}

/** False once the rival is gone, the employee left or the product was retired (the offer is dropped). */
export function offerSubjectAlive(state: GameState, offer: RivalOffer): boolean {
  const s = subjectOf(state, offer);
  if (!s.rival || s.rival.status !== 'active') return false;
  if (offer.employeeId !== null && !s.employee) return false;
  if (offer.productId !== null && (!s.product || !isLiveStage(s.product.stage))) return false;
  return true;
}

/** The offer as events-eras.md `EventParams` (finance effect helpers take these). */
function offerParams(offer: RivalOffer): FinanceEventParams {
  return { rivalId: offer.rivalId, employeeId: offer.employeeId, productId: offer.productId, amount: offer.amount };
}

// --- availability ----------------------------------------------------------------------------------------------

const SUPPORTED_EFFECTS: ReadonlySet<EventEffect['kind']> = new Set([
  'cash',
  'reputation',
  'morale',
  'staff',
  'salary',
  'loseStaff',
  'product',
  'boardPressure',
  'equity',
  'sentiment',
  'guidance',
  'investorTarget',
  'rival',
  'rivalAbsorbed',
  'acquireRival',
  'sellCompany',
  'chance',
]);

function effectSupported(e: EventEffect): boolean {
  if (!SUPPORTED_EFFECTS.has(e.kind)) return false;
  if (e.kind === 'chance') return e.then.every(effectSupported) && e.else.every(effectSupported);
  return true;
}

/** Cash amount of a cash base (before severity scaling). */
function cashBase(state: GameState, base: CashBase, value: number, amount: number, ctx: ReadCtx): number {
  const co = state.company;
  switch (base) {
    case 'flat':
      return value * eraScale(state.world.era, ctx.balance);
    case 'weeklyRevenue':
      return value * co.revenueLastWeek;
    case 'weeklyBurn':
      return value * co.burn.total;
    case 'cash':
      return value * Math.max(0, co.cash);
    case 'param':
      return value * amount;
  }
}

function conditionHolds(state: GameState, c: EventCondition, offer: RivalOffer, ctx: ReadCtx): boolean {
  switch (c.kind) {
    case 'era':
      return state.world.era >= c.min && state.world.era <= c.max;
    case 'cashAtLeast':
      return state.company.cash >= cashBase(state, c.base, c.value, offer.amount, ctx);
    case 'rival':
      return state.rivals.some((r) => r.status === 'active' && (c.archetype === null || r.archetype === c.archetype));
    case 'any':
      return c.of.some((x) => conditionHolds(state, x, offer, ctx));
    default:
      return false; // not evaluable before the M5 events system: treat as unmet
  }
}

export interface OfferChoiceStatus {
  available: boolean;
  /** Why not (null when available). */
  reason: string | null;
}

/** Whether `choice` can be taken now: every effect supported and every `requires` condition met. */
export function offerChoiceStatus(state: GameState, offer: RivalOffer, choice: EventChoice, ctx: ReadCtx): OfferChoiceStatus {
  if (!choice.effects.every(effectSupported)) return { available: false, reason: 'Not available yet.' };
  if (!choice.requires.every((c) => conditionHolds(state, c, offer, ctx))) return { available: false, reason: 'Requirements not met.' };
  if (choice.effects.some((e) => e.kind === 'rival' && e.giveTech > 0) && transferableTech(state, offer.rivalId, ctx.data).length === 0) {
    return { available: false, reason: 'You have no technology they lack.' };
  }
  // Deals are re-checked at resolution: a buyer must still afford the price, an acquisition must still be legal.
  for (const e of choice.effects) {
    if (!isFinanceEffect(e)) continue;
    const blocked = financeEffectBlocked(state, e, ctx, offerParams(offer));
    if (blocked) return { available: false, reason: blocked };
  }
  return { available: true, reason: null };
}

/** Player-owned, non-starting tech/doctrine-free nodes the rival lacks and isn't locked out of, newest first. */
function transferableTech(state: GameState, rivalId: string, data: GameData): TechNode[] {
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

// --- queueing --------------------------------------------------------------------------------------------------

export interface OfferInput {
  kind: RivalOffer['kind'];
  eventId: string;
  rivalId: string;
  employeeId: string | null;
  productId: string | null;
  amount: number;
}

/**
 * Queues an offer if its content event exists and its default choice can be applied; at most
 * BALANCE.rivals.maxPendingOffers wait at once (extra ones are dropped). Allocates the id from nextId.
 */
export function queueOffer(state: GameState, input: OfferInput, ctx: TickContext): GameState {
  const def = eventById(ctx.data, input.eventId);
  const first = def?.choices[0];
  if (!def || !first || !first.effects.every(effectSupported)) return state;
  const act = state.rivalActivity;
  if (act.pendingOffers.length >= ctx.balance.rivals.maxPendingOffers) return state;
  const offer: RivalOffer = {
    id: `offer-${state.nextId}`,
    ...input,
    tick: state.tick,
    autoResolveTick: state.tick + ctx.balance.events.autoResolveWeeks,
  };
  const s: GameState = { ...state, nextId: state.nextId + 1, rivalActivity: { ...act, pendingOffers: [...act.pendingOffers, offer] } };
  return appendLog(s, 'warning', `${def.title}: ${fillText(def.text, state, offer)}`);
}

/** Fills {rival} {employee} {product} {amount} placeholders. */
export function fillText(text: string, state: GameState, offer: RivalOffer): string {
  const s = subjectOf(state, offer);
  const amount = formatMoney(offer.amount);
  return text
    .replaceAll('{rival}', s.rival?.name ?? 'A rival')
    .replaceAll('{employee}', s.employee?.name ?? 'your employee')
    .replaceAll('{product}', s.product?.name ?? 'your product')
    .replaceAll('{amount}', amount);
}

// --- resolving -------------------------------------------------------------------------------------------------

/** Current value of a stat used by a `chance` bonus (the subset meaningful before M5; others read 0). */
function statValue(state: GameState, key: StatKey, offer: RivalOffer, ctx: ReadCtx): number {
  const co = state.company;
  const scale = eraScale(state.world.era, ctx.balance);
  switch (key) {
    case 'subjectLoyalty':
      return co.staff.find((e) => e.id === offer.employeeId)?.loyalty ?? 0;
    case 'subjectSkill':
      return co.staff.find((e) => e.id === offer.employeeId)?.skill ?? 0;
    case 'repConsumer':
      return co.reputation.consumer;
    case 'repEnterprise':
      return co.reputation.enterprise;
    case 'repInvestor':
      return co.reputation.investor;
    case 'staff':
      return co.staff.length;
    case 'cashScaled':
      return co.cash / scale;
    case 'revenueScaled':
      return co.revenueLastWeek / scale;
    case 'liveProducts':
      return state.products.filter((p) => isLiveStage(p.stage)).length;
    case 'activeRivals':
      return state.rivals.filter((r) => r.status === 'active').length;
    case 'boardPressure':
      return state.finance.boardPressure;
    case 'founderEquity':
      return state.finance.founderEquity;
    case 'isPublic':
      return isPublic(state) ? 1 : 0;
    case 'sentiment':
      return state.finance.public?.sentiment ?? 1;
    case 'rounds':
      return state.finance.rounds.length;
    case 'valuationScaled':
      return state.finance.valuation / scale;
    default:
      return 0;
  }
}

function mapRival(state: GameState, id: string, f: (r: RivalState) => RivalState): GameState {
  return { ...state, rivals: state.rivals.map((r) => (r.id === id ? f(r) : r)) };
}

function mapStaff(state: GameState, who: 'subject' | 'all', employeeId: string | null, f: (e: Employee) => Employee): GameState {
  const staff = state.company.staff.map((e) => ((who === 'all' ? !e.isFounder : e.id === employeeId) ? f(e) : e));
  return { ...state, company: { ...state.company, staff } };
}

/** A finance effect with its harmful magnitude × severity (pressure up, equity down, sentiment down). */
function severityScaled(e: FinanceEffect, sev: number): FinanceEffect {
  switch (e.kind) {
    case 'boardPressure':
      return e.delta > 0 ? { ...e, delta: e.delta * sev } : e;
    case 'equity':
      return e.delta < 0 ? { ...e, delta: e.delta * sev } : e;
    case 'sentiment':
      return e.mult < 1 ? { ...e, mult: 1 - (1 - e.mult) * sev } : e;
    default:
      return e;
  }
}

/** Applies one effect. Harmful magnitudes × ctx.diff.eventSeverityMult (events-eras.md §3). */
function applyEffect(state: GameState, e: EventEffect, offer: RivalOffer, ctx: TickContext): GameState {
  if (state.status !== 'running') return state;
  const sev = ctx.diff.eventSeverityMult;
  const harm = (v: number, harmful: boolean): number => (harmful ? v * sev : v);
  const co = state.company;
  const E = ctx.balance.economy;
  switch (e.kind) {
    case 'cash': {
      const v = cashBase(state, e.base, e.value, offer.amount, ctx);
      return { ...state, company: { ...co, cash: co.cash + harm(v, v < 0) } };
    }
    case 'reputation': {
      const v = co.reputation[e.track] + harm(e.delta, e.delta < 0);
      return { ...state, company: { ...co, reputation: { ...co.reputation, [e.track]: clamp(v, 0, E.scaleMax) } } };
    }
    case 'morale':
      return { ...state, company: { ...co, winsLosses: clamp(co.winsLosses + harm(e.delta, e.delta < 0), -E.winsLossesMax, E.winsLossesMax) } };
    case 'staff': {
      const harmful = e.field === 'burnout' ? e.delta > 0 : e.delta < 0;
      const d = harm(e.delta, harmful);
      return mapStaff(state, e.who, offer.employeeId, (x) => (x.isFounder ? x : { ...x, [e.field]: clamp(x[e.field] + d, 0, E.scaleMax) }));
    }
    case 'salary':
      return mapStaff(state, e.who, offer.employeeId, (x) =>
        x.isFounder ? x : { ...x, salary: Math.max(0, (e.base === 'param' ? offer.amount : x.salary) * e.mult) },
      );
    case 'loseStaff':
      return loseStaff(state, e, offer, ctx);
    case 'product': {
      const K = ctx.balance.market;
      const P = ctx.balance.products;
      const live = state.products.filter((p) => isLiveStage(p.stage));
      const best = live.reduce<ProductState | null>((b, p) => (!b || p.last.revenue > b.last.revenue ? p : b), null);
      const hit = (p: ProductState): boolean => (e.who === 'all' ? isLiveStage(p.stage) : e.who === 'best' ? p === best : p.id === offer.productId);
      const products = state.products.map((p) =>
        hit(p)
          ? {
              ...p,
              quality: clamp(p.quality + harm(e.quality, e.quality < 0), 1, P.qualityMax),
              users: Math.max(0, p.users * (1 + harm(e.usersFrac, e.usersFrac < 0))),
              awareness: clamp(p.awareness * (1 + harm(e.awarenessFrac, e.awarenessFrac < 0)), K.awarenessMin, 1),
              freshness: clamp(p.freshness + harm(e.freshness, e.freshness < 0), 0, 1),
            }
          : p,
      );
      return { ...state, products };
    }
    case 'boardPressure':
    case 'equity':
    case 'sentiment':
    case 'guidance':
    case 'investorTarget':
    case 'acquireRival':
    case 'sellCompany':
      return applyFinanceEffect(state, severityScaled(e, sev), ctx, offerParams(offer));
    case 'rival':
      return rivalEffect(state, e, offer, ctx);
    case 'rivalAbsorbed':
      return absorbRivalByStrongest(state, offer.rivalId, ctx);
    case 'chance': {
      const p = clamp(e.p + (e.bonus ? e.bonus.per * statValue(state, e.bonus.stat, offer, ctx) : 0), 0, 1);
      const branch = ctx.rng.chance(p) ? e.then : e.else;
      let s = state;
      for (const x of branch) s = applyEffect(s, x, offer, ctx);
      return s;
    }
    default:
      return state;
  }
}

function loseStaff(state: GameState, e: Extract<EventEffect, { kind: 'loseStaff' }>, offer: RivalOffer, ctx: TickContext): GameState {
  const R = ctx.balance.rivals;
  let s = state;
  for (let k = 0; k < e.count; k++) {
    const pool = s.company.staff.filter((x) => !x.isFounder && (e.role === null || x.role === e.role));
    let target: Employee | null = null;
    if (e.who === 'subject') target = pool.find((x) => x.id === offer.employeeId) ?? null;
    else if (e.who === 'best') target = pool.reduce<Employee | null>((b, x) => (!b || x.skill > b.skill ? x : b), null);
    else if (pool.length > 0) target = ctx.rng.pick(pool);
    if (!target) break;
    const gone = target;
    const co = s.company;
    s = {
      ...s,
      company: { ...co, staff: co.staff.filter((x) => x.id !== gone.id), recentQuitTicks: [...co.recentQuitTicks, s.tick] },
    };
    const rival = s.rivals.find((r) => r.id === offer.rivalId);
    if (e.toRival && rival) {
      s = mapRival(s, rival.id, (r) => ({ ...r, rpBoost: r.rpBoost + R.poachRpGain * gone.skill, stats: { ...r.stats, poaches: r.stats.poaches + 1 } }));
      s = appendLog(s, 'bad', `${gone.name} left for ${rival.name}.`);
    } else {
      s = appendLog(s, 'bad', `${gone.name} left the company.`);
    }
  }
  return s;
}

function rivalEffect(state: GameState, e: Extract<EventEffect, { kind: 'rival' }>, offer: RivalOffer, ctx: TickContext): GameState {
  const B = ctx.balance.rivals;
  const sev = ctx.diff.eventSeverityMult;
  const active = state.rivals.filter((r) => r.status === 'active');
  const strongest = active.reduce<RivalState | null>((b, r) => (!b || r.valuation > b.valuation ? r : b), null);
  const targets = new Set(
    e.who === 'all' ? active.map((r) => r.id) : e.who === 'strongest' ? (strongest ? [strongest.id] : []) : [offer.rivalId],
  );
  const grudge = e.grudge > 0 ? e.grudge * sev : e.grudge;
  const cashFrac = e.cashFrac > 0 ? e.cashFrac * sev : e.cashFrac;
  let s: GameState = {
    ...state,
    rivals: state.rivals.map((r) =>
      targets.has(r.id) && r.status === 'active'
        ? { ...r, grudge: clampGrudge(r.grudge + grudge, B), cash: r.cash + cashFrac * Math.max(0, r.cash) }
        : r,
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

/**
 * Applies choice `choiceIndex` of a pending offer and removes it. `auto` = ignored until autoResolveTick
 * (choice 0). Returns an error when the offer or choice is missing or unavailable.
 */
export function resolveOffer(
  state: GameState,
  offerId: string,
  choiceIndex: number,
  ctx: TickContext,
  auto = false,
): { state: GameState; error: string | null } {
  const offer = state.rivalActivity.pendingOffers.find((o) => o.id === offerId);
  if (!offer) return { state, error: 'That offer is no longer on the table.' };
  const def = eventById(ctx.data, offer.eventId);
  if (!def) return { state, error: 'Unknown offer.' };
  if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= def.choices.length) return { state, error: 'No such choice.' };
  const choice = def.choices[choiceIndex] as EventChoice;
  const status = offerChoiceStatus(state, offer, choice, ctx);
  if (!status.available) return { state, error: status.reason };
  const removed: GameState = {
    ...state,
    rivalActivity: { ...state.rivalActivity, pendingOffers: state.rivalActivity.pendingOffers.filter((o) => o.id !== offer.id) },
  };
  let s = appendLog(removed, 'info', `${def.title}: ${auto ? 'no answer given — ' : ''}${fillText(choice.label, state, offer)}.`);
  for (const e of choice.effects) s = applyEffect(s, e, offer, ctx);
  return { state: s, error: null };
}

/**
 * Per tick (events step): drops offers whose subject vanished, then applies choice 0 to offers ignored
 * until their autoResolveTick (oldest first).
 */
export function sweepOffers(state: GameState, ctx: TickContext): GameState {
  const pending = state.rivalActivity.pendingOffers;
  if (pending.length === 0) return state;
  let s = state;
  const alive = pending.filter((o) => offerSubjectAlive(state, o));
  if (alive.length !== pending.length) s = { ...s, rivalActivity: { ...s.rivalActivity, pendingOffers: alive } };
  for (const o of alive) {
    if (s.status !== 'running') break;
    if (s.tick < o.autoResolveTick || !s.rivalActivity.pendingOffers.some((x) => x.id === o.id)) continue;
    if (!offerSubjectAlive(s, o)) {
      s = { ...s, rivalActivity: { ...s.rivalActivity, pendingOffers: s.rivalActivity.pendingOffers.filter((x) => x.id !== o.id) } };
      continue;
    }
    const r = resolveOffer(s, o.id, 0, ctx, true);
    s = r.error === null ? r.state : { ...s, rivalActivity: { ...s.rivalActivity, pendingOffers: s.rivalActivity.pendingOffers.filter((x) => x.id !== o.id) } };
  }
  return s;
}

/** Severity-scaled $ effect of a choice's direct cash effects (UI hint; chance branches excluded). */
export function choiceCashHint(state: GameState, offer: RivalOffer, choice: EventChoice, ctx: ReadCtx): number {
  let total = 0;
  for (const e of choice.effects) {
    if (e.kind !== 'cash') continue;
    const v = cashBase(state, e.base, e.value, offer.amount, ctx);
    total += v < 0 ? v * ctx.diff.eventSeverityMult : v;
  }
  return total;
}
