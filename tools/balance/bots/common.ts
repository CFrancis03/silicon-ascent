// Shared helpers for bots. Everything here goes through the public sim API (src/sim/index.ts): selectors to
// read, `applyAction` to validate. Nothing reaches into system internals.
import { applyAction, hireQuote, officeInfo, quotedAsk } from '../../../src/sim';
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

/** Discipline with the lowest `count / weight` among those with weight > 0 (ties: first in `order`). */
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
    const score = counts[d] / w;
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
