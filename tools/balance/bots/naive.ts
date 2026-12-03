// Naive bot: "research everything it can, hire max". Every week it hires every candidate it can pay the fee
// for (at their asking salary) until the office is full, moves to a bigger office whenever it is full, and
// keeps the research queue stuffed with every available node, cheapest first (doctrines included, whichever
// option comes up first). No runway discipline at all. The GAME_DESIGN floor: it must lose ≥ 80% on Hard.
import { DISCIPLINES, nodeStatuses, officeInfo, researchCost } from '../../../src/sim';
import type { Action, Candidate, Discipline, GameState, TickContext } from '../../../src/sim';
import { askingSalary, hireFeeAtAsk, neediestDiscipline, officeHasRoom, researchHeadcount, tryAction } from './common';
import type { Bot, BotDef } from './types';

const EVEN_WEIGHTS: Record<Discipline, number> = { hardware: 1, software: 1, networking: 1, data: 1, design: 1 };

function bySkillDesc(a: Candidate, b: Candidate): number {
  return b.skill - a.skill || (a.id < b.id ? -1 : 1);
}

export function createNaiveBot(): Bot {
  /** Research signature at which the last fill found nothing to add (skip until research/era changes). */
  let stuckSignature: string | null = null;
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
      return out;
    },
  };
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
  description: 'Hires every affordable candidate, upgrades the office when full, queues every available node cheapest-first.',
  create: createNaiveBot,
};
