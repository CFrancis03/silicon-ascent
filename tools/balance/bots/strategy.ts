// StrategyBot: the shared base for the coherent strategy bots (GAME_DESIGN "Strategy depth requirements").
// Each strategy bot follows one of the strategy archetypes in gameData (market.md §9, src/data/archetypes.ts):
//   - per run it picks one archetype variant (bot RNG) and a doctrine plan: the archetype's own picks, plus a
//     seeded-random option in each group the archetype leaves open, so across runs every doctrine gets played;
//   - it researches toward the archetype's targets (its doctrines, the categories it sells, a component for every
//     required slot, its business models, gated segments, its moonshots), era by era, via `pathToTarget`;
//   - it staffs with runway discipline (never hires below `minRunwayWeeks` of runway) and points researchers at
//     the disciplines its queue needs.
// SCAFFOLD: products, pricing, marketing, funding, rivals and events don't exist in the sim yet, so the bots
// can't win; `extraActs` is where the per-strategy product/finance logic plugs in when those systems land.
import {
  DISCIPLINES,
  netWeekly,
  nodeById,
  nodeStatus,
  officeInfo,
  pathToTarget,
  researchQueue,
  weeklyBurn,
} from '../../../src/sim';
import type {
  Action,
  Candidate,
  Discipline,
  GameData,
  GameState,
  Rng,
  Role,
  StrategyArchetype,
  TechNode,
  TickContext,
} from '../../../src/sim';
import {
  askingSalary,
  hireFeeAtAsk,
  neediestDiscipline,
  officeHasRoom,
  researchHeadcount,
  tryAction,
} from './common';
import type { Bot, BotDef, BotStatus } from './types';

export type TargetKind = 'doctrine' | 'category' | 'component' | 'model' | 'segment' | 'moonshot';

/** Something the strategy needs; satisfied once any of `options` (node ids) is owned. */
export interface ResearchTarget {
  kind: TargetKind;
  /** What it is for (category / slot / model / segment / node id), for debugging and tests. */
  ref: string;
  /** Node ids that satisfy it, cheapest era first. */
  options: string[];
  /** Earliest era among the options (targets are worked in era order). */
  era: number;
}

export interface StrategyPlan {
  archetypeId: string;
  /** Doctrine node ids this run will research (at most one per group). */
  doctrines: string[];
  targets: ResearchTarget[];
  /** Fallback researcher focus when the queue is empty (share of target options per discipline). */
  disciplineWeights: Record<Discipline, number>;
}

export interface StrategyContext {
  plan: StrategyPlan;
  archetype: StrategyArchetype;
}

export interface StrategyConfig {
  id: string;
  name: string;
  description: string;
  /** Strategy archetype ids (src/data/archetypes.ts); one is picked per run with the bot's RNG. */
  archetypes: readonly string[];
  /** Chance per open doctrine group (not set by the archetype) to research a random option in it. */
  openGroupChance: number;
  /** Never hire or move office if runway afterwards would drop below this many weeks. */
  minRunwayWeeks: number;
  /** `scaffold` until the bot plays products/finance/events (see `extraActs`). */
  status: BotStatus;
  /** Target share of non-founder staff per role (normalized). */
  roleMix: Partial<Record<Role, number>>;
  /** Keep at least this many entries in the research queue. */
  queueDepth: number;
  /** Re-plan research at most every this many weeks (pathToTarget is the expensive call). */
  replanWeeks: number;
  /**
   * Strategy-specific actions (products, pricing, marketing, funding, M&A, event choices) — added per bot once
   * those systems exist. Runs after research and staffing each week.
   */
  extraActs?: (turn: StrategyTurn) => void;
}

/** One week's turn: `push` validates an action against the scratch state and keeps it if accepted. */
export interface StrategyTurn {
  /** Scratch state including the actions accepted so far this week. */
  current(): GameState;
  push(action: Action): boolean;
  ctx: TickContext;
  rng: Rng;
  strategy: StrategyContext;
}

export const DEFAULT_STRATEGY_TUNING = {
  status: 'scaffold',
  openGroupChance: 0.75,
  minRunwayWeeks: 40,
  roleMix: { researcher: 0.55, engineer: 0.3, designer: 0.1, manager: 0.05 },
  queueDepth: 6,
  replanWeeks: 4,
} satisfies Omit<StrategyConfig, 'id' | 'name' | 'description' | 'archetypes'>;

