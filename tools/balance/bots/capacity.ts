// Capacity controller (docs/specs/bots.md §2.5): keeps each fulfillment channel's utilization in [0.6, 1.0] by
// hiring/firing Ops, Sales and Support; tops up with fulfilment contracts what hires cannot cover (midlate-game.md
// §5); hires Marketing from P2; rents/buys compute from era 4. The band is judged on in-house capacity, so contracts
// never stand in for staff where a hire is possible.
import { CHANNELS, capacityUtilization, contentIndex, mod } from '../../../src/sim';
import type { Candidate, Channel, Employee, GameState, ModifierKey, TickContext } from '../../../src/sim';
import { askingSalary, canAfford } from './common';
import { hasRoom, tryHire } from './people';
import { FRAMEWORK } from './policy';
import { upcomingLaunchRevenue } from './products';
import { money, tierOf } from './runtime';
import type { Runtime } from './runtime';

const CHANNEL_ROLE: Record<Channel, 'ops' | 'sales' | 'support'> = { ops: 'ops', sales: 'sales', support: 'support' };
const CAP_MOD: Record<Channel, ModifierKey> = { ops: 'opsCapacity', sales: 'salesEff', support: 'supportCapacity' };

function eraAt(values: readonly number[], era: number): number {
  return values[Math.min(values.length, Math.max(1, era)) - 1] ?? values[values.length - 1] ?? 0;
}

/** Weekly revenue $ of capacity one person of this skill adds on a channel (market.md §5.6b). */
export function capacityAdd(state: GameState, ctx: TickContext, ch: Channel, skill: number): number {
  const B = ctx.balance.economy;
  const K = ctx.balance.market;
  const era = state.world.era;
  const out = (skill / B.skillRef) ** B.skillExp * state.company.unitSize * eraAt(B.eraProd, era);
  return out * eraAt(K.capPerOut, era) * K.channelMult[ch] * mod(state, CAP_MOD[ch]);
}

/**
 * Contribution margin of last week's revenue on a channel (default 0.3 with no revenue yet). `exFees`: before the
 * contract fees the channel paid (the margin a contract is judged against).
 */
function channelMargin(state: GameState, ctx: TickContext, ch: Channel, exFees = false): number {
  const idx = contentIndex(ctx.data);
  let rev = 0;
  let cogs = 0;
  for (const p of state.products) {
    if (p.stage === 'retired' || p.stage === 'development') continue;
    const cat = idx.categories.get(p.categoryId);
    if (!cat) continue;
    const pch = cat.kind === 'hardware' ? 'ops' : p.businessModel === 'subscription' || p.businessModel === 'freemium' || p.businessModel === 'ads' ? 'support' : cat.b2b ? 'sales' : 'ops';
    if (pch !== ch) continue;
    rev += p.last.revenue + p.last.feeRevenue;
    cogs += p.last.cogs;
  }
  if (exFees) cogs -= state.market.capacity[ch].fee;
  return rev > 0 ? Math.max(0, (rev - cogs) / rev) : 0.3;
}

/** M39 C: what outsourcing $1 of support load costs: service.over × M('serviceOverflowCost'). */
function serviceOverRate(state: GameState, ctx: TickContext): number {
  return ctx.balance.market.service.over * mod(state, 'serviceOverflowCost');
}

function fulfillmentCount(state: GameState): number {
  return state.company.staff.filter((e) => e.role === 'ops' || e.role === 'sales' || e.role === 'support' || e.role === 'marketing').length;
}

/**
 * `P.fulfillMax` caps fulfillment staff as a share of headcount. A hire against measured excess load that pays for
 * itself (§2.5 margin test) may go up to `fulfillHardMax` instead: once the tree is exhausted for the era, builders
 * stop growing and the soft cap would otherwise freeze revenue at whatever capacity existed then.
 */
function underFulfillCap(rt: Runtime, selfFunding = false): boolean {
  const s = rt.turn.state;
  const frac = selfFunding ? Math.max(rt.P.fulfillMax, FRAMEWORK.fulfillHardMax) : rt.P.fulfillMax;
  return fulfillmentCount(s) + 1 <= Math.max(1, frac * (s.company.staff.length + 1));
}

function bestCandidate(state: GameState, role: string): Candidate | null {
  const c = state.company.candidates.filter((x) => x.role === role).sort((a, b) => b.skill / askingSalary(b) - a.skill / askingSalary(a) || (a.id < b.id ? -1 : 1));
  return c[0] ?? null;
}

