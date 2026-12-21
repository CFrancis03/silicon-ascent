// M26 M13 / M2: what a fulfillment shortfall costs and what the player can actually do about it. Only the channel's
// own role adds in-house capacity (systems/staff.ts: ops -> ops, sales -> sales, support -> support; benched engineers
// produce nothing for the company team), so the advice is: hire or poach that role, make room in the office, research
// a capacity technology, or (M27, midlate-game.md §3) contract capacity up to maxMult × in-house. Display only; pure.
import { ALERTS, BALANCE } from '../data/balance';
import type { Balance } from '../data/balance';
import { gameData } from '../data';
import { baseOutput, computeShortfallFrac, eraValue, skillCurve } from './economy';
import { modOf } from './modifiers';
import { contractBanned } from './sprint';
import { fmtMoney } from './figures';
import { formatInt } from './format';
import { marketSalaryFor, officeInfo } from './selectors';
import type { CapacityInfo } from './productSelectors';
import { channelOf, contentIndex, eraAt, isLiveStage, isUserStock, revenuePerUserWeek } from './products';
import { CHANNELS } from './types';
import type { Channel, DeepReadonly, GameData, GameState, ModifierKey, Role } from './types';

/** The modifier that scales each channel's capacity (systems/market.ts capMods). */
export const CHANNEL_CAPACITY_KEY: Readonly<Record<Channel, ModifierKey>> = { ops: 'opsCapacity', sales: 'salesEff', support: 'supportCapacity' };
/** The only role whose output adds to each channel's capacity. */
export const CHANNEL_ROLE: Readonly<Record<Channel, Role>> = { ops: 'ops', sales: 'sales', support: 'support' };

/**
 * Whether demand over a channel's capacity is turned away (market.md §5.6b). Not support while market.service is on
 * (M39 C): every user is served, the load beyond the team is outsourced at a cost.
 */
export function channelGatesDemand(ch: Channel, balance: DeepReadonly<Balance> = BALANCE): boolean {
  return !(ch === 'support' && balance.market.service.enabled);
}

/** The most loaded of the channels that can turn demand away. */
export function tightestChannel(info: CapacityInfo, balance: DeepReadonly<Balance> = BALANCE): Channel {
  return Object.values(info.channels)
    .filter((c) => channelGatesDemand(c.channel, balance))
    .reduce((a, b) => (b.utilization > a.utilization ? b : a)).channel;
}

export interface FulfillmentRate {
  /** Cost of fulfilling one sale as a share of its price. */
  rate: number;
  /** M39 C: a served support product (service base + outsourced part), not the flat channel rate. */
  service: boolean;
}

/**
 * What fulfilment costs per $ of a product's price, as the market step books it (systems/market.ts). A served support
 * product (M39 C) pays service.base on its revenue plus over × M('serviceOverflowCost') × o on its users at reference
 * prices, so per $ of price that part falls as the price rises. o is last week's outsourced share.
 */
export function fulfillmentRate(
  state: GameState,
  productId: string,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  price?: number,
): FulfillmentRate {
  const K = balance.market;
  const p = state.products.find((x) => x.id === productId);
  const cat = p ? contentIndex(data).categories.get(p.categoryId) : undefined;
  if (!p || !cat) return { rate: 0, service: false };
  const channel = channelOf(cat, p.businessModel);
  if (channelGatesDemand(channel, balance)) return { rate: K.fulfillCost[channel], service: false };
  const ref = eraAt(cat.refPrice, state.world.era);
  const c = state.market.capacity.support;
  const o = c.outsourced ?? Math.max(0, 1 - c.inHouse / Math.max(1, c.load));
  const rpu = (at: number): number =>
    revenuePerUserWeek(p.businessModel, at, ref, state.company.data.amount, modOf(state.research.modifiers, 'adRevenue'), K, balance.economy.dataRef, balance.time.weeksPerYear);
  const own = rpu(price ?? p.price);
  const refShare = own > 0 ? rpu(ref) / own : 1;
  return { rate: K.service.base + K.service.over * modOf(state.research.modifiers, 'serviceOverflowCost') * o * refShare, service: true };
}