const KIND_ORDER: Record<TargetKind, number> = { doctrine: 0, category: 1, component: 2, model: 3, segment: 4, moonshot: 5 };
/** Path options tried per target before giving up on it this week (bounds pathToTarget calls). */
const MAX_OPTIONS_TRIED = 3;
const REBALANCE_WEEKS = 13;

function zeroDisciplines(): Record<Discipline, number> {
  return { hardware: 0, software: 0, networking: 0, data: 0, design: 0 };
}

function unlockIndex(data: GameData): {
  category: Map<string, TechNode[]>;
  component: Map<string, TechNode[]>;
  model: Map<string, TechNode[]>;
  segment: Map<string, TechNode[]>;
} {
  const idx = { category: new Map<string, TechNode[]>(), component: new Map<string, TechNode[]>(), model: new Map<string, TechNode[]>(), segment: new Map<string, TechNode[]>() };
  const add = (m: Map<string, TechNode[]>, key: string, n: TechNode): void => {
    const list = m.get(key);
    if (list) list.push(n);
    else m.set(key, [n]);
  };
  for (const n of data.techTree) {
    for (const e of n.effects) {
      if (e.kind === 'unlockCategory') add(idx.category, e.categoryId, n);
      else if (e.kind === 'unlockComponent') add(idx.component, e.componentId, n);
      else if (e.kind === 'unlockBusinessModel') add(idx.model, e.model, n);
      else if (e.kind === 'unlockSegment') add(idx.segment, e.segmentId, n);
    }
  }
  return idx;
}

function byEraThenCost(a: TechNode, b: TechNode): number {
  return a.era - b.era || a.baseCost - b.baseCost || (a.id < b.id ? -1 : 1);
}

/** Builds one run's plan for an archetype. Pure given (data, archetype, rng state). */
export function buildPlan(data: GameData, archetype: StrategyArchetype, rng: Rng, openGroupChance: number): StrategyPlan {
  const nodes = new Map(data.techTree.map((n) => [n.id, n]));
  const doctrines = [...archetype.doctrines];
  const pickedGroups = new Set(archetype.doctrines.map((id) => nodes.get(id)?.doctrineGroup ?? ''));
  for (const g of data.doctrineGroups) {
    if (pickedGroups.has(g.id)) continue;
    if (rng.chance(openGroupChance)) doctrines.push(rng.pick(g.options));
  }

  const idx = unlockIndex(data);
  const targets: ResearchTarget[] = [];
  const addTarget = (kind: TargetKind, ref: string, options: readonly TechNode[]): void => {
    const sorted = [...new Map(options.map((n) => [n.id, n])).values()].sort(byEraThenCost);
    const first = sorted[0];
    if (!first) return;
    targets.push({ kind, ref, options: sorted.map((n) => n.id), era: first.era });
  };
  for (const id of doctrines) {
    const n = nodes.get(id);
    if (n) addTarget('doctrine', id, [n]);
  }
  for (const catId of archetype.categories) {
    addTarget('category', catId, idx.category.get(catId) ?? []);
    const cat = data.categories.find((c) => c.id === catId);
    for (const slot of cat?.slots.filter((s) => s.required) ?? []) {
      const comps = data.components.filter((c) => c.slot === slot.id && c.categories.includes(catId));
      addTarget('component', `${catId}.${slot.id}`, comps.flatMap((c) => idx.component.get(c.id) ?? []));
    }
  }
  for (const m of archetype.models) addTarget('model', m, idx.model.get(m) ?? []);
  for (const segId of archetype.segments) {
    if (data.segments.find((s) => s.id === segId)?.requiresUnlock) addTarget('segment', segId, idx.segment.get(segId) ?? []);
  }
  for (const id of archetype.moonshots) {
    const n = nodes.get(id);
    if (n) addTarget('moonshot', id, [n]);
  }
  // Stable era-then-kind order (Array.prototype.sort is stable).
  targets.sort((a, b) => a.era - b.era || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);

  const disciplineWeights = zeroDisciplines();
  for (const t of targets) {
    const n = nodes.get(t.options[0] ?? '');
    if (n) disciplineWeights[n.discipline] += 1;
  }
  return { archetypeId: archetype.id, doctrines, targets, disciplineWeights };
}

