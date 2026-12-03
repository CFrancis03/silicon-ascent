// Rival-related player actions (docs/specs/rivals.md §4): poaching from a rival, answering a rival's offer.
import { ENGINEER_SPECIALTIES, candidateName, marketSalary, officeTierInfo } from './economy';
import { formatMoney } from './format';
import { appendLog } from './log';
import { clamp } from './math';
import { resolveOffer } from './rivalOffers';
import { clampGrudge } from './rivalCore';
import { ROLES } from './types';
import type { ActionOf, ActionResult, Candidate, Discipline, GameState, RivalState, Role, TickContext } from './types';

const fail = (state: GameState, error: string): ActionResult => ({ state, error });

export interface PoachQuote {
  rivalId: string;
  role: Role;
  /** Expected skill of the hire. */
  skill: number;
  /** Weekly salary the hire will ask. */
  askSalary: number;
  /** Headhunter fee, paid when the search starts (even if you never hire). */
  fee: number;
  /** Null when allowed, else why not. */
  blocked: string | null;
}

/** The engineering specialty a rival's people bring: its strongest engineering discipline. */
function rivalSpecialty(r: RivalState, ctx: Pick<TickContext, 'balance'>): Discipline {
  const disc = ctx.balance.rivals.arch[r.archetype].disc;
  let best: Discipline = ENGINEER_SPECIALTIES[0] ?? 'hardware';
  for (const d of ENGINEER_SPECIALTIES) if (disc[d] > disc[best]) best = d;
  return best;
}

/** Price and availability of poaching `role` from a rival (no randomness: expected skill). */
export function poachQuote(state: GameState, rivalId: string, role: Role, ctx: Pick<TickContext, 'balance' | 'diff'>): PoachQuote {
  const B = ctx.balance.rivals.playerPoach;
  const econ = ctx.balance.economy;
  const co = state.company;
  const r = state.rivals.find((x) => x.id === rivalId);
  const skill = B.skill;
  const mkt = marketSalary(role, skill, state.world.era, co.unitSize, econ, state.research.modifiers, ctx.diff);
  const askSalary = mkt * B.premium;
  const fee = B.feeWeeks * askSalary;
  let blocked: string | null = null;
  const office = officeTierInfo(econ, co.officeTier);
  if (!r || r.status !== 'active') blocked = 'That company is no longer in business.';
  else if (!(ROLES as readonly string[]).includes(role)) blocked = 'Unknown role.';
  else if (state.tick < r.cooldownUntil.playerPoach) blocked = `You recently poached from ${r.name}; try again in ${r.cooldownUntil.playerPoach - state.tick} weeks.`;
  else if (!office || co.staff.length >= office.cap) blocked = 'Your office is full.';
  else if (co.cash < fee) blocked = `Not enough cash for the ${formatMoney(fee)} headhunter fee.`;
  return { rivalId, role, skill, askSalary, fee, blocked };
}

/**
 * poachFromRival: a headhunter brings a candidate from the rival (skill ≈ playerPoach.skill, asks
 * premium × market salary, gone after lifeWeeks); the fee is paid now. The rival loses research momentum
 * and holds a grudge.
 */
export function poachFromRival(state: GameState, action: ActionOf<'poachFromRival'>, ctx: TickContext): ActionResult {
  const q = poachQuote(state, action.rivalId, action.role, ctx);
  if (q.blocked !== null) return fail(state, q.blocked);
  const B = ctx.balance.rivals;
  const P = B.playerPoach;
  const econ = ctx.balance.economy;
  const r = state.rivals.find((x) => x.id === action.rivalId) as RivalState;
  const skill = clamp(ctx.rng.normal(P.skill, P.skillSd), econ.candSkillMin, econ.candSkillMax);
  const mkt = marketSalary(action.role, skill, state.world.era, state.company.unitSize, econ, state.research.modifiers, ctx.diff);
  const id = `cand-${state.nextId}`;
  const cand: Candidate = {
    id,
    name: candidateName(ctx.data.names, action.role, id, ctx.rng),
    role: action.role,
    skill,
    specialty: action.role === 'engineer' ? rivalSpecialty(r, ctx) : null,
    askSalary: mkt * P.premium,
    expiresTick: state.tick + P.lifeWeeks,
  };
  const co = state.company;
  const rivals = state.rivals.map((x) =>
    x.id === r.id
      ? {
          ...x,
          rpBoost: Math.max(B.rpBoostMin, x.rpBoost - P.rpLoss),
          grudge: clampGrudge(x.grudge + B.grudge.poach, B),
          cooldownUntil: { ...x.cooldownUntil, playerPoach: state.tick + P.cooldown },
        }
      : x,
  );
  const s: GameState = {
    ...state,
    nextId: state.nextId + 1,
    rivals,
    company: { ...co, cash: co.cash - q.fee, candidates: [...co.candidates, cand] },
  };
  return {
    state: appendLog(s, 'info', `A headhunter found ${cand.name} at ${r.name} (${formatMoney(q.fee)} fee). Make an offer within ${P.lifeWeeks} weeks.`),
    error: null,
  };
}

/** respondToOffer: applies the chosen answer to a rival's offer (star poached, patent suit, buyout). */
export function respondToOffer(state: GameState, action: ActionOf<'respondToOffer'>, ctx: TickContext): ActionResult {
  return resolveOffer(state, action.offerId, action.choiceIndex, ctx);
}
