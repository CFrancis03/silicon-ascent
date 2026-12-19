// Shared helpers for bots. Everything here goes through the public sim API (src/sim/index.ts): selectors to
// read, `applyAction` to validate. Nothing reaches into system internals.
import { applyAction, eraValue, hireQuote, officeInfo, quotedAsk } from '../../../src/sim';
import type { Action, Candidate, Discipline, Employee, GameState, Rng, TickContext } from '../../../src/sim';

export interface ValidatedActions {
  /** State after the accepted actions (scratch: the harness re-applies them for real). */
  state: GameState;
  accepted: Action[];
  rejected: number;
}

/**
 * Applies `actions` in order to a scratch copy and keeps the ones the sim accepts, so a bot never returns an
 * action it knows to be invalid. Same validation the UI gets from `dispatch`.
 */
export function validateActions(state: GameState, ctx: TickContext, actions: readonly Action[]): ValidatedActions {
  let s = state;
  const accepted: Action[] = [];
  let rejected = 0;
  for (const action of actions) {
    const r = applyAction(s, action, ctx);
    if (r.error === null) {
      s = r.state;
      accepted.push(action);
    } else {
      rejected += 1;
    }
    if (s.status !== 'running') break;
  }
  return { state: s, accepted, rejected };
}

/** Tries one action against a scratch state; returns the new state or null if the sim rejects it. */
export function tryAction(state: GameState, ctx: TickContext, action: Action): GameState | null {
  const r = applyAction(state, action, ctx);
  return r.error === null ? r.state : null;
}

/** The salary a candidate quoted (an offer at this level is always accepted). */
export function askingSalary(cand: Pick<Candidate, 'askSalary'>): number {
  return quotedAsk(cand.askSalary);
}

/** Hiring fee for offering the asking salary. */
export function hireFeeAtAsk(state: GameState, cand: Pick<Candidate, 'askSalary'>, ctx: TickContext): number {
  return hireQuote(state, cand, askingSalary(cand), ctx.balance).fee;
}

export function officeHasRoom(state: GameState, ctx: TickContext): boolean {
  const o = officeInfo(state, ctx.balance);
  return o.headcount < o.cap;
}

export function nonFounders(state: GameState): Employee[] {
  return state.company.staff.filter((e) => !e.isFounder);
}

/** Researchers (and research-assigned engineers/managers) per discipline. */
export function researchHeadcount(state: GameState): Record<Discipline, number> {
  const out: Record<Discipline, number> = { hardware: 0, software: 0, networking: 0, data: 0, design: 0 };
  for (const e of state.company.staff) if (e.assignment.kind === 'research') out[e.assignment.discipline] += 1;
  return out;
}