export interface ProductService {
  /** Service cost booked last week (in cogs), $: base + outsourced. */
  total: number;
  /** service.base × the product's revenue. */
  base: number;
  /** This product's part of the outsourced support load. */
  outsourced: number;
  baseRate: number;
  /** Share of all users' load the support team covers. */
  covered: number;
  /** Platform fees paid to the host (also in cogs). */
  fees: number;
}

/**
 * M39 C: last week's cogs of one served support product, split. Read from what the market step booked: a user-stock
 * product makes no units, so cogs = service + platform fees. Null for other products and before the first served week.
 */
export function productService(state: GameState, productId: string, data: GameData = gameData, balance: DeepReadonly<Balance> = BALANCE): ProductService | null {
  const p = state.products.find((x) => x.id === productId);
  const cat = p ? contentIndex(data).categories.get(p.categoryId) : undefined;
  if (!p || !cat || !isLiveStage(p.stage) || !isUserStock(p.businessModel)) return null;
  const c = state.market.capacity.support;
  if (channelGatesDemand(channelOf(cat, p.businessModel), balance) || !((c.serviceCost ?? 0) > 0)) return null;
  const fees = p.last.feesPaid;
  const total = p.last.cogs - fees;
  if (!(total > 0)) return null;
  const baseRate = balance.market.service.base;
  const base = Math.min(total, baseRate * p.last.revenue);
  return { total, base, outsourced: total - base, baseRate, covered: 1 - (c.outsourced ?? 0), fees };
}

export interface ContractQuote {
  channel: Channel;
  /** Contracts can be set now (era ≥ contracts.minEra, and no weekly twist bans the channel). */
  open: boolean;
  /** M39 G: why the channel's contracts are banned this run (a weekly twist), else null. */
  banned: string | null;
  minEra: number;
  /** contracts.maxMult: contracted capacity can reach this × in-house capacity. */
  maxMult: number;
  /** In-house capacity, the contracted capacity and the limit last week ($ of weekly revenue). */
  inHouse: number;
  contracted: number;
  limit: number;
  /** The player's current target. */
  current: number;
  /** The target quoted (as asked; the capacity is clamped to the limit). */
  target: number;
  /** Load beyond in-house capacity last week ($/week): what a contract could carry. */
  unmetLoad: number;
  /** min(target, limit): where the contracted capacity settles. */
  settles: number;
  /** Retainer at that capacity, $/week. */
  retainer: number;
  /** ≈ fee on what it would carry at today's demand: min(settles, unmetLoad) × fee, $/week. */
  fee: number;
  /** retainer + fee. */
  cost: number;
  feeRate: number;
  retainerRate: number;
}

/**
 * Cost preview of a contract target for a channel (midlate-game.md §3 Action): the retainer on the capacity it settles
 * at, plus ≈ the fee on the load it would carry at today's demand. `target` defaults to the load beyond in-house
 * capacity (capped at the limit), the alert's suggestion.
 */
export function contractQuote(state: GameState, ch: Channel, target?: number, balance: DeepReadonly<Balance> = BALANCE): ContractQuote {
  const C = balance.market.contracts;
  const c = state.market.capacity[ch];
  const unmetLoad = Math.max(0, c.load - c.inHouse);
  // M39 C: support contracts are retired while market.service is on (outsourcing is automatic).
  const banned = channelGatesDemand(ch, balance) ? contractBanned(state, ch) : 'Support is outsourced automatically.';
  const open = state.world.era >= C.minEra && banned === null;
  const limit = open ? C.maxMult * c.inHouse : 0;
  const t = target ?? Math.min(limit, unmetLoad);
  const settles = Math.max(0, Math.min(t, limit));
  const svc = modOf(state.research.modifiers, 'serviceOverflowCost');
  const retainer = settles * C.retainer * svc;
  const fee = Math.min(settles, unmetLoad) * C.fee[ch] * svc;
  return {
    channel: ch,
    open,
    banned,
    minEra: C.minEra,
    maxMult: C.maxMult,
    inHouse: c.inHouse,
    contracted: c.contract,
    limit,
    current: state.company.contracts[ch].target,
    target: t,
    unmetLoad,
    settles,
    retainer,
    fee,
    cost: retainer + fee,
    feeRate: C.fee[ch] * svc,
    retainerRate: C.retainer * svc,
  };
}

