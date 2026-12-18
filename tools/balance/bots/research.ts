// Research module (docs/specs/bots.md §2.1 step 4, §4 timing, §3.4 moonshot gating): keeps the queue
// `queueDepth` deep with the plan's targets in era order, times doctrines, gates the victory moonshot and points
// researchers at the disciplines the queue needs.
import {
  DISCIPLINES,
  contractResearchQuote,
  moonshotSuccessChance,
  nodeById,
  nodeStatus,
  nodeStatuses,
  pathToTarget,
  researchCost,
  researchQueue,
} from '../../../src/sim';
import type { Discipline, GameData, GameState, TechNode, TickContext } from '../../../src/sim';
import { ZERO_DISCIPLINES, neediestDiscipline, researchHeadcount } from './common';
import { annualRevenueOf, hasAction } from './m5';
import { money, tierOf } from './runtime';
import { CONDITIONAL_NODES, FRAMEWORK } from './policy';
import type { ResearchTarget } from './plan';
import type { Runtime } from './runtime';

/** Path options tried per target before giving up on it this week (bounds pathToTarget calls). */
const MAX_OPTIONS_TRIED = 3;

function isTargetDone(state: GameState, t: ResearchTarget): boolean {
  return t.options.some((id) => state.research.owned[id] !== undefined);
}

/**
 * Remaining RP per discipline over the queue (researcher focus), net of banked RP. The next few nodes count in full
 * and later ones at `FRAMEWORK.queueTailWeight`: one research slot works the queue head, so RP for a node 6 places
 * back just sits in a capped bank.
 */
export function queueNeeds(state: GameState, ctx: TickContext): Record<Discipline, number> {
  const out = ZERO_DISCIPLINES();
  let i = 0;
  for (const q of researchQueue(state, ctx.data, ctx.balance, ctx.diff)) {
    const w = i < FRAMEWORK.queueHeadNodes ? 1 : FRAMEWORK.queueTailWeight;
    out[q.discipline] += w * Math.max(0, q.cost - q.progress);
    i += 1;
  }
  for (const d of DISCIPLINES) out[d] = Math.max(out[d] > 0 ? 1e-3 : 0, out[d] - state.research.banks[d]);
  return out;
}

/** Revenue share of a category's live products (HW robotics condition). */
function categoryRevenueShare(state: GameState, categoryId: string): number {
  let cat = 0;
  let all = 0;
  for (const p of state.products) {
    if (p.stage === 'retired' || p.stage === 'development') continue;
    const r = p.last.revenue + p.last.feeRevenue;
    all += r;
    if (p.categoryId === categoryId) cat += r;
  }
  return all > 0 ? cat / all : 0;
}

/** Whether a moonshot target may be queued now (§3.1, §3.2 conditions; §3.4 ETA gate). */
function moonshotAllowed(rt: Runtime, t: ResearchTarget): boolean {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const id = t.options[0] ?? '';
  if (id === CONDITIONAL_NODES.hwRobotics) return categoryRevenueShare(s, 'robotics') >= 0.15;
  if (id === CONDITIONAL_NODES.plMesh) return (s.market.legacyShare.player ?? 0) >= 0.25;
  if (id !== rt.mem.moonshotTarget) return false;
  // ETA = remaining cost / (rpRate_d × (1 − shortfall)) ≤ ticksLeft − 104.
  const node = nodeById(ctx.data, id);
  if (!node) return false;
  const path = pathToTarget(s, id, ctx.data, ctx.balance, ctx.diff);
  if (!path.reachable) return false;
  const shortfall = s.company.compute.shortfall;
  // Researchers can be reassigned (researchModule moves them onto the moonshot), so the attainable rate is the
  // company's whole RP, not what the target's discipline gets today: with the current-discipline rate, an AI lab
  // whose researchers sat in data never queued Fusion (hardware) and never attempted a moonshot (M6 log).
  let total = 0;
  for (const d of DISCIPLINES) total += s.company.rpRate[d];
  const rate = total * (1 - Math.min(0.99, Math.max(0, shortfall)));
  const remaining = Math.max(0, path.totalCost - (s.research.progress[id] ?? 0));
  const ticksLeft = ctx.balance.time.endTick - s.tick;
  if (rate <= 0) return false;
  if (remaining / rate > ticksLeft - FRAMEWORK.moonshotSlackWeeks) return false;
  // Roll gate: near completion with a poor chance → wait for related nodes (only while time allows).
  const progress = s.research.progress[id] ?? 0;
  const chance = moonshotSuccessChance(s, id, ctx.data) ?? 1;
  if (progress >= 0.9 * path.totalCost && chance < FRAMEWORK.moonshotRollGate && s.tick < FRAMEWORK.moonshotLastTick) return false;
  return true;
}

