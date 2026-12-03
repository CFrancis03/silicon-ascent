// Random bot: each week tries 0–2 random actions drawn uniformly by action type from what the game offers
// right now (hire/fire/salary/crunch/assign/debt/office/compute/research incl. doctrines), keeping only the
// ones `applyAction` accepts. The GAME_DESIGN floor: it must lose ≥ 95% on Hard.
import { DISCIPLINES, hireQuote, nodeStatuses } from '../../../src/sim';
import type { Action, ActionType, Assignment, GameState, Rng, TickContext } from '../../../src/sim';
import { askingSalary, nonFounders, tryAction } from './common';
import type { Bot, BotDef } from './types';

type Generator = (state: GameState, ctx: TickContext, rng: Rng) => Action | null;

const MAX_ACTIONS_PER_WEEK = 2;
const TRIES_PER_ACTION = 4;
/** Offer range relative to the quoted ask (below 1 may be refused; below minOfferFrac is invalid). */
const OFFER_RANGE: readonly [number, number] = [0.8, 1.3];
const SALARY_CHANGE_RANGE: readonly [number, number] = [0.8, 1.25];
const MAX_COMPUTE_UNITS = 4;

function between(rng: Rng, [lo, hi]: readonly [number, number]): number {
  return lo + (hi - lo) * rng.next();
}

function randomAssignment(state: GameState, rng: Rng): Assignment {
  const live = state.products.filter((p) => p.stage !== 'retired');
  const roll = rng.int(0, 2);
  if (roll === 0) return { kind: 'company' };
  if (roll === 1 && live.length > 0) return { kind: 'product', productId: rng.pick(live).id };
  return { kind: 'research', discipline: rng.pick(DISCIPLINES) };
}

/**
 * One generator per action type the random bot knows. New action types (products, finance, rivals…) get a
 * generator here when they land; until then the bot simply never picks them.
 */
export const RANDOM_GENERATORS: Partial<Record<ActionType, Generator>> = {
  hire: (state, ctx, rng) => {
    const cands = state.company.candidates;
    if (cands.length === 0) return null;
    const cand = rng.pick(cands);
    const salary = Math.max(
      Math.ceil(hireQuote(state, cand, askingSalary(cand), ctx.balance).minOffer),
      Math.round(askingSalary(cand) * between(rng, OFFER_RANGE)),
    );
    return { type: 'hire', candidateId: cand.id, salary };
  },
  fire: (state, _ctx, rng) => {
    const staff = nonFounders(state);
    return staff.length === 0 ? null : { type: 'fire', employeeId: rng.pick(staff).id };
  },
  setSalary: (state, _ctx, rng) => {
    const staff = nonFounders(state);
    if (staff.length === 0) return null;
    const e = rng.pick(staff);
    return { type: 'setSalary', employeeId: e.id, salary: Math.max(1, Math.round(e.salary * between(rng, SALARY_CHANGE_RANGE))) };
  },
  setCrunch: (_state, _ctx, rng) => ({ type: 'setCrunch', employeeIds: null, on: rng.chance(0.5) }),
  assign: (state, _ctx, rng) => {
    const staff = nonFounders(state);
    if (staff.length === 0) return null;
    return { type: 'assign', employeeId: rng.pick(staff).id, assignment: randomAssignment(state, rng) };
  },
  setDebtPaydown: (_state, ctx, rng) => ({
    type: 'setDebtPaydown',
    frac: Math.round(rng.next() * ctx.balance.economy.maxPaydownFrac * 100) / 100,
  }),
  moveOffice: (state, _ctx, rng) => ({ type: 'moveOffice', tier: state.company.officeTier + (rng.chance(0.5) ? 1 : -1) }),
  buyCompute: (_state, _ctx, rng) => ({ type: 'buyCompute', units: rng.int(1, MAX_COMPUTE_UNITS) }),
  setRentedCompute: (_state, _ctx, rng) => ({ type: 'setRentedCompute', units: rng.int(0, MAX_COMPUTE_UNITS) }),
  queueResearch: (state, ctx, rng) => {
    const statuses = nodeStatuses(state, ctx.data, ctx.balance);
    const queued = new Set(state.research.queue);
    const options = Object.keys(statuses).filter((id) => statuses[id] === 'available' && !queued.has(id));
    if (options.length === 0) return null;
    return { type: 'queueResearch', nodeId: rng.pick(options), index: rng.chance(0.5) ? null : 0 };
  },
  dequeueResearch: (state, _ctx, rng) => {
    const q = state.research.queue;
    return q.length === 0 ? null : { type: 'dequeueResearch', nodeId: rng.pick(q) };
  },
};

const GENERATOR_TYPES = Object.keys(RANDOM_GENERATORS) as ActionType[];

export function createRandomBot(): Bot {
  return {
    id: 'random',
    name: 'Random',
    act(state, ctx, rng) {
      const out: Action[] = [];
      let s = state;
      const n = rng.int(0, MAX_ACTIONS_PER_WEEK);
      for (let i = 0; i < n; i++) {
        for (let attempt = 0; attempt < TRIES_PER_ACTION; attempt++) {
          const gen = RANDOM_GENERATORS[rng.pick(GENERATOR_TYPES)];
          const action = gen ? gen(s, ctx, rng) : null;
          if (action === null) continue;
          const next = tryAction(s, ctx, action);
          if (next === null) continue;
          out.push(action);
          s = next;
          break;
        }
        if (s.status !== 'running') break;
      }
      return out;
    },
  };
}

export const randomBotDef: BotDef = {
  id: 'random',
  name: 'Random',
  kind: 'baseline',
  status: 'ready',
  description: 'Each week tries 0–2 random valid actions of a uniformly chosen type (hire, fire, pay, crunch, research…).',
  create: createRandomBot,
};
