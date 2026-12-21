// Random bot (docs/specs/bots.md §5): each week takes n ~ U{0,1,2} actions. For each one it shuffles ACTION_TYPES,
// drops types over their frequency cap, and keeps the first type whose generator yields an action the sim accepts
// within 4 tries, so the choice is uniform over the types that have a valid instance this week. Parameters are
// uniform within valid ranges. A pending M5 event is resolved with p 0.5 per week, uniformly over its choices.
// No memory beyond the caps, never reads outcomes. The GAME_DESIGN floor: it must lose ≥ 95% on Hard.
import {
  ACTION_TYPES,
  CHANNELS,
  DISCIPLINES,
  ROLES,
  ROUND_IDS,
  creditLimit,
  designOptions,
  hireQuote,
  nodeStatuses,
  pendingEvent,
  pendingOffers,
} from '../../../src/sim';
import type { Action, ActionType, Assignment, BusinessModel, DevMode, GameState, ProductDesign, Rng, TickContext } from '../../../src/sim';
import { askingSalary, nonFounders, tryAction } from './common';
import { eventDef } from './events';
import { hasAction, looseAction, pendingEventOf } from './m5';
import type { Bot, BotDef } from './types';

type Generator = (state: GameState, ctx: TickContext, rng: Rng) => Action | null;

const MAX_ACTIONS_PER_WEEK = 2;
const TRIES_PER_ACTION = 4;
const OFFER_RANGE: readonly [number, number] = [0.8, 1.3];
const SALARY_CHANGE_RANGE: readonly [number, number] = [0.8, 1.25];
const PRICE_RANGE: readonly [number, number] = [0.3, 3];
const MAX_COMPUTE_UNITS = 4;
const DEV_MODES: readonly DevMode[] = ['rush', 'normal', 'polish'];
const EVENT_RESOLVE_CHANCE = 0.5;

/** Sliding-window caps (§5): at most one action of the type per this many weeks. */
export const RANDOM_CAPS: Readonly<Partial<Record<ActionType, number>>> = {
  fire: 13,
  setCrunch: 8,
  moveOffice: 52,
  designProduct: 13,
  newVersion: 13,
  retireProduct: 26,
  requestTermSheet: 26,
  takeLoan: 26,
  ipo: 52,
  acquireRival: 52,
  buyStartup: 52,
  poachFromRival: 52,
  buyback: 13,
  solicitBuyout: 260,
};

/**
 * Action types the bot does not draw yet. `assignMany` (M10) is held out so adding it to ACTION_TYPES leaves the
 * random bot's draws (and the balance fingerprint) unchanged; drop it from this list when the bots are
 * re-baselined on assignMany. The M27 §1 actions (stakes, milestone claims) are held out the same way: the spec
 * leaves the random and naive bots unaffected (midlate-game.md §5).
 */
export const RANDOM_EXCLUDED: ReadonlySet<ActionType> = new Set<ActionType>(['assignMany', 'buyStake', 'sellStake', 'claimMilestone', 'setStaffPolicy', 'retire', 'setInvestorRelations', 'startRecruitingDrive', 'fundMoonshot', 'setMilk', 'remaster']);
const RANDOM_TYPES: readonly ActionType[] = ACTION_TYPES.filter((t) => !RANDOM_EXCLUDED.has(t));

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

function liveProducts(state: GameState) {
  return state.products.filter((p) => p.stage !== 'retired' && p.stage !== 'development');
}

/** A uniformly random design among available categories (components uniform per slot, §5 parameter ranges). */
function randomDesign(state: GameState, ctx: TickContext, rng: Rng, categoryId?: string): ProductDesign | null {
  const all = designOptions(state, ctx).filter((o) => o.available && (categoryId === undefined || o.id === categoryId));
  if (all.length === 0) return null;
  const opts = rng.pick(all);
  const componentIds: string[] = [];
  for (const slot of opts.slots) {
    if (slot.components.length === 0) {
      if (slot.required) return null;
      continue;
    }
    if (!slot.required && rng.chance(0.5)) continue;
    componentIds.push(rng.pick(slot.components).id);
  }
  const segs = opts.segments.filter((s) => s.targetable && s.buysCategory);
  const models = opts.businessModels.filter((m) => m.unlocked).map((m) => m.model);
  if (segs.length === 0 || models.length === 0) return null;
  let platformId: string | null = null;
  if (opts.platforms !== null) {
    if (opts.platforms.length === 0) return null;
    platformId = rng.pick(opts.platforms).id;
  }
  const model: BusinessModel = rng.pick(models);
  return {
    name: `${opts.name} ${state.nextId}`,
    categoryId: opts.id,
    componentIds,
    qualityTarget: Math.round(between(rng, [10, 100])),
    price: Math.max(0.01, Math.round(opts.refPrice * between(rng, PRICE_RANGE) * 100) / 100),
    businessModel: model,
    targetSegmentId: rng.pick(segs).id,
    marketingBudget: Math.round(between(rng, [0, 0.02 * Math.max(0, state.company.cash)])),
    platformId,
    devMode: rng.pick(DEV_MODES),
  };
}

