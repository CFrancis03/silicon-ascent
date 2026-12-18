// Pipeline step 3 — research (docs/specs/research.md §4): RP banks with a cap, research slots, spending
// with a minimum duration, breakthroughs, completion (incl. doctrine lock-out and moonshot rolls) and
// the compute requested by active moonshots. O(queue) per tick plus one O(staff) pass while researching.
import * as economyModule from '../economy';
import * as mathModule from '../math';
import * as modifiersModule from '../modifiers';
import * as researchModule from '../research';
import * as typesModule from '../types';
import type { Discipline, FeatureFlag, GameState, LogEntry, MoonshotRecord, ResearchState, System, TechNode } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { computeHandoffRented, computeShortfallFrac } = economyModule;
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { COMPLETE_EPS, breakthroughChance, isStartable, moonshotChance, nodeCost, playerCacheOf, researchSlotCount, techIndex, victoryMoonshotKnobs } = researchModule;
const { DISCIPLINES } = typesModule;

function hasComputeFeature(features: readonly FeatureFlag[]): boolean {
  return features.includes('rentCompute') || features.includes('ownCompute');
}

function zeroByDiscipline(): Record<Discipline, number> {
  return { hardware: 0, software: 0, networking: 0, data: 0, design: 0 };
}

export const researchSystem: System = (state, ctx) => {
  const B = ctx.balance.research;
  const E = ctx.balance.economy;
  const V = victoryMoonshotKnobs(state, ctx.balance);
  const r0 = state.research;
  const co = state.company;
  const era = state.world.era;
  const tick = state.tick;

  // 1. Bank RP; overflow above bankCapWeeks × rate is lost.
  const banks = { ...r0.banks };
  let rpTotal = 0;
  for (const d of DISCIPLINES) {
    const rate = co.rpRate[d];
    rpTotal += rate;
    banks[d] = Math.min(banks[d] + rate, B.bankCapWeeks * Math.max(rate, B.bankCapFloor));
  }
  if (r0.queue.length === 0) {
    const idle = r0.active.length === 0 && r0.computeDemand === 0;
    return { ...state, research: idle ? { ...r0, banks } : { ...r0, banks, active: [], computeDemand: 0 } };
  }

  const index = techIndex(ctx.data);
  let r: ResearchState = { ...r0, banks };

  // 2. Slots and active projects (staff pass: researcher count and stars per discipline).
  let researchers = 0;
  const stars = zeroByDiscipline();
  for (const e of co.staff) {
    if (e.role !== 'researcher') continue;
    researchers += 1;
    if (e.assignment.kind === 'research' && e.skill >= B.btStarSkill) stars[e.assignment.discipline] += 1;
  }
  const slots = researchSlotCount(researchers, r.modifiers, B);
  const active: TechNode[] = [];
  // M29 E1: a slot goes only to an item that can progress this week: startable (era, prerequisites, doctrine,
  // cooldown) and with RP banked in its discipline, or already paid for (it completes). A 0-RP item with an empty
  // bank waits without holding a slot.
  for (const id of r.queue) {
    if (active.length >= slots) break;
    const node = index.byId.get(id);
    if (!node || !isStartable(node, r, era, tick, B)) continue;
    if (banks[node.discipline] > 0 || (r.progress[id] ?? 0) >= nodeCost(node, r, era, B, ctx.diff, V) * (1 - COMPLETE_EPS)) active.push(node);
  }

  const designShare = rpTotal > 0 ? co.rpRate.design / rpTotal : 0;
  const shortfallFrac = computeShortfallFrac(co.compute);
  const progress = { ...r.progress };
  const logs: LogEntry[] = [];
  const finished = new Set<string>();
  let reputation = co.reputation;

  for (const node of active) {
    const d = node.discipline;
    const cost = nodeCost(node, r, era, B, ctx.diff, V);
    const isMoonshot = node.type === 'moonshot';

    // 3. Spend (discipline pays 100%; at most cost/minWeeks per week). Moonshots from the compute era
    // are throttled by the compute shortfall.
    const done = progress[node.id] ?? 0;
    const computeMult = isMoonshot && era >= E.computeEraGate ? 1 - shortfallFrac : 1;
    const spend = Math.max(0, Math.min(banks[d], cost - done, cost / B.minWeeks)) * computeMult;
    banks[d] -= spend;
    let p = done + spend;

    // 4. Breakthrough: exactly one draw per active project (keeps the rng stream independent of who
    // can hit). Only a project that actually received RP this week, from a discipline producing RP,
    // can hit; a compute-starved moonshot's chance scales with the compute it got.
    const pHit =
      co.rpRate[d] > 0 && spend > 0 ? breakthroughChance(stars[d], designShare, r.modifiers, B) * computeMult : 0;
    if (ctx.rng.chance(pHit)) {
      p += B.btProgress * cost * (isMoonshot ? B.btMoonshotFrac : 1);
      r = { ...r, lastBreakthrough: { nodeId: node.id, tick } };
      logs.push({ tick, kind: 'good', text: `Eureka! A breakthrough speeds up ${node.name}.` });
    }
    progress[node.id] = p;
    if (p < cost * (1 - COMPLETE_EPS)) continue;

    // 5. Completion.
    if (isMoonshot && node.moonshot) {
      const m = node.moonshot;
      const prev: MoonshotRecord = r.moonshots[node.id] ?? { attempts: 0, cooldownUntil: 0, completed: false };
      const success = ctx.rng.chance(moonshotChance(node, r, V));
      if (!success) {
        progress[node.id] = cost * m.failure.keepFrac;
        r = {
          ...r,
          moonshots: { ...r.moonshots, [node.id]: { attempts: prev.attempts + 1, cooldownUntil: tick + m.failure.cooldownWeeks, completed: false } },
        };
        reputation = {
          ...reputation,
          investor: clamp(reputation.investor - m.failure.investorRepHit, 0, E.scaleMax),
          consumer: clamp(reputation.consumer - m.failure.consumerRepHit, 0, E.scaleMax),
        };
        finished.add(node.id);
        logs.push({ tick, kind: 'bad', text: `Moonshot ${node.name} failed. The team can retry in ${m.failure.cooldownWeeks} weeks.` });
        continue;
      }
      // A victory moonshot a rival achieved first no longer wins the game (rivals.md §3.4 lever).
      const beaten = m.victory !== null && state.rivals.some((x) => x.owned[node.id] !== undefined);
      r = {
        ...r,
        moonshots: { ...r.moonshots, [node.id]: { attempts: prev.attempts + 1, cooldownUntil: prev.cooldownUntil, completed: true } },
        victoryMoonshot: beaten ? r.victoryMoonshot : (m.victory ?? r.victoryMoonshot),
      };
      logs.push({
        tick,
        kind: 'good',
        text: beaten ? `Moonshot achieved: ${node.name}, but a rival got there first.` : `Moonshot achieved: ${node.name}!`,
      });
    }

    delete progress[node.id];
    finished.add(node.id);
    let queue = r.queue.filter((id) => id !== node.id);
    let locked = r.locked;
    let doctrines = r.doctrines;
    if (node.type === 'doctrine' && node.doctrineGroup !== null) {
      const group = node.doctrineGroup;
      const siblings = (index.groupOptions.get(group) ?? []).filter((id) => id !== node.id);
      doctrines = { ...doctrines, [group]: node.id };
      locked = { ...locked };
      for (const sib of siblings) {
        locked[sib] = group;
        delete progress[sib];
      }
      queue = queue.filter((id) => !siblings.includes(id));
      logs.push({ tick, kind: 'info', text: `Doctrine adopted: ${node.name}. Its alternatives are now locked.` });
    } else if (!isMoonshot) {
      logs.push({ tick, kind: 'good', text: `Research complete: ${node.name}.` });
    }
    r = {
      ...r,
      owned: { ...r.owned, [node.id]: tick },
      purchasedCount: r.purchasedCount + (node.starting ? 0 : 1),
      queue,
      locked,
      doctrines,
    };
    // Effects apply at once (they can change costs for the projects after this one in the same tick).
    const cache = playerCacheOf(state, ctx.data, r.owned);
    r = { ...r, modifiers: cache.modifiers, unlocked: cache.unlocked };
  }

  // 6. Compute requested by moonshots still running (from the compute era on).
  let computeDemand = 0;
  const stillActive: string[] = [];
  for (const node of active) {
    if (finished.has(node.id)) continue;
    stillActive.push(node.id);
    if (node.moonshot && era >= E.computeEraGate) {
      computeDemand += node.moonshot.computePerWeek * co.unitSize * modOf(r.modifiers, 'computeNeed');
    }
  }

  // A1 handoff (held-fixes.md, M29 D1): on the tick the first compute feature unlocks, the compute bought for you
  // becomes rented units worth the same weekly money (economy.computeHandoffRented), so what was served keeps its
  // compute and the bill does not jump.
  let company = reputation === co.reputation ? co : { ...co, reputation };
  const c0 = co.compute;
  if ((c0.bundled > 0 || c0.demand > 0) && hasComputeFeature(r.unlocked.features) && !hasComputeFeature(r0.unlocked.features)) {
    company = { ...company, compute: { ...c0, rented: Math.max(c0.rented, computeHandoffRented(c0, E)), bundled: 0 } };
  }
  const next: GameState = {
    ...state,
    research: { ...r, banks, progress, active: stillActive, computeDemand },
    company,
  };
  return logs.length > 0 ? { ...next, log: state.log.concat(logs) } : next;
};