/** §4: a doctrine is queued when its path costs ≤ 26 weeks of its discipline's RP, else retried every 26 weeks. */
function doctrineReady(rt: Runtime, t: ResearchTarget, pathCost: Record<Discipline, number>): boolean {
  const s = rt.turn.state;
  const id = t.options[0] ?? '';
  const retry = rt.mem.doctrineRetry[id] ?? Number.NEGATIVE_INFINITY;
  if (s.tick < retry) return false;
  let ok = true;
  for (const d of DISCIPLINES) {
    if (pathCost[d] <= 0) continue;
    const rate = Math.max(0, s.company.rpRate[d]);
    if (pathCost[d] > FRAMEWORK.doctrineRpWeeks * rate + s.research.banks[d]) ok = false;
  }
  if (!ok) rt.mem.doctrineRetry[id] = s.tick + FRAMEWORK.doctrineRetryWeeks;
  return ok;
}

/** Fills the queue up to `depth` with the next targets' paths (never an off-plan doctrine). */
export function fillQueue(rt: Runtime, depth: number): void {
  const ctx = rt.turn.ctx;
  const plan = rt.mem.plan;
  const planned = new Set(plan.doctrines);
  const era0 = rt.turn.state.world.era;
  for (const t of plan.targets) {
    let s = rt.turn.state;
    if (s.research.queue.length >= depth) return;
    if (isTargetDone(s, t)) continue;
    if (t.era > era0 + ctx.balance.research.maxEraAhead) return; // later eras: wait
    if (t.kind === 'moonshot' && !moonshotAllowed(rt, t)) continue;
    let tried = 0;
    for (const option of t.options) {
      if (tried >= MAX_OPTIONS_TRIED) break;
      tried += 1;
      const path = pathToTarget(s, option, ctx.data, ctx.balance, ctx.diff);
      if (!path.reachable) continue;
      // Never research a doctrine the plan didn't choose (it would lock out planned ones).
      const offPlan = path.nodes.some((id) => {
        const n = nodeById(ctx.data, id);
        return n?.type === 'doctrine' && !planned.has(id);
      });
      if (offPlan) continue;
      if (t.kind === 'doctrine' && !doctrineReady(rt, t, path.costByDiscipline)) break;
      let queuedAny = false;
      for (const id of path.nodes) {
        s = rt.turn.state;
        if (s.research.queue.length >= depth) return;
        if (s.research.queue.includes(id)) continue;
        const st = nodeStatus(s, id, ctx.data, ctx.balance);
        if (!st || st.reasons.some((r) => r.kind === 'eraGate' || r.kind === 'tooFarAhead' || r.kind === 'cooldown')) break;
        if (rt.turn.push({ type: 'queueResearch', nodeId: id, index: null })) queuedAny = true;
      }
      if (queuedAny || path.nodes.every((id) => rt.turn.state.research.queue.includes(id))) break;
    }
  }
}

/**
 * "No builder sits idle" (§2.1): once nothing on the plan is reachable (its next targets wait on a later era), keep
 * the researchers busy with available plain nodes, cheapest first after weighting by the plan's discipline mix.
 * Doctrines and moonshots are never filler; neither are nodes more than `fillerMaxEraLag` eras old, nor tech nodes
 * that lead to nothing this archetype can use (`fillerUsefulTechOnly`, `fillerUsefulSet`): every purchase raises the
 * cost of all later research (`1 + k·purchasedCount`), so an unusable unlock is a pure tax on the plan (M15).
 */
export function fillFiller(rt: Runtime, depth: number): void {
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  if (s.research.queue.length >= depth) return;
  const statuses = nodeStatuses(s, ctx.data, ctx.balance);
  const queued = new Set(s.research.queue);
  const w = rt.mem.plan.disciplineWeights;
  const useful = fillerUsefulSet(ctx.data, rt.mem.plan.archetypeId);
  const wmax = Math.max(1e-9, ...DISCIPLINES.map((d) => w[d]));
  const options: { id: string; score: number }[] = [];
  for (const id of Object.keys(statuses)) {
    if (statuses[id] !== 'available' || queued.has(id)) continue;
    const node = nodeById(ctx.data, id);
    if (!node || node.type === 'doctrine' || node.type === 'moonshot') continue;
    if (node.era < s.world.era - FRAMEWORK.fillerMaxEraLag) continue;
    if (FRAMEWORK.fillerUsefulTechOnly && !useful.has(id)) continue;
    const cost = researchCost(s, id, ctx.data, ctx.balance)?.total ?? Number.POSITIVE_INFINITY;
    options.push({ id, score: cost / (0.25 + w[node.discipline] / wmax) });
  }
  options.sort((a, b) => a.score - b.score || (a.id < b.id ? -1 : 1));
  for (const o of options) {
    if (rt.turn.state.research.queue.length >= depth) return;
    rt.turn.push({ type: 'queueResearch', nodeId: o.id, index: null });
  }
}

