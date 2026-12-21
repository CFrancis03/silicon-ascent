// M26 L1: managers assigned to the company coordinate the company team (sales, marketing, support, ops): they add
// span to its coordination, and every company function's output scales with that coordination (systems/staff.ts
// 9a and step 10–12). Moving them to research or a product looks free but can cut fulfillment capacity and revenue.
// This previews that hit. Display only; pure.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { runDifficulty } from './easeIn';
import { baseOutput, coordMultOf, employeeOutput, employeeQuitTerms, hireFee, marketSalary, researchFocus, seatValue, seatWeight, skillCurve } from './economy';
import type { ResearchFocus } from './economy';
import { channelGatesDemand } from './capacityExplain';
import { modOf } from './modifiers';
import type { SelectorCtx } from './productSelectors';
import { channelOf, contentIndex, eraAt, isLiveStage } from './products';
import { staffRows } from './selectors';
import { CHANNELS, DISCIPLINES } from './types';
import type { Channel, Discipline, Employee, GameState } from './types';

function ctxOf(state: GameState, ctx?: SelectorCtx): SelectorCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

/** A manager on the company team: coordinates sales, marketing, support and ops (not idle). */
export function isCompanyCoordinator(e: Pick<Employee, 'role' | 'assignment'>): boolean {
  return e.role === 'manager' && e.assignment.kind === 'company';
}

export interface CompanyTeamImpact {
  /** Company-team managers among the people moved. */
  managers: number;
  /** Company team coordination now and after the move (1 = everyone fully coordinated). */
  coordBefore: number;
  coordAfter: number;
  /** Fulfillment per channel now and after (load held at last week's). */
  channels: { channel: Channel; fillBefore: number; fillAfter: number }[];
  /** Demand that would no longer be fulfilled, $/week (last week's demand x the fill lost). */
  revenueAtRisk: number;
}

/** What moving `ids` off the company team does to its coordination, fulfillment and revenue. */
export function companyTeamImpact(state: GameState, ids: readonly string[], ctx?: SelectorCtx): CompanyTeamImpact {
  const c = ctxOf(state, ctx);
  const B = c.balance.economy;
  const K = c.balance.market;
  const mods = state.research.modifiers;
  const spanMod = modOf(mods, 'managerSpan');
  const moving = new Set(ids);
  let capBefore = B.freeSpan;
  let capAfter = B.freeSpan;
  let nBefore = 0;
  let nAfter = 0;
  let managers = 0;
  for (const e of state.company.staff) {
    if (e.assignment.kind !== 'company' || e.leaveWeeksLeft > 0) continue;
    const gone = moving.has(e.id);
    if (e.role === 'manager') {
      const span = B.managerSpan * skillCurve(e.skill, B) + spanMod;
      capBefore += span;
      if (!gone) capAfter += span;
      else managers += 1;
    } else {
      nBefore += 1;
      if (!gone) nAfter += 1;
    }
  }
  const coordBefore = coordMultOf(capBefore, nBefore, B);
  const coordAfter = coordMultOf(capAfter, nAfter, B);
  // Company functions are Σ v × seat weight (held-fixes.md A4: members ranked by output, best first); a manager
  // leaving lowers the capacity and so the weight of every seat past the span. Per channel: Σ v × w_after / Σ v × w_before
  // (people leaving the team themselves are not counted: only managers and benched staff can be moved off it).
  const ratioOf = channelSeatRatios(state, capBefore, capAfter, c);
  const capPerOut = eraAt(K.capPerOut, state.world.era);
  const capMods: Record<Channel, number> = {
    ops: modOf(mods, 'opsCapacity'),
    sales: modOf(mods, 'salesEff'),
    support: modOf(mods, 'supportCapacity'),
  };
  const fn = state.company.functions;
  const channels: CompanyTeamImpact['channels'] = [];
  const fillAfter = {} as Record<Channel, number>;
  for (const ch of CHANNELS) {
    const now = state.market.capacity[ch];
    const cap = (K.founderCap + fn[ch] * ratioOf[ch]) * capPerOut * K.channelMult[ch] * capMods[ch];
    // M39 C: support is outsourced, never capped, so fewer coordinators cost service fees, not sales.
    const after = channelGatesDemand(ch, c.balance) ? Math.min(now.fill, Math.min(1, cap / Math.max(1, now.load))) : now.fill;
    fillAfter[ch] = after;
    channels.push({ channel: ch, fillBefore: now.fill, fillAfter: after });
  }
  const idx = contentIndex(c.data);
  let revenueAtRisk = 0;
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    const cat = idx.categories.get(p.categoryId);
    if (!cat) continue;
    const ch = channelOf(cat, p.businessModel);
    const before = state.market.capacity[ch].fill;
    const scale = before > 0 ? fillAfter[ch] / before : 1;
    revenueAtRisk += p.last.demand * p.last.fill * (1 - scale);
  }
  return { managers, coordBefore, coordAfter, channels, revenueAtRisk };
}