/** Demand a channel turned away last week, $/week: Σ live products' demand × (1 − channel fill). */
export function unfilledDemand(state: GameState, ch: Channel, data: GameData = gameData): number {
  const idx = contentIndex(data);
  const fill = state.market.capacity[ch].fill;
  if (fill >= 1) return 0;
  let lost = 0;
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    const cat = idx.categories.get(p.categoryId);
    if (cat && channelOf(cat, p.businessModel) === ch) lost += p.last.demand * (1 - fill);
  }
  return lost;
}

export interface UnfilledSummary {
  /** Sales turned away, $/week (demand × (1 − fill)). */
  revenue: number;
  /** Units a week the unit-sale products could not deliver. */
  units: number;
  /** Users the user-stock products could not take on (about; from revenue per user). */
  users: number;
}

/**
 * What a channel turned away last week, in the player's units (M39 C, playtest M39 #3): units a week for unit sales,
 * users for user stocks, and the sales value. A user stock's "demand" is its wanted users × revenue per user, so the
 * dollar figure alone read like lost revenue many times this week's revenue.
 */
export function unfilledSummary(state: GameState, ch: Channel, data: GameData = gameData): UnfilledSummary {
  const idx = contentIndex(data);
  const fill = state.market.capacity[ch].fill;
  const out: UnfilledSummary = { revenue: 0, units: 0, users: 0 };
  if (fill >= 1) return out;
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    const cat = idx.categories.get(p.categoryId);
    if (!cat || channelOf(cat, p.businessModel) !== ch) continue;
    const lost = p.last.demand * (1 - fill);
    out.revenue += lost;
    if (isUserStock(p.businessModel)) {
      const rpu = p.users > 0 ? p.last.revenue / p.users : 0;
      if (rpu > 0) out.users += lost / rpu;
    } else if (p.price > 0) {
      out.units += lost / p.price;
    }
  }
  return out;
}

/** "1,200 sales/wk ($1.2M/wk)" / "40,000 users ($0.5M/wk)": the summary in words ('' when nothing). */
export function unfilledText(u: UnfilledSummary, money: (n: number) => string = fmtMoney): string {
  if (u.revenue <= 0) return '';
  const n = formatInt;
  const parts: string[] = [];
  if (u.units >= 1) parts.push(`${n(u.units)} sales/wk`);
  if (u.users >= 1) parts.push(`${n(u.users)} users`);
  const what = parts.length > 0 ? parts.join(' and ') : 'some sales';
  return `${what} (${money(u.revenue)}/wk)`;
}

/** Revenue a channel's live products booked last week, $/week (playtest M38 #7). */
export function servedRevenue(state: GameState, ch: Channel, data: GameData = gameData): number {
  const idx = contentIndex(data);
  let served = 0;
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    const cat = idx.categories.get(p.categoryId);
    if (cat && channelOf(cat, p.businessModel) === ch) served += p.last.revenue;
  }
  return served;
}

/** Share of a shortfall of `gap` $/week a contract quote closes beyond what is already contracted, 0..1. */
export function contractCoverage(q: ContractQuote, gap: number): number {
  if (gap <= 0) return 1;
  return Math.max(0, Math.min(1, (q.settles - q.contracted) / gap));
}

export interface ChannelShortfall {
  channel: Channel;
  /** load / capacity (Infinity with no capacity). */
  utilization: number;
  /**
   * Demand the channel turned away last week, $/week: Σ live products' demand × (1 − channel fill). Load and capacity
   * are both weekly revenue dollars (market.md §5.6b); a user stock's load is its wanted users × revenue per user, so
   * this is revenue at full adoption, and it can dwarf this week's revenue (playtest M38 #7: not a units bug).
   */
  lostDemand: number;
  /** Revenue the channel's live products booked last week, $/week (what the capacity actually carried). */
  served: number;
  /** The contract the alert offers: the load beyond in-house capacity, capped at the limit. */
  contract: ContractQuote;
  /**
   * Share of the shortfall (load − capacity) the offered contract would close, 0..1 (playtest M38 #7: a contract is
   * capped at maxMult × in-house capacity, so far over capacity it closes only a sliver and hires are the fix).
   */
  contractCovers: number;
  role: Role;
  /** Up to three capacity technologies you could research (not owned, not locked out), earliest era first. */
  techs: string[];
  officeFull: boolean;
  /** The next office up (null in the largest one). */
  nextOffice: { name: string; cap: number } | null;
}