/** One generator per ACTION_TYPES entry (a test asserts full coverage). */
export const RANDOM_GENERATORS: Readonly<Record<ActionType, Generator>> = {
  noop: () => ({ type: 'noop' }),
  setCompanyName: (_s, _c, rng) => ({ type: 'setCompanyName', name: `Random Co ${rng.int(1, 999)}` }),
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
  assignMany: (state, _ctx, rng) => {
    const staff = nonFounders(state);
    if (staff.length === 0) return null;
    const ids = staff.filter(() => rng.chance(0.5)).map((e) => e.id);
    return ids.length === 0 ? null : { type: 'assignMany', employeeIds: ids, assignment: randomAssignment(state, rng) };
  },
  setDebtPaydown: (_state, ctx, rng) => ({
    type: 'setDebtPaydown',
    frac: Math.round(rng.next() * ctx.balance.economy.maxPaydownFrac * 100) / 100,
  }),
  moveOffice: (state, _ctx, rng) => ({ type: 'moveOffice', tier: state.company.officeTier + (rng.chance(0.5) ? 1 : -1) }),
  buyCompute: (_state, _ctx, rng) => ({ type: 'buyCompute', units: rng.int(1, MAX_COMPUTE_UNITS) }),
  setRentedCompute: (_state, _ctx, rng) => ({ type: 'setRentedCompute', units: rng.int(0, MAX_COMPUTE_UNITS) }),
  setContract: (state, _ctx, rng) => {
    const channel = rng.pick(CHANNELS);
    const c = state.market.capacity[channel];
    return { type: 'setContract', channel, target: Math.round(c.limit * rng.next()) };
  },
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
  designProduct: (state, ctx, rng) => {
    const design = randomDesign(state, ctx, rng);
    return design ? { type: 'designProduct', design } : null;
  },
  editDesign: (state, ctx, rng) => {
    const dev = state.products.filter((p) => p.stage === 'development');
    if (dev.length === 0) return null;
    const p = rng.pick(dev);
    const opts = designOptions(state, ctx).find((o) => o.id === p.categoryId);
    if (!opts) return null;
    return rng.chance(0.5)
      ? { type: 'editDesign', productId: p.id, design: { price: Math.max(0.01, opts.refPrice * between(rng, PRICE_RANGE)) } }
      : { type: 'editDesign', productId: p.id, design: { qualityTarget: Math.round(between(rng, [10, 100])) } };
  },
  setDevMode: (state, _ctx, rng) => {
    const ps = state.products.filter((p) => p.stage === 'development' || p.update !== null);
    return ps.length === 0 ? null : { type: 'setDevMode', productId: rng.pick(ps).id, mode: rng.pick(DEV_MODES) };
  },
  setPrice: (state, ctx, rng) => {
    const live = liveProducts(state).filter((p) => p.businessModel !== 'ads');
    if (live.length === 0) return null;
    const p = rng.pick(live);
    const ref = designOptions(state, ctx).find((o) => o.id === p.categoryId)?.refPrice ?? p.price;
    return { type: 'setPrice', productId: p.id, price: Math.max(0.01, ref * between(rng, PRICE_RANGE)) };
  },
  setMarketing: (state, _ctx, rng) => {
    const ps = state.products.filter((p) => p.stage !== 'retired');
    if (ps.length === 0) return null;
    return { type: 'setMarketing', productId: rng.pick(ps).id, budget: Math.round(between(rng, [0, 0.02 * Math.max(0, state.company.cash)])) };
  },
  releaseUpdate: (state, _ctx, rng) => {
    const live = liveProducts(state).filter((p) => p.update === null);
    return live.length === 0 ? null : { type: 'releaseUpdate', productId: rng.pick(live).id };
  },
  newVersion: (state, ctx, rng) => {
    const live = liveProducts(state);
    if (live.length === 0) return null;
    const p = rng.pick(live);
    const design = randomDesign(state, ctx, rng, p.categoryId);
    return design ? { type: 'newVersion', productId: p.id, design } : null;
  },
  portProduct: (state, ctx, rng) => {
    const hosted = liveProducts(state).filter((p) => p.platformId !== null);
    if (hosted.length === 0) return null;
    const p = rng.pick(hosted);
    const hosts = designOptions(state, ctx).find((o) => o.id === p.categoryId)?.platforms ?? [];
    const others = hosts.filter((h) => h.id !== p.platformId);
    return others.length === 0 ? null : { type: 'portProduct', productId: p.id, platformId: rng.pick(others).id };
  },
  retireProduct: (state, _ctx, rng) => {
    const ps = state.products.filter((p) => p.stage !== 'retired');
    return ps.length === 0 ? null : { type: 'retireProduct', productId: rng.pick(ps).id };
  },
  poachFromRival: (state, _ctx, rng) => {
    const rivals = state.rivals.filter((r) => r.status === 'active');
    return rivals.length === 0 ? null : { type: 'poachFromRival', rivalId: rng.pick(rivals).id, role: rng.pick(ROLES) };
  },
  respondToOffer: (state, ctx, rng) => {
    const offers = pendingOffers(state, ctx);
    if (offers.length === 0) return null;
    const o = rng.pick(offers);
    const ok = o.choices.map((c, i) => (c.available ? i : -1)).filter((i) => i >= 0);
    return ok.length === 0 ? null : { type: 'respondToOffer', offerId: o.id, choiceIndex: rng.pick(ok) };
  },
  resolveEvent: (state, ctx, rng) => {
    const p = pendingEvent(state, ctx);
    const ok = p ? p.choices.filter((c) => c.available).map((c) => c.index) : [];
    return ok.length === 0 ? null : { type: 'resolveEvent', choiceIndex: rng.pick(ok) };
  },
  requestTermSheet: (state, _ctx, rng) => {
    const from = ROUND_IDS.indexOf(state.finance.stage as (typeof ROUND_IDS)[number]) + 1;
    const later = ROUND_IDS.slice(state.finance.stage === 'bootstrap' ? 0 : Math.max(0, from));
    return later.length === 0 ? null : { type: 'requestTermSheet', roundId: rng.pick(later) };
  },
  acceptTermSheet: (state, _ctx, rng) => {
    const t = state.finance.termSheet;
    return t === null ? null : { type: 'acceptTermSheet', amount: between(rng, [t.minRaise, t.maxRaise]) };
  },
  declineTermSheet: (state) => (state.finance.termSheet === null ? null : { type: 'declineTermSheet' }),
  ipo: (_state, ctx, rng) => {
    const I = ctx.balance.finance.ipo;
    return { type: 'ipo', floatFrac: between(rng, [I.floatMin, I.floatMax]) };
  },
  takeLoan: (state, ctx, rng) => {
    const limit = creditLimit(state, ctx.balance);
    if (!(limit > 0)) return null;
    return { type: 'takeLoan', amount: Math.floor(rng.next() * limit), termWeeks: rng.pick(ctx.balance.finance.loans.terms) };
  },
  repayLoan: (state, _ctx, rng) => {
    const loans = state.finance.loans;
    if (loans.length === 0) return null;
    const l = rng.pick(loans);
    return { type: 'repayLoan', loanId: l.id, amount: Math.floor(rng.next() * l.principal) };
  },
  buyback: (state, _ctx, rng) => (state.finance.public === null ? null : { type: 'buyback', amount: Math.floor(rng.next() * 0.05 * Math.max(0, state.company.cash)) }),
  acquireRival: (state, _ctx, rng) => {
    const rivals = state.rivals.filter((r) => r.status === 'active');
    return rivals.length === 0 ? null : { type: 'acquireRival', rivalId: rng.pick(rivals).id, payment: rng.chance(0.5) ? 'cash' : 'stock' };
  },
  buyStartup: (state, _ctx, rng) => {
    const deals = state.finance.startupDeals;
    return deals.length === 0 ? null : { type: 'buyStartup', dealId: rng.pick(deals).id };
  },
  endIntegration: (state, _ctx, rng) => {
    const ints = state.finance.integrations;
    return ints.length === 0 ? null : { type: 'endIntegration', integrationId: rng.pick(ints).id };
  },
  solicitBuyout: () => ({ type: 'solicitBuyout' }),
  acceptBuyout: (state) => (state.finance.buyoutOffer === null ? null : { type: 'acceptBuyout' }),
  // Bots never retire (held-fixes.md C12).
  retire: () => null,
  // M30 L3: held out of the draws (RANDOM_EXCLUDED); a random budget when public.
  setInvestorRelations: (state, ctx, rng) =>
    state.finance.public === null ? null : { type: 'setInvestorRelations', weekly: Math.floor(rng.next() * ctx.balance.finance.investorRelations.maxRevenueFrac * state.finance.revenueEma) },
  buyStake: (state, ctx, rng) => {
    const rivals = state.rivals.filter((r) => r.status === 'active');
    return rivals.length === 0 ? null : { type: 'buyStake', rivalId: rng.pick(rivals).id, frac: ctx.balance.finance.mna.stakes.step };
  },
  sellStake: (state, _ctx, rng) => {
    const stakes = state.finance.stakes;
    return stakes.length === 0 ? null : { type: 'sellStake', rivalId: rng.pick(stakes).rivalId };
  },
  claimMilestone: (state, ctx, rng) => {
    const M = ctx.balance.victory.milestones;
    const paths = (['marketCap', 'dominance', 'moonshot', 'legacy'] as const).filter((p) => state.victory.milestones.status[p].includes('met'));
    if (paths.length === 0) return null;
    const path = rng.pick(paths);
    return { type: 'claimMilestone', path, era: M.fromEra + state.victory.milestones.status[path].indexOf('met') };
  },
  // M28 A5: held out of RANDOM_TYPES (bots don't use the standing policies).
  setStaffPolicy: (_s, ctx, rng) => {
    const P = ctx.balance.economy.policies;
    return { type: 'setStaffPolicy', payFloor: rng.chance(0.5) ? null : between(rng, [P.payFloorMin, P.payFloorMax]), rehire: rng.chance(0.5) };
  },
  setContractResearch: (state, _ctx, rng) => ({
    type: 'setContractResearch',
    budget: Math.round(0.01 * Math.max(0, state.company.cash) * rng.next()),
    discipline: rng.pick(DISCIPLINES),
  }),
  // M39 E2 / F1: held out of RANDOM_TYPES (bots don't use drives or grants in this chunk).
  startRecruitingDrive: (_s, _ctx, rng) => ({ type: 'startRecruitingDrive', kind: rng.chance(0.5) ? 'stars' : 'bootcamp' }),
  fundMoonshot: (state, _ctx, rng) => {
    const queued = state.research.queue;
    return queued.length === 0 ? null : { type: 'fundMoonshot', nodeId: rng.pick(queued), amount: Math.round(0.01 * Math.max(0, state.company.cash) * rng.next()) };
  },
  // M39 B3: held out of RANDOM_TYPES (bots don't milk or remaster in this chunk).
  setMilk: (state, _ctx, rng) => {
    const live = state.products.filter((p) => p.stage !== 'retired' && p.stage !== 'development');
    return live.length === 0 ? null : { type: 'setMilk', productId: rng.pick(live).id, on: rng.chance(0.5) };
  },
  remaster: (state, _ctx, rng) => {
    const live = state.products.filter((p) => p.stage !== 'retired' && p.stage !== 'development');
    return live.length === 0 ? null : { type: 'remaster', productId: rng.pick(live).id, componentIds: [...rng.pick(live).componentIds] };
  },
};