function roleShortfall(state: GameState, mix: Partial<Record<Role, number>>): Map<Role, number> {
  const counts = new Map<Role, number>();
  let total = 0;
  for (const e of state.company.staff) {
    if (e.isFounder) continue;
    counts.set(e.role, (counts.get(e.role) ?? 0) + 1);
    total += 1;
  }
  let weightSum = 0;
  for (const w of Object.values(mix)) weightSum += w ?? 0;
  const out = new Map<Role, number>();
  if (weightSum <= 0) return out;
  for (const [role, w] of Object.entries(mix) as [Role, number][]) {
    out.set(role, ((total + 1) * w) / weightSum - (counts.get(role) ?? 0));
  }
  return out;
}

/** Remaining RP per discipline over the queue (researcher focus). */
function queueNeeds(state: GameState, ctx: TickContext): Record<Discipline, number> {
  const out = zeroDisciplines();
  for (const q of researchQueue(state, ctx.data, ctx.balance)) out[q.discipline] += Math.max(0, q.cost - q.progress);
  return out;
}

function isTargetDone(state: GameState, t: ResearchTarget): boolean {
  return t.options.some((id) => state.research.owned[id] !== undefined);
}

export function createStrategyBot(cfg: StrategyConfig): Bot {
  let sc: StrategyContext | null = null;
  let lastPlanTick = Number.NEGATIVE_INFINITY;
  let stuckSignature: string | null = null;
  let lastRebalanceTick = 0;

  const init = (ctx: TickContext, rng: Rng): StrategyContext => {
    const options = cfg.archetypes
      .map((id) => ctx.data.archetypes.find((a) => a.id === id))
      .filter((a): a is StrategyArchetype => a !== undefined);
    if (options.length === 0) throw new Error(`Strategy bot "${cfg.id}": none of its archetypes exist (${cfg.archetypes.join(', ')})`);
    const archetype = rng.pick(options);
    return { archetype, plan: buildPlan(ctx.data, archetype, rng, cfg.openGroupChance) };
  };

  return {
    id: cfg.id,
    name: cfg.name,
    tags: (): Record<string, string> => (sc ? { archetype: sc.archetype.id } : {}),
    act(state, ctx, rng) {
      sc ??= init(ctx, rng);
      const out: Action[] = [];
      let s = state;
      const push = (action: Action): boolean => {
        const next = tryAction(s, ctx, action);
        if (next === null) return false;
        out.push(action);
        s = next;
        return true;
      };

      // 1. Research: keep the queue `queueDepth` deep with the next targets' paths.
      // A fill that queued nothing is not retried until research or the era changes (pathToTarget is costly).
      const signature = `${s.world.era}|${Object.keys(s.research.owned).length}|${s.research.queue.join(',')}`;
      if (
        s.research.queue.length < cfg.queueDepth &&
        signature !== stuckSignature &&
        (s.research.queue.length === 0 || s.tick - lastPlanTick >= cfg.replanWeeks)
      ) {
        lastPlanTick = s.tick;
        const before = out.length;
        fillQueue(s, ctx, sc.plan, cfg.queueDepth, push, () => s);
        stuckSignature = out.length === before ? signature : null;
      }

      // 2. Staffing with runway discipline.
      const needs = queueNeeds(s, ctx);
      const hasNeeds = DISCIPLINES.some((d) => needs[d] > 0);
      const weights = hasNeeds ? needs : sc.plan.disciplineWeights;
      upgradeOffice(s, ctx, cfg, push);
      hireOne(s, ctx, cfg, weights, push, () => s);

      // 3. Occasionally move one researcher off a discipline nothing in the queue needs.
      if (hasNeeds && s.tick - lastRebalanceTick >= REBALANCE_WEEKS) {
        lastRebalanceTick = s.tick;
        const idle = s.company.staff.find(
          (e) => e.role === 'researcher' && e.assignment.kind === 'research' && needs[e.assignment.discipline] <= 0,
        );
        const to = neediestDiscipline(researchHeadcount(s), needs, DISCIPLINES);
        if (idle && to) push({ type: 'assign', employeeId: idle.id, assignment: { kind: 'research', discipline: to } });
      }

      // 4. Strategy-specific play (products, finance, events) once the systems exist.
      cfg.extraActs?.({ current: () => s, push, ctx, rng, strategy: sc });
      return out;
    },
  };
}