/** Channels over capacity (utilization > `minUtil`), with the $ lost and the real options. */
export function channelShortfalls(
  state: GameState,
  minUtil: number,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): ChannelShortfall[] {
  const office = officeInfo(state, balance);
  const officeFull = office.headcount >= office.cap;
  const nextOffice = office.up ? { name: office.up.name, cap: office.up.cap } : null;
  const out: ChannelShortfall[] = [];
  for (const ch of CHANNELS) {
    const c = state.market.capacity[ch];
    if (c.load <= 0) continue;
    // M39 C: support no longer turns demand away while market.service is on (serviceInfo prices it instead).
    if (!channelGatesDemand(ch, balance)) continue;
    const utilization = c.cap > 0 ? c.load / c.cap : Infinity;
    if (!(utilization > minUtil)) continue;
    const lostDemand = unfilledDemand(state, ch, data);
    const key = CHANNEL_CAPACITY_KEY[ch];
    const techs = data.techTree
      .filter(
        (n) =>
          state.research.owned[n.id] === undefined &&
          state.research.locked[n.id] === undefined &&
          n.effects.some((e) => e.kind === 'modifier' && e.key === key && (e.op === 'mul' ? e.value > 1 : e.value > 0)),
      )
      .sort((a, b) => a.era - b.era || (a.id < b.id ? -1 : 1))
      .slice(0, 3)
      .map((n) => n.name);
    const contract = contractQuote(state, ch, undefined, balance);
    out.push({
      channel: ch,
      utilization,
      lostDemand,
      served: servedRevenue(state, ch, data),
      contract,
      contractCovers: contractCoverage(contract, c.load - c.cap),
      role: CHANNEL_ROLE[ch],
      techs,
      officeFull,
      nextOffice,
    });
  }
  return out;
}

/**
 * The contract offer in an alert: "Contract $X/wk (≈ $Y/wk cost)" while there is room under the limit, a note at the
 * limit, the opening era before it; '' when contracts already cover the load. `money` formats dollars.
 */
export function contractOfferText(q: ContractQuote, money: (n: number) => string): string {
  if (!q.open) return ` Fulfilment contracts open in era ${String(q.minEra)}.`;
  if (q.unmetLoad <= 0) return '';
  const where = 'on the Finance screen (Fulfilment contracts)';
  if (q.current >= q.limit && q.contracted >= q.limit * (1 - ALERTS.contracts.limitTolerance)) {
    return ` Contracts are at their limit (${String(q.maxMult)}x your in-house ${q.channel} capacity): more in-house staff raise it.`;
  }
  if (q.current >= q.settles && q.contracted < q.settles) return ` Your ${q.channel} contract is still ramping up.`;
  // Playtest M38 #7: say when the contract can only close part of the gap (it is capped at maxMult × in-house).
  const share = contractCoverage(q, q.unmetLoad - q.contracted);
  const part = share < ALERTS.contracts.partShare ? ` It covers only ${share < 0.01 ? 'under 1' : String(Math.round(share * 100))}% of the shortfall: hires are the real fix.` : '';
  return ` Contract ${money(q.settles)}/wk of ${q.channel} capacity (≈ ${money(q.cost)}/wk cost) ${where}.${part}`;
}

/** What to do about a shortfall, in the player's terms (no advice the rules don't allow). */
export function capacityFixText(s: ChannelShortfall, money: (n: number) => string = fmtMoney): string {
  const role = s.role;
  const tech = s.techs.length > 0 ? ` Capacity technologies help too: ${s.techs.join(', ')}.` : '';
  const contract = contractOfferText(s.contract, money);
  if (s.officeFull) {
    const room = s.nextOffice ? `move to the ${s.nextOffice.name} (room for ${String(s.nextOffice.cap)}) or let someone go` : 'let someone in another role go';
    return `Only ${role} staff add in-house ${s.channel} capacity, and the office is full: ${room} to make room for ${role} hires.${contract}${tech}`;
  }
  return `Only ${role} staff add in-house ${s.channel} capacity: hire ${role} staff (or poach them from a rival).${contract}${tech}`;
}

