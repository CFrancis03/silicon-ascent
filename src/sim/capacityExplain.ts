// M26 M13 / M2: what a fulfillment shortfall costs and what the player can actually do about it. Only the channel's
// own role adds capacity (systems/staff.ts: ops -> ops, sales -> sales, support -> support; benched engineers produce
// nothing for the company team), so the advice is: hire or poach that role, make room in the office, or research a
// capacity technology. Display only; pure.
import { BALANCE } from '../data/balance';
import type { Balance } from '../data/balance';
import { gameData } from '../data';
import { computeShortfallFrac } from './economy';
import { officeInfo } from './selectors';
import { channelOf, contentIndex, isLiveStage, isUserStock } from './products';
import { CHANNELS } from './types';
import type { Channel, DeepReadonly, GameData, GameState, ModifierKey, Role } from './types';

/** The modifier that scales each channel's capacity (systems/market.ts capMods). */
export const CHANNEL_CAPACITY_KEY: Readonly<Record<Channel, ModifierKey>> = { ops: 'opsCapacity', sales: 'salesEff', support: 'supportCapacity' };
/** The only role whose output adds to each channel's capacity. */
export const CHANNEL_ROLE: Readonly<Record<Channel, Role>> = { ops: 'ops', sales: 'sales', support: 'support' };

export interface ChannelShortfall {
  channel: Channel;
  /** load / capacity (Infinity with no capacity). */
  utilization: number;
  /** Demand the channel turned away last week, $/week: Σ live products' demand × (1 − channel fill). */
  lostDemand: number;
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
  const idx = contentIndex(data);
  const office = officeInfo(state, balance);
  const officeFull = office.headcount >= office.cap;
  const nextOffice = office.up ? { name: office.up.name, cap: office.up.cap } : null;
  const out: ChannelShortfall[] = [];
  for (const ch of CHANNELS) {
    const c = state.market.capacity[ch];
    if (c.load <= 0) continue;
    const utilization = c.cap > 0 ? c.load / c.cap : Infinity;
    if (!(utilization > minUtil)) continue;
    let lostDemand = 0;
    for (const p of state.products) {
      if (!isLiveStage(p.stage)) continue;
      const cat = idx.categories.get(p.categoryId);
      if (cat && channelOf(cat, p.businessModel) === ch) lostDemand += p.last.demand * (1 - c.fill);
    }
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
    out.push({ channel: ch, utilization, lostDemand, role: CHANNEL_ROLE[ch], techs, officeFull, nextOffice });
  }
  return out;
}

/** What to do about a shortfall, in the player's terms (no advice the rules don't allow). */
export function capacityFixText(s: ChannelShortfall): string {
  const role = s.role;
  const tech = s.techs.length > 0 ? ` Capacity technologies help too: ${s.techs.join(', ')}.` : '';
  if (s.officeFull) {
    const room = s.nextOffice ? `move to the ${s.nextOffice.name} (room for ${String(s.nextOffice.cap)}) or let someone go` : 'let someone in another role go';
    return `Only ${role} staff add ${s.channel} capacity, and the office is full: ${room} to make room for ${role} hires.${tech}`;
  }
  return `Only ${role} staff add ${s.channel} capacity: hire ${role} staff (or poach them from a rival).${tech}`;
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
}

/**
 * M26 L16: what a compute shortfall actually throttles. Demand also counts installed bases of products that are not
 * hosted services (systems/market.ts), so a shortfall can be reported with nothing throttled; the UI only alarms
 * when something is.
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
  return {
    shortfall,
    throttled,
    researchThrottled: shortfall > 0 && state.world.era >= E.computeEraGate,
    canBuy: state.world.era >= E.computeUnlockEra && (f.includes('ownCompute') || f.includes('rentCompute')),
  };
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