/** Archetype id → node ids worth buying as filler, cached per content object. */
const USEFUL_CACHE = new WeakMap<GameData, Map<string, ReadonlySet<string>>>();

/**
 * Node ids an archetype can use as filler: every non-tech node, every tech node that unlocks a component for one of
 * its categories, one of its categories, models or segments, a feature, or carries a modifier, plus every
 * prerequisite (all or any) of those. A leaf sidegrade for a category the archetype never sells is not in it.
 * Unknown archetype → every node.
 */
export function fillerUsefulSet(data: GameData, archetypeId: string): ReadonlySet<string> {
  let byArch = USEFUL_CACHE.get(data);
  if (!byArch) {
    byArch = new Map();
    USEFUL_CACHE.set(data, byArch);
  }
  const cached = byArch.get(archetypeId);
  if (cached) return cached;
  const a = data.archetypes.find((x) => x.id === archetypeId);
  const cats = new Set(a?.categories ?? []);
  const compCats = new Map(data.components.map((c) => [c.id, c.categories]));
  const direct = (n: TechNode): boolean =>
    !a ||
    n.type !== 'tech' ||
    n.effects.some(
      (e) =>
        (e.kind === 'unlockComponent' && (compCats.get(e.componentId) ?? []).some((c) => cats.has(c))) ||
        (e.kind === 'unlockCategory' && cats.has(e.categoryId)) ||
        (e.kind === 'unlockBusinessModel' && a.models.includes(e.model)) ||
        (e.kind === 'unlockSegment' && a.segments.includes(e.segmentId)) ||
        e.kind === 'unlockFeature' ||
        e.kind === 'modifier',
    );
  const byId = new Map(data.techTree.map((n) => [n.id, n]));
  const out = new Set<string>();
  const stack = data.techTree.filter(direct).map((n) => n.id);
  while (stack.length > 0) {
    const id = stack.pop() ?? '';
    if (out.has(id)) continue;
    out.add(id);
    const n = byId.get(id);
    if (n) for (const p of [...n.prereqs.all, ...n.prereqs.any]) if (!out.has(p)) stack.push(p);
  }
  byArch.set(archetypeId, out);
  return out;
}

/** Drops the victory moonshot from the queue while the roll gate says wait (§3.4). */
function gateMoonshot(rt: Runtime): void {
  const id = rt.mem.moonshotTarget;
  if (id === null) return;
  const s = rt.turn.state;
  if (!s.research.queue.includes(id)) return;
  const t: ResearchTarget = { kind: 'moonshot', ref: id, options: [id], era: 6 };
  if (!moonshotAllowed(rt, t)) rt.turn.push({ type: 'dequeueResearch', nodeId: id });
}

/** Step 4 of the weekly order. */
export function researchModule(rt: Runtime): void {
  const s0 = rt.turn.state;
  const ctx = rt.turn.ctx;
  const cycle = s0.tick % FRAMEWORK.cycleWeeks === 0;
  if (cycle) gateMoonshot(rt);
  const signature = `${s0.world.era}|${Object.keys(s0.research.owned).length}|${s0.research.queue.join(',')}`;
  if (
    s0.research.queue.length < FRAMEWORK.queueDepth &&
    signature !== rt.mem.stuckSignature &&
    (s0.research.queue.length === 0 || cycle)
  ) {
    rt.mem.lastPlanTick = s0.tick;
    const before = rt.turn.out.length;
    fillQueue(rt, FRAMEWORK.queueDepth);
    if (rt.turn.out.length === before && rt.turn.state.research.queue.length === 0) fillFiller(rt, FRAMEWORK.fillerDepth);
    rt.mem.stuckSignature = rt.turn.out.length === before ? signature : null;
  }
  // While the victory moonshot is queued, every cycle move researchers onto its discipline from disciplines whose
  // queued need per head is under a tenth of the moonshot's.
  const target = rt.mem.moonshotTarget;
  const targetNode = target !== null && s0.research.queue.includes(target) ? nodeById(ctx.data, target) : null;
  if (cycle && targetNode) {
    const s = rt.turn.state;
    const needs = queueNeeds(s, ctx);
    const heads = researchHeadcount(s);
    const d0 = targetNode.discipline;
    const per = (d: Discipline): number => needs[d] / Math.max(1, heads[d]);
    let moved = 0;
    for (const e of s.company.staff) {
      if (moved >= FRAMEWORK.moonshotMovesPerCycle) break;
      if (e.role !== 'researcher' || e.assignment.kind !== 'research' || e.assignment.discipline === d0) continue;
      if (per(e.assignment.discipline) >= 0.1 * per(d0)) continue;
      if (rt.turn.push({ type: 'assign', employeeId: e.id, assignment: { kind: 'research', discipline: d0 } })) moved += 1;
    }
  }
  // Every 13 weeks move one researcher off a discipline nothing in the queue needs.
  if (s0.tick - rt.mem.lastRebalanceTick >= 13) {
    rt.mem.lastRebalanceTick = s0.tick;
    const s = rt.turn.state;
    const needs = queueNeeds(s, ctx);
    if (DISCIPLINES.some((d) => needs[d] > 0)) {
      const idle = s.company.staff.find(
        (e) => e.role === 'researcher' && e.assignment.kind === 'research' && needs[e.assignment.discipline] <= 0,
      );
      const to = researchFocus(rt, 'researcher');
      if (idle && needs[to] > 0) rt.turn.push({ type: 'assign', employeeId: idle.id, assignment: { kind: 'research', discipline: to } });
    }
  }
}

