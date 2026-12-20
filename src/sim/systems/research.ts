// Pipeline step 3 — research (docs/specs/research.md §4): RP banks with a cap, research slots, spending
// with a minimum duration, breakthroughs, completion (incl. doctrine lock-out and moonshot rolls) and
// the compute requested by active moonshots. O(queue) per tick plus one O(staff) pass while researching.
import * as economyModule from '../economy';
import * as mathModule from '../math';
import * as modifiersModule from '../modifiers';
import * as researchModule from '../research';
import * as typesModule from '../types';
import type { Discipline, FeatureFlag, GameState, LogEntry, MoonshotRecord, ResearchState, System } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { computeHandoffRented, computeShortfallFrac } = economyModule;
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { COMPLETE_EPS, bankAfterWeek, breakthroughChance, laneProjects, moonshotChance, nodeCost, playerCacheOf, researchSlotCount, slotProjects, techIndex, victoryMoonshotKnobs } = researchModule;
const { DISCIPLINES } = typesModule;

function hasComputeFeature(features: readonly FeatureFlag[]): boolean {
  return features.includes('rentCompute') || features.includes('ownCompute');
}

function hasLane(lanes: Readonly<Record<Discipline, string | null>>): boolean {
  for (const d of DISCIPLINES) if (lanes[d] !== null) return true;
  return false;
}

function noLanes(): Record<Discipline, string | null> {
  return { hardware: null, software: null, networking: null, data: null, design: null };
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

  // 1. Bank RP; overflow above bankCapWeeks × rate is lost (M39 E3: not in a milestone claim's week).
  const banks = { ...r0.banks };
  const capFree = r0.capFreeTick === tick;
  let rpTotal = 0;
  for (const d of DISCIPLINES) {
    const rate = co.rpRate[d];
    rpTotal += rate;
    banks[d] = capFree ? banks[d] + rate : bankAfterWeek(banks[d], rate, B);
  }
  if (r0.queue.length === 0) {
    const idle = r0.active.length === 0 && r0.computeDemand === 0 && !hasLane(r0.lanes);
    return { ...state, research: idle ? { ...r0, banks } : { ...r0, banks, active: [], computeDemand: 0, lanes: noLanes() } };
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
  // M29 E1: a slot goes only to an item that can progress this week (research.ts slotProjects).
  const active = slotProjects(r, banks, slots, era, tick, ctx.data, B, ctx.diff, V);
  // M39 F2: overflow lanes for full banks of disciplines without a slot; they spend after the slots.
  const laned = laneProjects(r, banks, co.rpRate, active, era, tick, ctx.data, B);
  let lanes = laned.lanes;
  const running = laned.nodes.length > 0 ? active.concat(laned.nodes) : active;

  const designShare = rpTotal > 0 ? co.rpRate.design / rpTotal : 0;
  const shortfallFrac = computeShortfallFrac(co.compute);
  const progress = { ...r.progress };
  const logs: LogEntry[] = [];
  const finished = new Set<string>();
  let reputation = co.reputation;

  for (const node of running) {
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

    // 4. Breakthrough: exactly one draw per active project or lane (keeps the rng stream independent of who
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

  // A lane ends when its node completes (or a moonshot fails) or leaves the queue (doctrine siblings this week).
  if (finished.size > 0 && hasLane(lanes)) {
    for (const d of DISCIPLINES) {
      const id = lanes[d];
      if (id !== null && (finished.has(id) || !r.queue.includes(id))) lanes = { ...lanes, [d]: null };
    }
  }

  // 6. Compute requested by moonshots still running (from the compute era on), in slots or lanes.
  let computeDemand = 0;
  const stillActive: string[] = [];
  for (let i = 0; i < running.length; i++) {
    const node = running[i];
    if (!node || finished.has(node.id)) continue;
    if (i < active.length) stillActive.push(node.id);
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
    research: { ...r, banks, progress, active: stillActive, computeDemand, lanes },
    company,
  };
  return logs.length > 0 ? { ...next, log: state.log.concat(logs) } : next;
};