/** Per fulfillment channel, the company team's seated output with capacity `capAfter` over that with `capBefore`. */
function channelSeatRatios(state: GameState, capBefore: number, capAfter: number, c: SelectorCtx): Record<Channel, number> {
  const B = c.balance.economy;
  const co = state.company;
  const crunchMult = B.crunchOutput * modOf(state.research.modifiers, 'crunchOutput');
  const baseOut = baseOutput(co.unitSize, state.world.era, co.officeMoveWeeksLeft > 0, B);
  const members = co.staff
    .map((e, i) => ({ e, i, v: e.assignment.kind === 'company' ? seatValue(e.role, e.assignment, employeeOutput(e, baseOut, crunchMult, B), B) : 0 }))
    .filter((m) => m.v > 0)
    .sort((a, b) => b.v - a.v || a.i - b.i);
  const before = { ops: 0, sales: 0, support: 0 } as Record<Channel, number>;
  const after = { ops: 0, sales: 0, support: 0 } as Record<Channel, number>;
  members.forEach((m, k) => {
    const role = m.e.role;
    if (role !== 'ops' && role !== 'sales' && role !== 'support') return;
    before[role] += m.v * seatWeight(capBefore, k + 1, B);
    after[role] += m.v * seatWeight(capAfter, k + 1, B);
  });
  const out = {} as Record<Channel, number>;
  for (const ch of CHANNELS) out[ch] = before[ch] > 0 ? after[ch] / before[ch] : 1;
  return out;
}

export interface TeamTakeCost {
  /** RP/week now (all disciplines) and with `ids` moved onto the product (after their ramp). */
  rpNow: number;
  rpAfter: number;
  /** People in `ids` who leave research. */
  fromResearch: number;
  /** Weeks everyone who changes team ramps (reduced output). */
  rampWeeks: number;
  /** People in `ids` who change team at all. */
  moving: number;
  /** Company-team managers in `ids` and the revenue their move puts at risk (companyTeamImpact). */
  coordinators: number;
  revenueAtRisk: number;
  /**
   * Passive RP/week the movers make on the product (engineers in their specialty, designers in Design), included in
   * rpAfter. With seats (held-fixes.md A4) this is the only way moving people off research can raise RP.
   */
  passiveGain: number;
}

/**
 * M26 M3 / L1: what putting `ids` on a (new or existing) product costs elsewhere: research RP/week (with the passive
 * RP they make on a product, from the sim's own staffRows) and, for company-team managers, revenue at risk.
 */
export function teamTakeCost(state: GameState, ids: readonly string[], productId: string = '__new_product__', ctx?: SelectorCtx): TeamTakeCost {
  const c = ctxOf(state, ctx);
  const set = new Set(ids);
  const target = { kind: 'product' as const, productId };
  let fromResearch = 0;
  let moving = 0;
  const staff = state.company.staff.map((e) => {
    if (!set.has(e.id) || (e.assignment.kind === 'product' && e.assignment.productId === productId)) return e;
    moving += 1;
    if (e.assignment.kind === 'research') fromResearch += 1;
    return { ...e, assignment: target };
  });
  const sum = (s: GameState): number => staffRows(s, c.balance).reduce((t, r) => t + r.rpPerWeek, 0);
  const before = sum(state);
  let after = before;
  let passiveGain = 0;
  if (moving > 0) {
    const rows = staffRows({ ...state, company: { ...state.company, staff } }, c.balance);
    after = 0;
    for (const r of rows) {
      after += r.rpPerWeek;
      if (set.has(r.id) && r.assignment.kind === 'product') passiveGain += r.rpPerWeek;
    }
  }
  let rpNow = 0;
  for (const d of DISCIPLINES) rpNow += state.company.rpRate[d];
  const movers = ids.filter((id) => {
    const e = state.company.staff.find((x) => x.id === id);
    return e !== undefined && isCompanyCoordinator(e);
  });
  const impact = movers.length > 0 ? companyTeamImpact(state, movers, c) : null;
  return {
    rpNow,
    rpAfter: Math.max(0, rpNow + (after - before)),
    fromResearch,
    rampWeeks: c.balance.economy.refocusRampWeeks,
    moving,
    coordinators: movers.length,
    revenueAtRisk: impact?.revenueAtRisk ?? 0,
    passiveGain,
  };
}

/** M28 A3: where a researcher hired now would go by default (the hire action's rule), with the reason. */
export function hireResearchFocus(state: GameState, ctx?: SelectorCtx): ResearchFocus {
  const c = ctxOf(state, ctx);
  return researchFocus({ state, data: c.data, balance: c.balance, diff: c.diff });
}