/** Shuffled copy (Fisher–Yates on the bot RNG). */
function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

export function createRandomBot(): Bot {
  /** Last tick each capped type was taken. */
  const lastTaken = new Map<string, number>();
  return {
    id: 'random',
    name: 'Random',
    act(state, ctx, rng) {
      const out: Action[] = [];
      let s = state;
      const accept = (action: Action): boolean => {
        const next = tryAction(s, ctx, action);
        if (next === null) return false;
        out.push(action);
        s = next;
        return true;
      };
      // Pending M5 event: resolve with p 0.5, uniformly over its choices (the sim validates `requires`).
      const pending = pendingEventOf(s);
      if (pending && hasAction('resolveEvent') && rng.chance(EVENT_RESOLVE_CHANCE)) {
        const n = eventDef(ctx, pending.eventId)?.choices.length ?? 0;
        if (n > 0) accept(looseAction('resolveEvent', { choiceIndex: rng.int(0, n - 1) }));
      }
      const n = rng.int(0, MAX_ACTIONS_PER_WEEK);
      for (let i = 0; i < n && s.status === 'running'; i++) {
        for (const type of shuffled(RANDOM_TYPES, rng)) {
          const cap = RANDOM_CAPS[type];
          if (cap !== undefined && s.tick - (lastTaken.get(type) ?? Number.NEGATIVE_INFINITY) < cap) continue;
          const gen = RANDOM_GENERATORS[type];
          let done = false;
          for (let attempt = 0; attempt < TRIES_PER_ACTION && !done; attempt++) {
            const action = gen(s, ctx, rng);
            if (action === null) break;
            done = accept(action);
          }
          if (done) {
            if (cap !== undefined) lastTaken.set(type, s.tick);
            break;
          }
        }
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
  description: 'Each week takes 0–2 random valid actions, uniform over the action types that have a valid instance (with frequency caps).',
  create: createRandomBot,
};