/** Discipline with the lowest `count / weight` among those with weight > 0 (ties: larger weight, then `order`). */
export function neediestDiscipline(
  counts: Readonly<Record<Discipline, number>>,
  weights: Readonly<Partial<Record<Discipline, number>>>,
  order: readonly Discipline[],
): Discipline | null {
  let best: Discipline | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const d of order) {
    const w = weights[d] ?? 0;
    if (w <= 0) continue;
    const score = (counts[d] + 1e-6) / w;
    if (score < bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

/** Uniform integer in [0, n). */
export function randomIndex(rng: Rng, n: number): number {
  return rng.int(0, n - 1);
}

// --- turns, runway and affordability (docs/specs/bots.md §2.2) -----------------------------------------------------

/**
 * One week's turn: a scratch state plus the accepted actions. `push` validates against the scratch state with
 * `applyAction` (so a bot never returns an action the sim rejects) and records the weekly cost the action commits
 * (salary, rent, marketing), which last week's burn doesn't show yet.
 */
export class Turn {
  state: GameState;
  readonly out: Action[] = [];
  /** $/week committed by this turn's accepted actions (not yet in `company.burn`). */
  pendingWeekly = 0;
  /** Builder + fulfillment hires accepted this turn. */
  hires = 0;

  constructor(
    state: GameState,
    readonly ctx: TickContext,
    readonly rng: Rng,
  ) {
    this.state = state;
  }

  push(action: Action, weekly = 0): boolean {
    if (this.state.status !== 'running') return false;
    const next = tryAction(this.state, this.ctx, action);
    if (next === null) return false;
    this.out.push(action);
    this.state = next;
    this.pendingWeekly += weekly;
    return true;
  }
}

export type RunwayTier = 'grow' | 'hold' | 'cut' | 'critical';

export interface Money {
  cash: number;
  /** weeklyBurn().total (salaries, rent, compute, other opex) + this turn's commitments. */
  burn: number;
  /** netWeekly() − debt service (interest + scheduled principal) − this turn's commitments. */
  net: number;
}

/**
 * Weekly debt service: last week's interest plus each loan's scheduled principal (a called loan's whole principal), as
 * the finance step charges it. M28 chunk D: the money model left it out, so a bot with a 52-week bridge loan saw a
 * break-even company while the repayments drained it (most Hard SaaS bankruptcies before tick 1,000).
 */
export function debtServiceOf(state: GameState): number {
  const f = state.finance;
  let total = Math.max(0, f.interestLastWeek);
  for (const l of f.loans) total += l.calledDueTick !== null && l.calledDueTick <= state.tick ? l.principal : Math.min(l.principal, l.original / Math.max(1, l.termWeeks));
  return total;
}

export function moneyOf(state: GameState, pendingWeekly = 0, ctx?: Pick<TickContext, 'balance'>): Money {
  const co = state.company;
  // M31: during the pay ramp after an era change, plan on the pay level the ramp ends at (the era ramp note).
  const ramp = ctx ? wageRampExtra(state, ctx) : 0;
  // M30 D15: contract research is paid weekly like marketing (not part of burn).
  const net = co.revenueLastWeek - co.cogsLastWeek - co.marketingLastWeek - co.burn.total - co.contractResearch.spend - debtServiceOf(state);
  return { cash: co.cash, burn: co.burn.total + pendingWeekly + ramp, net: net - pendingWeekly - ramp };
}

/**
 * M31 (Hard SaaS early bankruptcy): the weekly pay-linked burn (salaries, rent, other opex) still to come from the M30 E2
 * pay ramp: company.wageIndex rises to economy.wageIndex[era] over wageRampWeeks after an era change, and salaries,
 * rent and overhead follow it. A bot that sized its payroll on the week's (ramping) pay level hired the era-2 team at
 * up to 1.6/1.0 of the price it later paid and ran out of cash around tick 420. 0 outside a ramp.
 */
export function wageRampExtra(state: GameState, ctx: Pick<TickContext, 'balance'>): number {
  const co = state.company;
  const target = eraValue(ctx.balance.economy.wageIndex, state.world.era);
  if (!(co.wageIndex > 0) || co.wageIndex >= target) return 0;
  return (co.burn.salaries + co.burn.rent + co.burn.other) * (target / co.wageIndex - 1);
}

/** Weeks of runway (∞ when cash flow is non-negative). */
export function runwayOf(m: Money): number {
  if (m.net >= 0) return Number.POSITIVE_INFINITY;
  return Math.max(0, m.cash) / -m.net;
}

/** §2.2 tiers. */
export function runwayTier(state: GameState, minRunway: number, pendingWeekly = 0, ctx?: Pick<TickContext, 'balance'>): RunwayTier {
  const m = moneyOf(state, pendingWeekly, ctx);
  const rw = runwayOf(m);
  if (rw < 6 || state.company.negativeCashWeeks >= 1 || m.cash <= 0) return 'critical';
  if (rw < 13) return 'cut';
  if (rw < minRunway) return 'hold';
  return 'grow';
}

/**
 * `canAfford(Δweekly, upfront)` (§2.2): after paying `upfront`, cash still covers `bufferWeeks` of burn, and either
 * cash flow stays non-negative with the extra weekly cost or the remaining cash lasts `minRunway` weeks.
 */
export function canAfford(m: Money, dWeekly: number, upfront: number, minRunway: number, bufferWeeks: number): boolean {
  const left = m.cash - upfront;
  if (left < bufferWeeks * m.burn) return false;
  const net = m.net - dWeekly;
  if (net >= 0) return true;
  return left / -net >= minRunway;
}

export const ZERO_DISCIPLINES = (): Record<Discipline, number> => ({ hardware: 0, software: 0, networking: 0, data: 0, design: 0 });