export interface ServiceInfo {
  /** Users' load at reference prices (L_ref), $/week. */
  load: number;
  /** What the in-house team (and founder) covers, $/week of that load. */
  inHouse: number;
  /** Share of the load the team covers, 0..1 (1 − outsourced). */
  covered: number;
  /** Share outsourced, 0..1. */
  outsourced: number;
  /** Total service cost last week (base + outsourced), $. */
  cost: number;
  /** The outsourced part, $/week. */
  outsourcedCost: number;
  /** Cost of outsourcing $1 of reference load now: service.over × M('serviceOverflowCost'). */
  overRate: number;
  /** Reference load one support hire (best candidate, else an average one) covers, $/week. */
  perHire: number;
  /** Weekly pay of that hire. */
  hireSalary: number;
  /** Hires suggested: enough to bring the load in-house, at most ALERTS.service.maxHires and the office's room. */
  hires: number;
  /** Net weekly saving of those hires: outsourced cost avoided − their pay, $ (can be ≤ 0). */
  hireSaving: number;
  officeFull: boolean;
}

/**
 * M39 C (m39-living-market.md §C): what serving users costs and what support hires would save. Null while
 * market.service is off or nothing carries a user load. Display only.
 */
export function serviceInfo(state: GameState, balance: DeepReadonly<Balance> = BALANCE): ServiceInfo | null {
  const K = balance.market;
  if (!K.service.enabled) return null;
  const c = state.market.capacity.support;
  if (c.load <= 0) return null;
  const outsourced = c.outsourced ?? Math.max(0, 1 - c.inHouse / Math.max(1, c.load));
  const overRate = K.service.over * modOf(state.research.modifiers, 'serviceOverflowCost');
  const era = state.world.era;
  const cand = state.company.candidates.filter((x) => x.role === 'support').sort((a, b) => b.skill - a.skill)[0];
  const skill = cand?.skill ?? balance.economy.skillRef;
  const perHire =
    skillCurve(skill, balance.economy) *
    baseOutput(state.company.unitSize, era, false, balance.economy) *
    eraValue(K.capPerOut, era) *
    K.channelMult.support *
    modOf(state.research.modifiers, 'supportCapacity');
  const hireSalary = cand?.askSalary ?? marketSalaryFor(state, { role: 'support', skill }, balance);
  const gap = Math.max(0, c.load - c.inHouse);
  const office = officeInfo(state, balance);
  const room = Math.max(0, office.cap - office.headcount);
  const want = perHire > 0 ? Math.ceil(gap / perHire) : 0;
  const hires = Math.min(want, ALERTS.service.maxHires, room);
  const hireSaving = Math.min(hires * perHire, gap) * overRate - hires * hireSalary;
  return {
    load: c.load,
    inHouse: c.inHouse,
    covered: 1 - outsourced,
    outsourced,
    cost: c.serviceCost ?? 0,
    outsourcedCost: c.outsourcedCost ?? 0,
    overRate,
    perHire,
    hireSalary,
    hires,
    hireSaving,
    officeFull: room === 0,
  };
}

/** Whole percent, "under 1%" for a sliver. */
function pctText(x: number): string {
  return x > 0 && x < 0.01 ? 'under 1%' : `${String(Math.round(x * 100))}%`;
}

/**
 * The service row (≤ 20 words): "Support: your team covers 2% of users; outsourcing the rest costs $12.6M/wk. Hire 10
 * support: about −$1.1M/wk." Null while the outsourced share is under ALERTS.service.minOutsourced.
 */
export function serviceAlertText(s: ServiceInfo, money: (n: number) => string = fmtMoney): string | null {
  if (s.outsourced < ALERTS.service.minOutsourced) return null;
  const head = `Support: your team covers ${pctText(s.covered)} of users; outsourcing the rest costs ${money(s.outsourcedCost)}/wk.`;
  if (s.officeFull) return `${head} Office full: move up (People) to hire support.`;
  if (s.hires <= 0 || s.hireSaving <= 0) return `${head} Raising prices cuts it too.`;
  return `${head} Hire ${String(s.hires)} support: about −${money(s.hireSaving)}/wk.`;
}