/** One line for the Hire row: "→ Software (most queued work: 38 wk)". */
export function researchFocusText(f: ResearchFocus, label: (d: Discipline) => string): string {
  const why =
    f.reason === 'queue'
      ? `most queued work: ${String(Math.max(1, Math.round(f.weeks ?? 0)))} wk`
      : f.reason === 'product'
        ? 'nothing queued: your top product\'s field'
        : 'nothing queued yet';
  return `→ ${label(f.discipline)} (${why})`;
}

export interface PayFloorPreview {
  /** People the floor would raise now (non-founders below floor × market pay whose salary cooldown is over). */
  people: number;
  /** Their added salary, $/week. */
  addedPerWeek: number;
}

/**
 * M28 A5: what a pay floor would do this week (the staff step's rule: raise to ceil(floor × mkt × (1 + payHeadroom)),
 * never a cut, only once the salary cooldown is over). Market pay uses the current skill.
 */
export function payFloorPreview(state: GameState, payFloor: number | null, ctx?: SelectorCtx): PayFloorPreview {
  if (payFloor === null) return { people: 0, addedPerWeek: 0 };
  const c = ctxOf(state, ctx);
  const B = c.balance.economy;
  const co = state.company;
  let people = 0;
  let addedPerWeek = 0;
  for (const e of co.staff) {
    if (e.isFounder) continue;
    if (e.lastSalaryChangeTick !== null && state.tick - e.lastSalaryChangeTick < B.salaryChangeCooldown) continue;
    const mkt = marketSalary(e.role, e.skill, co, B, state.research.modifiers, c.diff);
    if (e.salary >= payFloor * mkt) continue;
    people += 1;
    addedPerWeek += Math.ceil(payFloor * mkt * (1 + B.policies.payHeadroom)) - e.salary;
  }
  return { people, addedPerWeek };
}

export interface RehirePreview {
  /** Expected quits per week at current morale/loyalty/burnout (Σ weekly quit chances): the refills rehire would make. */
  refillsPerWeek: number;
  /** Expected hiring fees per week: Σ pQuit × hireFee(leaver's salary). Replacements keep the payroll about level. */
  feesPerWeek: number;
  /** A replacement's ask is capped at this multiple of its market pay. */
  maxPayRatio: number;
}

/**
 * M28 A5: what turning auto-rehire on would cost (the staff step's rule: each quit pushes a vacancy, refilled at the
 * candidate's ask with the usual hiring fee). Expected values at this week's quit chances; fees priced on the
 * leaver's salary.
 */
export function rehirePreview(state: GameState, ctx?: SelectorCtx): RehirePreview {
  const c = ctxOf(state, ctx);
  const B = c.balance.economy;
  const mods = state.research.modifiers;
  const quitMult = modOf(mods, 'quitChance') * c.diff.quitChanceMult;
  let refillsPerWeek = 0;
  let feesPerWeek = 0;
  for (const e of state.company.staff) {
    const p = employeeQuitTerms(e, quitMult, B).total;
    if (p <= 0) continue;
    refillsPerWeek += p;
    feesPerWeek += p * hireFee(e.salary, B, mods);
  }
  return { refillsPerWeek, feesPerWeek, maxPayRatio: B.policies.rehireMaxPayRatio };
}

export interface DepartureHistory {
  /** People who left in the last `windowWeeks` (the sim's quit window): morale quits and event departures alike. */
  leftRecent: number;
  windowWeeks: number;
  /** leftRecent as a yearly pace. */
  perYear: number;
  /** Hiring fees per week if departures keep the recent pace and are all refilled: pace x hireFee(average salary). */
  feesPerWeekAtRecentPace: number;
}

/**
 * M29 fix C (D12, E16): the rehire preview's model counts morale quits only, so it reads "0.0 a year" in a year with
 * several event departures. `company.recentQuitTicks` records every departure that opens a vacancy (morale quits and
 * event or rival-offer departures: `events.ts loseStaff` pushes it too), so the recent pace comes from it. Display only.
 */
export function departureHistory(state: GameState): DepartureHistory {
  const B = BALANCE.economy;
  const co = state.company;
  const W = BALANCE.time.weeksPerYear;
  const leftRecent = co.recentQuitTicks.filter((t) => t > state.tick - B.quitWindowWeeks).length;
  const perYear = (leftRecent * W) / B.quitWindowWeeks;
  const staff = co.staff.filter((e) => !e.isFounder);
  const avg = staff.length > 0 ? staff.reduce((t, e) => t + e.salary, 0) / staff.length : 0;
  return { leftRecent, windowWeeks: B.quitWindowWeeks, perYear, feesPerWeekAtRecentPace: (perYear / W) * hireFee(avg, B, state.research.modifiers) };
}
