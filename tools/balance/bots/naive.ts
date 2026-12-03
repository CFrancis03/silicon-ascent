// Naive bot (docs/specs/bots.md §5): "research everything it can, hire max". Every week it hires every candidate
// it can pay the fee for (at their asking salary, best skill first) until the office is full, moves to a bigger
// office whenever it is full, and keeps the research queue stuffed with every available node, cheapest first
// (doctrines and moonshots included, whichever option comes up first). Products use fixed defaults with no search:
// one per newly available category (newest component per required slot, quality 80, ref price, first unlocked
// model, the segment with the largest weekly spend), marketing 0.05 × sovRef × pool, updates at freshness < 0.3,
// never retires, engineers spread evenly over products in development. Finance: requests every eligible round and
// takes maxRaise, IPOs at max float as soon as it can, takes the maximum loan only when cash < 0, always picks
// event choice 0. No runway discipline at all. The GAME_DESIGN floor: it must lose ≥ 80% on Hard.
import {
  DISCIPLINES,
  ROUND_IDS,
  creditLimit,
  designOptions,
  nodeStatuses,
  officeInfo,
  pendingOffers,
  researchCost,
} from '../../../src/sim';
import type { Action, Candidate, CategoryDesignOptions, Discipline, GameState, ProductDesign, TickContext } from '../../../src/sim';
import { askingSalary, hireFeeAtAsk, neediestDiscipline, officeHasRoom, researchHeadcount, tryAction } from './common';
import { hasAction, looseAction, pendingEventOf } from './m5';
import type { Bot, BotDef } from './types';

const EVEN_WEIGHTS: Record<Discipline, number> = { hardware: 1, software: 1, networking: 1, data: 1, design: 1 };
const NAIVE_QUALITY = 80;
const NAIVE_SOV = 0.05;
const NAIVE_UPDATE_FRESHNESS = 0.3;

function bySkillDesc(a: Candidate, b: Candidate): number {
  return b.skill - a.skill || (a.id < b.id ? -1 : 1);
}

/** The fixed default design for a category (null if a required slot has no component or no segment/model/host). */
function defaultDesign(state: GameState, opts: CategoryDesignOptions): ProductDesign | null {
  const componentIds: string[] = [];
  for (const slot of opts.slots) {
    if (!slot.required) continue;
    const newest = [...slot.components].sort((a, b) => b.era - a.era || (a.id < b.id ? -1 : 1))[0];
    if (!newest) return null;
    componentIds.push(newest.id);
  }
  const seg = opts.segments.filter((x) => x.targetable && x.buysCategory).sort((a, b) => b.weeklySpend - a.weeklySpend || (a.id < b.id ? -1 : 1))[0];
  const model = opts.businessModels.find((m) => m.unlocked)?.model;
  if (!seg || !model) return null;
  let platformId: string | null = null;
  if (opts.platforms !== null) {
    const host = opts.platforms[0];
    if (!host) return null;
    platformId = host.id;
  }
  return {
    name: `${opts.name} ${state.nextId}`,
    categoryId: opts.id,
    componentIds,
    qualityTarget: NAIVE_QUALITY,
    price: Math.max(0.01, opts.refPrice),
    businessModel: model,
    targetSegmentId: seg.id,
    marketingBudget: 0,
    platformId,
    devMode: 'normal',
  };
}