export interface ComputeThrottle {
  /** 0..1 of compute demand not served (computeShortfallFrac). */
  shortfall: number;
  /** Your live user-stock products that need compute: the market caps their fill at (1 − shortfall). */
  throttled: string[];
  /** Data research and compute-era moonshots are throttled too (from BALANCE.economy.computeEraGate). */
  researchThrottled: boolean;
  /** Compute can be bought or rented now. */
  canBuy: boolean;
  /**
   * CU bought for you last week (held-fixes.md A1: from computeUnlockEra until a rent/own compute feature), and its
   * weekly bill at computeBundledMult × rent ($/week). 0 otherwise.
   */
  bundled: number;
  bundledCost: number;
  bundledMult: number;
}

/**
 * M26 L16: what a compute shortfall actually throttles (M28 A1: demand counts only hosted user-stock products, and
 * only from computeUnlockEra; before a compute feature it is bundled, never short). The UI only alarms when something
 * is throttled.
 */
export function computeThrottle(state: GameState, data: GameData = gameData, balance: DeepReadonly<Balance> = BALANCE): ComputeThrottle {
  const shortfall = computeShortfallFrac(state.company.compute);
  const idx = contentIndex(data);
  const throttled: string[] = [];
  if (shortfall > 0) {
    for (const p of state.products) {
      if (!isLiveStage(p.stage) || !isUserStock(p.businessModel)) continue;
      const cat = idx.categories.get(p.categoryId);
      if (cat && cat.computePerKUser > 0) throttled.push(p.name);
    }
  }
  const E = balance.economy;
  const f = state.research.unlocked.features;
  const bundled = state.company.compute.bundled;
  const price = eraValue(E.computeRentPrice, state.world.era) * modOf(state.research.modifiers, 'computeCost');
  return {
    shortfall,
    throttled,
    researchThrottled: shortfall > 0 && state.world.era >= E.computeEraGate,
    canBuy: state.world.era >= E.computeUnlockEra && (f.includes('ownCompute') || f.includes('rentCompute')),
    bundled,
    bundledCost: bundled * price * E.computeBundledMult,
    bundledMult: E.computeBundledMult,
  };
}

/** Names of the techs that unlock renting or owning compute (not owned, not locked out), earliest era first. */
export function computeTechNames(state: GameState, data: GameData = gameData): string[] {
  return data.techTree
    .filter(
      (n) =>
        state.research.owned[n.id] === undefined &&
        state.research.locked[n.id] === undefined &&
        n.effects.some((e) => e.kind === 'unlockFeature' && (e.feature === 'rentCompute' || e.feature === 'ownCompute')),
    )
    .sort((a, b) => a.era - b.era || (a.id < b.id ? -1 : 1))
    .map((n) => n.name);
}

/** "(era 5, expected 2018 to 2028)": when era `era` is due, from the world's era windows (display only). */
export function eraDueText(era: number, balance: DeepReadonly<Balance> = BALANCE): string {
  const win = balance.world.eraWindow[era - 2] as readonly [number, number] | undefined;
  return win ? `era ${String(era)}, expected ${String(win[0])} to ${String(win[1])}` : `era ${String(era)}`;
}

/**
 * Compute techs for the info line (D3): the name, and when it can start if the world has not reached its era
 * ("Elastic Cloud Virtualization (era 5, expected 2018 to 2028)"). A tech you cannot start yet is not a way out now.
 */
export function computeTechLabels(state: GameState, data: GameData = gameData, balance: DeepReadonly<Balance> = BALANCE): string[] {
  return data.techTree
    .filter(
      (n) =>
        state.research.owned[n.id] === undefined &&
        state.research.locked[n.id] === undefined &&
        n.effects.some((e) => e.kind === 'unlockFeature' && (e.feature === 'rentCompute' || e.feature === 'ownCompute')),
    )
    .sort((a, b) => a.prereqs.era - b.prereqs.era || a.era - b.era || (a.id < b.id ? -1 : 1))
    .map((n) => (n.prereqs.era > state.world.era ? `${n.name} (${eraDueText(n.prereqs.era, balance)})` : n.name));
}

/**
 * The info line while compute is bundled (held-fixes.md A1), else null: "Compute is bought for you at 1.5× rent
 * ($X/wk). Research Elastic Cloud Virtualization or Shared Colocation Cages to rent or own it."
 */