/**
 * The discipline a new researcher (or idle engineer/designer) should work in: the largest need per head after
 * adding this one (D'Hondt), so people pile onto the node that gates the plan instead of spreading one per discipline.
 */
export function researchFocus(rt: Runtime, role: 'researcher' | 'engineer' | 'designer' | 'manager'): Discipline {
  const s = rt.turn.state;
  if (role === 'designer') return 'design';
  const needs = queueNeeds(s, rt.turn.ctx);
  const has = DISCIPLINES.some((d) => needs[d] > 0);
  if (!has) return neediestDiscipline(researchHeadcount(s), rt.mem.plan.disciplineWeights, DISCIPLINES) ?? 'hardware';
  const heads = researchHeadcount(s);
  let best: Discipline = 'hardware';
  let bestScore = -1;
  for (const d of DISCIPLINES) {
    const score = needs[d] / (heads[d] + 1);
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

/**
 * M30 D15 contract research (design-m30-b.md §1 Bots): strategy bots only. While the runway tier is `grow`, at each
 * quarter close the budget is spare cash spread over `labHorizonWeeks` (spare = cash above the larger of a year
 * of revenue at the excess-cash line and `labReserveWeeks` of burn), capped at the budget that buys `labCapFrac` of
 * the most the labs can add, for the discipline the queue needs most. Any lower tier sets it to 0 at once.
 */
export function contractResearchModule(rt: Runtime): void {
  if (rt.cfg.kind !== 'strategy' || !hasAction('setContractResearch')) return;
  const s = rt.turn.state;
  const ctx = rt.turn.ctx;
  const cur = s.company.contractResearch;
  if (tierOf(rt) !== 'grow') {
    if (cur.budget > 0) rt.turn.push({ type: 'setContractResearch', budget: 0, discipline: cur.discipline }, -cur.spend);
    return;
  }
  if (s.tick % 13 !== 0 || s.world.era < ctx.balance.research.contract.minEra) return;
  const needs = queueNeeds(s, ctx);
  let discipline: Discipline | null = null;
  for (const d of DISCIPLINES) if (needs[d] > 0 && (discipline === null || needs[d] > needs[discipline])) discipline = d;
  let budget = 0;
  if (discipline !== null) {
    const m = money(rt);
    const reserve = Math.max(ctx.balance.finance.excessCashYears * annualRevenueOf(s), FRAMEWORK.labReserveWeeks * Math.max(0, m.burn));
    const spare = m.cash - reserve;
    const q = contractResearchQuote(s, 0, discipline, ctx);
    // Buy at most labCapFrac of what the labs can add: m R (1 − e^(−S / (m R p0))) ≤ f m R  ⇔  S ≤ −ln(1 − f) m R p0.
    const cap = -Math.log(1 - FRAMEWORK.labCapFrac) * q.maxRp * q.pricePerRp;
    budget = spare > 0 && q.reason === null ? Math.floor(Math.min(spare / FRAMEWORK.labHorizonWeeks, cap)) : 0;
  }
  const d = discipline ?? cur.discipline;
  const same = d === cur.discipline && Math.abs(budget - cur.budget) <= FRAMEWORK.labDeadband * Math.max(budget, cur.budget);
  if (same && (budget > 0) === (cur.budget > 0)) return;
  rt.turn.push({ type: 'setContractResearch', budget, discipline: d }, budget - cur.spend);
}