function fillQueue(
  state0: GameState,
  ctx: TickContext,
  plan: StrategyPlan,
  depth: number,
  push: (a: Action) => boolean,
  current: () => GameState,
): void {
  const planned = new Set(plan.doctrines);
  for (const t of plan.targets) {
    let s = current();
    if (s.research.queue.length >= depth) return;
    if (isTargetDone(s, t)) continue;
    if (t.era > state0.world.era + ctx.balance.research.maxEraAhead) return; // later eras: wait
    let tried = 0;
    for (const option of t.options) {
      if (tried >= MAX_OPTIONS_TRIED) break;
      tried += 1;
      const path = pathToTarget(s, option, ctx.data, ctx.balance);
      if (!path.reachable) continue;
      // Never research a doctrine the plan didn't choose (it would lock out planned ones).
      const offPlan = path.nodes.some((id) => {
        const n = nodeById(ctx.data, id);
        return n?.type === 'doctrine' && !planned.has(id);
      });
      if (offPlan) continue;
      let queuedAny = false;
      for (const id of path.nodes) {
        s = current();
        if (s.research.queue.length >= depth) return;
        if (s.research.queue.includes(id)) continue;
        const st = nodeStatus(s, id, ctx.data, ctx.balance);
        if (!st || st.reasons.some((r) => r.kind === 'eraGate' || r.kind === 'tooFarAhead' || r.kind === 'cooldown')) break;
        if (push({ type: 'queueResearch', nodeId: id, index: null })) queuedAny = true;
      }
      if (queuedAny || path.nodes.every((id) => current().research.queue.includes(id))) break;
    }
  }
}

function upgradeOffice(state: GameState, ctx: TickContext, cfg: StrategyConfig, push: (a: Action) => boolean): void {
  const o = officeInfo(state, ctx.balance);
  if (o.headcount < o.cap || o.up === null || o.up.blockedReason !== null) return;
  const outflow = Math.max(0, -netWeekly(state)) + Math.max(0, o.up.rent - o.rent);
  const runway = (state.company.cash - o.up.moveCost) / Math.max(1, outflow);
  if (runway >= cfg.minRunwayWeeks) push({ type: 'moveOffice', tier: o.up.tier });
}

function candidateValue(c: Candidate): number {
  return c.skill / Math.max(1, askingSalary(c));
}

/** Hires at most one person a week: the best-value candidate of the most under-staffed role, if runway allows. */
function hireOne(
  state: GameState,
  ctx: TickContext,
  cfg: StrategyConfig,
  weights: Readonly<Record<Discipline, number>>,
  push: (a: Action) => boolean,
  current: () => GameState,
): void {
  if (!officeHasRoom(state, ctx) || state.company.candidates.length === 0) return;
  const shortfall = roleShortfall(state, cfg.roleMix);
  const ranked = state.company.candidates
    .filter((c) => (shortfall.get(c.role) ?? 0) > 0)
    .sort(
      (a, b) =>
        (shortfall.get(b.role) ?? 0) - (shortfall.get(a.role) ?? 0) ||
        candidateValue(b) - candidateValue(a) ||
        (a.id < b.id ? -1 : 1),
    );
  const outflow = Math.max(0, -netWeekly(state));
  const burn = weeklyBurn(state);
  const otherPerHead = burn.other / Math.max(1, state.company.staff.length);
  for (const cand of ranked) {
    const salary = askingSalary(cand);
    const fee = hireFeeAtAsk(state, cand, ctx);
    const runway = (state.company.cash - fee) / Math.max(1, outflow + salary + otherPerHead);
    if (runway < cfg.minRunwayWeeks) continue;
    const s = current();
    const assignment =
      cand.role === 'researcher'
        ? { kind: 'research' as const, discipline: neediestDiscipline(researchHeadcount(s), weights, DISCIPLINES) ?? 'hardware' }
        : undefined;
    if (push({ type: 'hire', candidateId: cand.id, salary, ...(assignment ? { assignment } : {}) })) return;
  }
}

export function strategyBotDef(cfg: StrategyConfig): BotDef {
  return {
    id: cfg.id,
    name: cfg.name,
    kind: 'strategy',
    status: cfg.status,
    description: cfg.description,
    create: () => createStrategyBot(cfg),
  };
}