export function computeBundledText(t: ComputeThrottle, techs: readonly string[], money: (n: number) => string = fmtMoney): string | null {
  if (t.bundled <= 0 || t.canBuy) return null;
  const which = techs.length === 0 ? 'a cloud or datacenter technology' : techs.length === 1 ? (techs[0] as string) : `${techs.slice(0, -1).join(', ')} or ${techs.at(-1) as string}`;
  const markup = Math.round((t.bundledMult - 1) * 100);
  const saves = t.bundledMult > 1 ? ` Renting it yourself would cost ${String(markup)}% less per unit than this ${String(t.bundledMult)}× bundle.` : '';
  return `Compute is bought for you at ${String(t.bundledMult)}× rent (${money(t.bundledCost)}/wk), because you have no cloud or datacenter technology yet.${saves} Research ${which} to rent or own it.`;
}

/** One line for a compute shortfall that throttles something (null when nothing is throttled). */
export function computeThrottleText(t: ComputeThrottle): string | null {
  if (t.shortfall <= 0 || (t.throttled.length === 0 && !t.researchThrottled)) return null;
  const what = [
    t.throttled.length > 0 ? `${t.throttled.slice(0, 3).join(', ')}${t.throttled.length > 3 ? ` and ${String(t.throttled.length - 3)} more` : ''} (sales capped)` : '',
    t.researchThrottled ? 'data research and moonshots' : '',
  ]
    .filter(Boolean)
    .join('; ');
  return `Compute is ${String(Math.round(t.shortfall * 100))}% short, throttling ${what}. ${t.canBuy ? 'Buy or rent compute on the Finance screen.' : 'Compute cannot be bought yet: research a cloud or datacenter technology.'}`;
}

export interface ComputeAdvice {
  /** Sales lost to the compute throttle, $/week (Σ hosted products' demand x the fill compute takes off). */
  lostSales: number;
  /** Compute units short. */
  unitsShort: number;
  /** What renting those units would cost, $/week. */
  rentCost: number;
  /** The hosted products that lose the most, largest first. */
  products: { name: string; lost: number }[];
  /** One or two sentences: the $ lost and what the player can really do. */
  text: string;
}

/**
 * D2: the $ a compute throttle costs and the way out that the rules allow (rent or buy once a compute tech is owned,
 * else the tech to research and when it can start). Null when nothing is throttled. Display only.
 */
export function computeThrottleAdvice(
  state: GameState,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  money: (n: number) => string = fmtMoney,
): ComputeAdvice | null {
  const t = computeThrottle(state, data, balance);
  if (computeThrottleText(t) === null) return null;
  const idx = contentIndex(data);
  const computeOk = 1 - t.shortfall;
  const products: { name: string; lost: number }[] = [];
  let lostSales = 0;
  for (const p of state.products) {
    if (!isLiveStage(p.stage) || !isUserStock(p.businessModel)) continue;
    const cat = idx.categories.get(p.categoryId);
    if (!cat || cat.computePerKUser <= 0) continue;
    const chFill = state.market.capacity[channelOf(cat, p.businessModel)].fill;
    const lost = p.last.demand * Math.max(0, chFill - computeOk);
    if (lost > 0) products.push({ name: p.name, lost });
    lostSales += lost;
  }
  products.sort((a, b) => b.lost - a.lost);
  const c = state.company.compute;
  const unitsShort = Math.max(0, Math.ceil(c.shortfall));
  const E = balance.economy;
  const rentPrice = eraValue(E.computeRentPrice, state.world.era) * modOf(state.research.modifiers, 'computeCost');
  const rentCost = unitsShort * rentPrice;
  const f = state.research.unlocked.features;
  const eraOk = state.world.era >= E.computeUnlockEra;
  const lostText = lostSales > 0 ? ` It costs about ${money(lostSales)}/wk in sales.` : '';
  let way: string;
  if (eraOk && f.includes('rentCompute')) {
    way = `Rent about ${String(unitsShort)} more units (about ${money(rentCost)}/wk) on the Finance screen, under Compute: the rental starts at once. A standing rental does not follow demand, so check it as your users grow.`;
  } else if (eraOk && f.includes('ownCompute')) {
    way = `Buy about ${String(unitsShort)} more units on the Finance screen, under Compute. They take ${String(E.computeBuildWeeks)} weeks to build, so the shortfall lasts until then.`;
  } else {
    const techs = computeTechLabels(state, data, balance);
    way = `Compute cannot be bought yet: research ${techs.length > 0 ? techs.join(', ') : 'a cloud or datacenter technology'}. Until then only fewer hosted users help (raise the price or cut marketing on the products named).`;
  }
  return { lostSales, unitsShort, rentCost, products, text: `Compute is ${String(Math.round(t.shortfall * 100))}% short.${lostText} ${way}` };
}

