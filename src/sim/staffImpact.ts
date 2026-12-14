// M26 L1: managers assigned to the company coordinate the company team (sales, marketing, support, ops): they add
// span to its coordination, and every company function's output scales with that coordination (systems/staff.ts
// 9a and step 10–12). Moving them to research or a product looks free but can cut fulfillment capacity and revenue.
// This previews that hit. Display only; pure.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { runDifficulty } from './easeIn';
import { coordMultOf, skillCurve } from './economy';
import { modOf } from './modifiers';
import type { SelectorCtx } from './productSelectors';
import { channelOf, contentIndex, eraAt, isLiveStage } from './products';
import { staffRows } from './selectors';
import { CHANNELS, DISCIPLINES } from './types';
import type { Channel, Employee, GameState } from './types';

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
  // Company functions are Σ output x coord, so they scale with the coordination ratio (people leaving the team
  // themselves are not counted: only managers and benched staff can be moved off it).
  const ratio = coordBefore > 0 ? coordAfter / coordBefore : 1;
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
    const cap = (K.founderCap + fn[ch] * ratio) * capPerOut * K.channelMult[ch] * capMods[ch];
    const after = Math.min(now.fill, Math.min(1, cap / Math.max(1, now.load)));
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
  const after = moving > 0 ? sum({ ...state, company: { ...state.company, staff } }) : before;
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
  };
}