export function createNaiveBot(): Bot {
  /** Research signature at which the last fill found nothing to add (skip until research/era changes). */
  let stuckSignature: string | null = null;
  /** Categories it already tried to launch (one product per newly available category). */
  const seen = new Set<string>();
  return {
    id: 'naive',
    name: 'Naive',
    act(state, ctx) {
      const out: Action[] = [];
      let s = state;
      const push = (action: Action): boolean => {
        const next = tryAction(s, ctx, action);
        if (next === null) return false;
        out.push(action);
        s = next;
        return true;
      };

      // Office: always upgrade when full.
      const office = officeInfo(s, ctx.balance);
      if (office.headcount >= office.cap && office.up !== null && office.up.blockedReason === null) {
        push({ type: 'moveOffice', tier: office.up.tier });
      }

      // Hire max: everyone affordable, best first, at their asking salary.
      for (const cand of [...s.company.candidates].sort(bySkillDesc)) {
        if (!officeHasRoom(s, ctx)) break;
        if (s.company.cash < hireFeeAtAsk(s, cand, ctx)) continue;
        let assignment: { kind: 'research'; discipline: Discipline } | undefined;
        if (cand.role === 'researcher') {
          const d = neediestDiscipline(researchHeadcount(s), EVEN_WEIGHTS, DISCIPLINES);
          if (d !== null) assignment = { kind: 'research', discipline: d };
        }
        push({ type: 'hire', candidateId: cand.id, salary: askingSalary(cand), ...(assignment ? { assignment } : {}) });
      }

      // Research everything: fill the queue with every available node, cheapest first.
      const signature = `${s.world.era}|${Object.keys(s.research.owned).length}|${s.research.queue.join(',')}`;
      if (signature !== stuckSignature) {
        const before = out.length;
        queueEverything(s, ctx, push);
        stuckSignature = out.length === before ? signature : null;
      }

      // Products: one per newly available category (every 4 weeks), default marketing, updates, even engineers.
      if (s.tick % 4 === 0) {
        const tried = new Set(s.products.map((p) => p.categoryId));
        for (const opts of designOptions(s, ctx)) {
          if (!opts.available || tried.has(opts.id) || seen.has(opts.id)) continue;
          seen.add(opts.id);
          const design = defaultDesign(s, opts);
          if (design) push({ type: 'designProduct', design });
        }
      }
      const allOpts = s.products.length > 0 ? designOptions(s, ctx) : [];
      for (const p of s.products) {
        if (p.stage === 'retired') continue;
        const pool = allOpts.find((o) => o.id === p.categoryId)?.segments.find((x) => x.id === p.targetSegmentId)?.weeklySpend ?? 0;
        const budget = Math.round(NAIVE_SOV * ctx.balance.market.sovRef * pool);
        if (Math.abs(budget - p.marketingBudget) > 0.1 * Math.max(1, p.marketingBudget)) push({ type: 'setMarketing', productId: p.id, budget });
        if (p.stage !== 'development' && p.update === null && p.freshness < NAIVE_UPDATE_FRESHNESS) push({ type: 'releaseUpdate', productId: p.id });
      }
      spreadEngineers(s, push);

      // Finance: every eligible round at maxRaise, IPO at max float asap, max loan only when cash < 0.
      const f = s.finance;
      if (f.termSheet !== null) push({ type: 'acceptTermSheet', amount: f.termSheet.maxRaise });
      else if (f.stage !== 'public') {
        const from = f.stage === 'bootstrap' ? 0 : ROUND_IDS.indexOf(f.stage) + 1;
        for (const roundId of ROUND_IDS.slice(Math.max(0, from))) if (push({ type: 'requestTermSheet', roundId })) break;
        push({ type: 'ipo', floatFrac: ctx.balance.finance.ipo.floatMax });
      }
      if (s.company.cash < 0) {
        const limit = Math.floor(creditLimit(s, ctx.balance));
        const terms = ctx.balance.finance.loans.terms;
        if (limit > 0) push({ type: 'takeLoan', amount: limit, termWeeks: terms[terms.length - 1] ?? 156 });
      }

      // Events and offers: always choice 0.
      for (const o of pendingOffers(s, ctx)) push({ type: 'respondToOffer', offerId: o.id, choiceIndex: 0 });
      if (pendingEventOf(s) && hasAction('resolveEvent')) push(looseAction('resolveEvent', { choiceIndex: 0 }));
      return out;
    },
  };
}

/** Engineers not yet on a product are spread evenly over the products in development. */
function spreadEngineers(state: GameState, push: (a: Action) => boolean): void {
  const dev = state.products.filter((p) => p.stage === 'development');
  if (dev.length === 0) return;
  const count = new Map(dev.map((p) => [p.id, 0]));
  for (const e of state.company.staff) if (e.assignment.kind === 'product' && count.has(e.assignment.productId)) count.set(e.assignment.productId, (count.get(e.assignment.productId) ?? 0) + 1);
  for (const e of state.company.staff) {
    if (e.role !== 'engineer' || e.assignment.kind === 'product') continue;
    const target = [...count.entries()].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))[0];
    if (!target) return;
    if (push({ type: 'assign', employeeId: e.id, assignment: { kind: 'product', productId: target[0] } })) count.set(target[0], target[1] + 1);
  }
}

function queueEverything(state: GameState, ctx: TickContext, push: (a: Action) => boolean): void {
  const maxQueue = ctx.balance.research.maxQueue;
  if (state.research.queue.length >= maxQueue) return;
  const statuses = nodeStatuses(state, ctx.data, ctx.balance);
  const queued = new Set(state.research.queue);
  const options: { id: string; cost: number }[] = [];
  for (const id of Object.keys(statuses)) {
    if (statuses[id] !== 'available' || queued.has(id)) continue;
    options.push({ id, cost: researchCost(state, id, ctx.data, ctx.balance)?.total ?? Number.POSITIVE_INFINITY });
  }
  options.sort((a, b) => a.cost - b.cost || (a.id < b.id ? -1 : 1));
  let room = maxQueue - state.research.queue.length;
  for (const o of options) {
    if (room <= 0) break;
    if (push({ type: 'queueResearch', nodeId: o.id, index: null })) room -= 1;
  }
}

export const naiveBotDef: BotDef = {
  id: 'naive',
  name: 'Naive (research everything, hire max)',
  kind: 'baseline',
  status: 'ready',
  description:
    'Hires every affordable candidate, upgrades the office when full, queues every available node cheapest-first, ships one default product per category, raises every round at max.',
  create: createNaiveBot,
};