/**
 * D3: the one-time note for the first week compute is bundled (a hosted product or device starts asking for it in
 * the compute era, before you can rent or own it). Null on every other tick.
 */
export function computeStartNote(prev: GameState, next: GameState, money: (n: number) => string = fmtMoney, data: GameData = gameData, balance: DeepReadonly<Balance> = BALANCE): string | null {
  if (!(prev.company.compute.bundled <= 0 && next.company.compute.bundled > 0)) return null;
  const t = computeThrottle(next, data, balance);
  return `Compute starts: your hosted products and devices now need ${String(Math.round(next.company.compute.bundled))} units, bought for you at ${String(t.bundledMult)}× rent (${money(t.bundledCost)}/wk). The Finance screen has the detail and the technologies that let you rent or own it instead.`;
}

export interface CapacityImbalance {
  /** Channels running at or under `ALERTS.m29.capacityIdleLoad` of their capacity, with the staff they could spare. */
  idle: { channel: Channel; utilization: number; role: Role; staff: number; spare: number }[];
  /** Channels at or over `ALERTS.m29.capacityShortLoad` of their capacity. */
  short: { channel: Channel; utilization: number; role: Role }[];
  officeFull: boolean;
  text: string;
}

/**
 * L8: one channel far over its load while another is short ("ops at 22% of capacity, support at 313%"): desks are
 * held by people the company does not need while the role it does need cannot be hired. Null when balanced.
 * Display only; the only options are hiring the short role and letting idle staff go (roles cannot be retrained).
 */
export function capacityImbalance(state: GameState, balance: DeepReadonly<Balance> = BALANCE): CapacityImbalance | null {
  const K = ALERTS.m29;
  const idle: CapacityImbalance['idle'] = [];
  const short: CapacityImbalance['short'] = [];
  for (const ch of CHANNELS) {
    const c = state.market.capacity[ch];
    if (c.cap <= 0 && c.load <= 0) continue;
    const utilization = c.cap > 0 ? c.load / c.cap : Infinity;
    const role = CHANNEL_ROLE[ch];
    if (utilization >= K.capacityShortLoad) {
      // M39 C: support over capacity is outsourced, not turned away (serviceInfo prices it).
      if (channelGatesDemand(ch, balance)) short.push({ channel: ch, utilization, role });
    } else if (utilization <= K.capacityIdleLoad && c.cap > 0) {
      const staff = state.company.staff.filter((e) => e.role === role).length;
      const spare = Math.floor(staff * (1 - Math.max(0, utilization)) - 1e-9);
      if (spare >= 1) idle.push({ channel: ch, utilization, role, staff, spare });
    }
  }
  if (idle.length === 0 || short.length === 0) return null;
  const office = officeInfo(state, balance);
  const officeFull = office.headcount >= office.cap;
  const pct = (u: number): string => (u === Infinity ? 'no capacity' : `${String(Math.round(u * 100))}%`);
  const idleText = idle.map((i) => `${i.channel} is at ${pct(i.utilization)} of capacity (about ${String(i.spare)} of ${String(i.staff)} ${i.role} staff are not needed)`).join(' and ');
  const shortText = short.map((s) => `${s.channel} at ${pct(s.utilization)}`).join(' and ');
  const room = officeFull ? ' The office is full, so let idle staff go first to free desks, then hire the short role.' : ' Hire the short role; let idle staff go if desks run out.';
  return { idle, short, officeFull, text: `Staff are in the wrong roles: ${idleText}, while ${shortText} turns demand away. Only ${short.map((s) => s.role).join(' and ')} staff add that capacity.${room}` };
}