/** Hires the best-value candidate for a channel; returns the capacity added ($/week, 0 = no hire). */
function hireFor(rt: Runtime, ch: Channel, need: number | null): number {
  if (!hasRoom(rt) || !underFulfillCap(rt, need !== null)) return 0;
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const cand = bestCandidate(s, CHANNEL_ROLE[ch]);
  if (!cand) return 0;
  const add = capacityAdd(s, ctx, ch, cand.skill);
  if (need === null) return tryHire(rt, cand) ? add : 0;
  // Hire iff min(capAdd, unmet load) × channel margin ≥ 1.2 × salary. Such a hire pays for itself, so it is
  // judged with the contribution it adds (a full 8-week buffer would block the very hire that fixes cash flow).
  // M39 C: a support hire no longer unlocks revenue; it saves the outsourced service cost of the load it takes in-house.
  const gain = Math.min(add, need) * (ch === 'support' && ctx.balance.market.service.enabled ? serviceOverRate(s, ctx) : channelMargin(s, ctx, ch));
  const salary = askingSalary(cand);
  if (gain < FRAMEWORK.capHireMargin * salary) return 0;
  return tryHire(rt, cand, rt.P.minRunway, gain) ? add : 0;
}

function lowestSkill(state: GameState, role: string): Employee | null {
  const list = state.company.staff.filter((e) => e.role === role && !e.isFounder).sort((a, b) => a.skill - b.skill || (a.id < b.id ? -1 : 1));
  return list[0] ?? null;
}

/** Share of the player's hosted revenue (on its own platforms) that its own apps earn. */
export function ownAppShare(state: GameState): number {
  const hosted = state.market.hostedRevenue.player ?? 0;
  if (hosted <= 0) return 0;
  const own = new Set(state.products.map((p) => p.id));
  let ownOnOwn = 0;
  for (const p of state.products) {
    if (p.stage === 'retired' || p.stage === 'development' || p.platformId === null || !own.has(p.platformId)) continue;
    ownOnOwn += p.last.revenue;
  }
  return ownOnOwn / hosted;
}

/**
 * Contract target for a channel (midlate-game.md §5): `contractHeadroom` × the load hires leave unmet beyond in-house
 * capacity, up to the limit, when the margin before contract fees beats fee + retainer; otherwise none. A non-zero
 * target moves only by more than `contractDeadband` × min(load, limit) (so small gaps are not contracted and the
 * target does not chase every week's noise); it drops to 0 at once when the contract is no longer wanted.
 */
function setContractFor(rt: Runtime, ch: Channel, unmet: number, load: number): void {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const C = ctx.balance.market.contracts;
  if (s.world.era < C.minEra) return;
  // M39 C: support contracts are retired (outsourcing is automatic).
  if (ch === 'support' && ctx.balance.market.service.enabled) return;
  const cur = s.company.contracts[ch].target;
  let want = 0;
  if (unmet > 0 && channelMargin(s, ctx, ch, true) > C.fee[ch] + C.retainer) {
    const gated = rt.cfg.strategy === 'platform' && ch === 'support' && ownAppShare(s) > FRAMEWORK.contractOwnAppMax;
    if (!gated) want = Math.round(Math.min(s.market.capacity[ch].limit, FRAMEWORK.contractHeadroom * unmet));
  }
  // The step is judged against what a contract can reach (the limit) or the load, whichever is smaller, so a small
  // limit against a large overload still gets contracted.
  const span = Math.min(load, s.market.capacity[ch].limit);
  if (want === 0 ? cur === 0 : Math.abs(want - cur) <= FRAMEWORK.contractDeadband * span) return;
  rt.turn.push({ type: 'setContract', channel: ch, target: want });
}

/** Step 6 of the weekly order. */
export function capacityModule(rt: Runtime, push: boolean): void {
  const s0 = rt.turn.state;
  const ctx = rt.turn.ctx;
  const info = capacityUtilization(s0, ctx);
  const tier = tierOf(rt);
  const [, hi] = push ? FRAMEWORK.capBandPush : FRAMEWORK.capBand;
  const [lo] = FRAMEWORK.capBand;
  const ahead = upcomingLaunchRevenue(rt, FRAMEWORK.aheadWeeks);
  for (const ch of CHANNELS) {
    const c = info.channels[ch];
    // The band is judged on in-house capacity (equal to c.utilization without contracts).
    const inHouse = c.cap - c.contract;
    const u = inHouse > 0 ? c.load / inHouse : c.utilization;
    rt.mem.chOver[ch] = c.load > 0 && u > hi ? rt.mem.chOver[ch] + 1 : 0;
    rt.mem.chUnder[ch] = c.load > 0 && u < lo ? rt.mem.chUnder[ch] + 1 : 0;
    if (tier === 'critical') continue;
    const hasLoad = c.products.length > 0;
    if (hasLoad && (rt.mem.chOver[ch] >= FRAMEWORK.capOverWeeks || (info.stockoutEma > FRAMEWORK.stockoutHire && u > hi))) {
      // Up to `capHiresPerWeek` hires against the unmet load (one per 3 weeks can't keep up with a hit).
      let need = Math.max(0, c.load - inHouse);
      for (let k = 0; k < FRAMEWORK.capHiresPerWeek && need > 0; k++) {
        const add = hireFor(rt, ch, need);
        if (add <= 0) break;
        need -= add;
        rt.mem.chOver[ch] = 0;
      }
      // Contract what hires could not cover only when no hire is possible (spec §5: no room in the office, or the
      // fulfilment cap); a running contract keeps tracking the unmet load.
      const blocked = !hasRoom(rt) || !underFulfillCap(rt, true);
      if (blocked || s0.company.contracts[ch].target > 0) setContractFor(rt, ch, need, c.load);
      continue;
    }
    // Keep a running contract sized to the load beyond in-house capacity (0 once staff cover it).
    if (s0.company.contracts[ch].target > 0) setContractFor(rt, ch, Math.max(0, c.load - inHouse), c.load);
    const due = ahead[ch] ?? 0;
    if (due > 0 && c.cap < FRAMEWORK.aheadCapFrac * (due + c.load) && tier === 'grow') {
      hireFor(rt, ch, null);
      continue;
    }
    // Shed idle capacity: 26 weeks below 0.6 with ≥ 2 in the role, not in grow tier (grow: only below 0.35).
    const role = CHANNEL_ROLE[ch];
    const inRole = rt.turn.state.company.staff.filter((e) => e.role === role).length;
    if (rt.mem.chUnder[ch] >= FRAMEWORK.capUnderWeeks && inRole >= 2 && (tier !== 'grow' || u < FRAMEWORK.capFireGrow)) {
      const v = lowestSkill(rt.turn.state, role);
      const severance = v ? ctx.balance.economy.severanceWeeks * v.salary : 0;
      if (v && money(rt).cash > severance && rt.turn.push({ type: 'fire', employeeId: v.id }, -(v.salary + ctx.balance.economy.otherOpexPerHead))) {
        rt.mem.chUnder[ch] = 0;
      }
    }
  }
  // From P2: one Marketing per 4 live consumer products.
  if (rt.mem.phase >= 2 && tier === 'grow') {
    const idx = contentIndex(ctx.data);
    const consumer = rt.turn.state.products.filter((p) => p.stage !== 'retired' && p.stage !== 'development' && idx.categories.get(p.categoryId)?.b2b === false).length;
    const have = rt.turn.state.company.staff.filter((e) => e.role === 'marketing').length;
    if (have < Math.floor(consumer / FRAMEWORK.marketingPerProducts)) {
      const cand = bestCandidate(rt.turn.state, 'marketing');
      if (cand && underFulfillCap(rt)) tryHire(rt, cand);
    }
  }
  computeModule(rt);
}

/** §2.5 compute (era ≥ 4, every cycle): rent 1.1 × demand − owned − building; buy when the payback is short. */
function computeModule(rt: Runtime): void {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const B = ctx.balance.economy;
  if (s.world.era < B.computeUnlockEra || s.tick % FRAMEWORK.cycleWeeks !== 0) return;
  const c = s.company.compute;
  const a = FRAMEWORK.cycleWeeks / FRAMEWORK.computeEmaWeeks;
  rt.mem.computeDemandEma += a * (c.demand - rt.mem.computeDemandEma);
  const building = c.building.reduce((x, b) => x + b.units, 0);
  const rent = Math.max(0, Math.ceil(FRAMEWORK.computeRentHeadroom * c.demand - c.owned - building));
  if (rent !== c.rented) rt.turn.push({ type: 'setRentedCompute', units: rent });
  const gap = rt.mem.computeDemandEma - c.owned - building;
  const units = Math.floor(gap);
  if (units < Math.max(1, 0.25 * c.owned)) return;
  const era = s.world.era;
  const capex = eraAt(B.computeCapex, era) * units;
  const rentPrice = eraAt(B.computeRentPrice, era) * mod(s, 'computeCost');
  const upkeep = eraAt(B.computeUpkeep, era);
  if (rentPrice - upkeep <= 0 || capex / units / (rentPrice - upkeep) > FRAMEWORK.computeBuyPayback) return;
  if (!canAfford(money(rt), 0, capex, rt.P.minRunway, rt.P.bufferWeeks)) return;
  rt.turn.push({ type: 'buyCompute', units });
}
