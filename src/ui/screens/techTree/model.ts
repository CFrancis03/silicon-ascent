// Adapter between the tech-tree UI and the research sim. ALL status / cost / ETA / path / queue reads
// live here, so wiring to dedicated sim selectors later is a one-file change. Nothing here mutates state.
// Cost, block reasons and moonshot odds come from the sim's pure helpers (src/sim/research.ts); the
// formula is not duplicated.
import { BALANCE, DIFFICULTY } from '../../../data/balance';
import { DISCIPLINES, blockReasons, costBreakdown, isStartable, moonshotChance, researchProgress, researchQueueWhy, runDifficulty, techIndex, victoryMoonshotKnobs } from '../../../sim';
import type { BlockReason, CostBreakdown, Discipline, GameData, GameState, TechNode } from '../../../sim';

export type NodeStatus = 'owned' | 'researching' | 'available' | 'locked' | 'doctrineLocked';

export interface NodeView {
  status: NodeStatus;
  /** 0..100 progress toward the current cost. */
  progressPct: number;
  queued: boolean;
  /** Why it can't be started now (tooltip); null when startable or owned. */
  reason: string | null;
}

const B = BALANCE.research;

function nameOf(data: GameData, id: string): string {
  return techIndex(data).byId.get(id)?.name ?? id;
}

export function describeReason(r: BlockReason, data: GameData): string {
  const names = (ids: string[]): string => ids.map((i) => nameOf(data, i)).join(', ');
  switch (r.kind) {
    case 'owned':
      return 'Already researched.';
    case 'doctrineLocked':
      return r.chosenId
        ? `Locked out: you adopted ${nameOf(data, r.chosenId)} (doctrine group ${r.groupId}).`
        : `Locked out by doctrine group ${r.groupId}.`;
    case 'missingAll':
      return `Requires: ${names(r.nodeIds)}.`;
    case 'missingAny':
      return `Requires one of: ${names(r.nodeIds)}.`;
    case 'eraGate':
      return `Not available until era ${String(r.era)}.`;
    case 'tooFarAhead':
      return `More than ${String(B.maxEraAhead)} era ahead of the world (era ${String(r.era)}).`;
    case 'cooldown':
      return `Cooling down after a failed attempt (until week ${String(r.untilTick)}).`;
  }
}

export function costOf(game: GameState, node: TechNode): CostBreakdown {
  // The victory-moonshot cost includes the moonshot milestone bank (M27 §1.1).
  return costBreakdown(node, game.research, game.world.era, B, runDifficulty(game, DIFFICULTY[game.difficulty]), victoryMoonshotKnobs(game, BALANCE));
}

/** Status of every node. Cheap (O(nodes)); call only when game.research / world.era / tick-gated state changes. */
export function computeViews(game: GameState, data: GameData): Map<string, NodeView> {
  const r = game.research;
  const out = new Map<string, NodeView>();
  const active = new Set(r.active);
  const queue = new Set(r.queue);
  for (const node of data.techTree) {
    const queued = queue.has(node.id);
    if (r.owned[node.id] !== undefined) {
      out.set(node.id, { status: 'owned', progressPct: 100, queued: false, reason: null });
      continue;
    }
    const progress = r.progress[node.id] ?? 0;
    const progressPct = progress > 0 ? Math.floor(researchProgress(game, node.id, data) * 100) : 0;
    if (r.locked[node.id] !== undefined) {
      const reasons = blockReasons(node, game, B);
      out.set(node.id, { status: 'doctrineLocked', progressPct, queued: false, reason: describeReasons(reasons, data) });
    } else if (active.has(node.id)) {
      out.set(node.id, { status: 'researching', progressPct, queued, reason: null });
    } else if (isStartable(node, r, game.world.era, game.tick, B)) {
      out.set(node.id, { status: 'available', progressPct, queued, reason: null });
    } else {
      out.set(node.id, { status: 'locked', progressPct, queued, reason: describeReasons(blockReasons(node, game, B), data) });
    }
  }
  return out;
}

function describeReasons(rs: BlockReason[], data: GameData): string {
  return rs.map((r) => describeReason(r, data)).join(' ');
}

// --- ETA ----------------------------------------------------------------------------------------------

export interface Eta {
  remainingRp: number;
  /** Weeks at the current RP rate of the node's discipline (null = no RP flowing). */
  weeks: number | null;
  rate: number;
  /** RP already banked in the node's discipline. */
  bank: number;
}

/** Approximate ETA: the banked RP is spent first, then the discipline's RP rate; the minimum-weeks spend cap is the floor. */
export function etaFor(game: GameState, node: TechNode, cost: number): Eta {
  const remaining = Math.max(0, cost - (game.research.progress[node.id] ?? 0));
  const rate = game.company.rpRate[node.discipline];
  const bank = game.research.banks[node.discipline];
  if (remaining <= 0) return { remainingRp: 0, weeks: 0, rate, bank };
  const floor = B.minWeeks * (remaining / Math.max(1, cost));
  const fromRate = Math.max(0, remaining - bank);
  if (fromRate > 0 && rate <= 0) return { remainingRp: remaining, weeks: null, rate, bank };
  return { remainingRp: remaining, weeks: Math.max(floor, rate > 0 ? fromRate / rate : 0), rate, bank };
}

// --- detail ---------------------------------------------------------------------------------------------

export interface PrereqView {
  id: string;
  name: string;
  kind: 'all' | 'any';
  owned: boolean;
}

export interface MoonshotView {
  chance: number;
  base: number;
  max: number;
  related: { id: string; name: string; bonus: number; owned: boolean }[];
  modifier: number;
  /** Victory-moonshot penalty added to the chance (negative; 0 for non-victory shots). */
  victoryChanceAdd: number;
  computePerWeek: number;
  victory: string | null;
}

export interface NodeDetail {
  node: TechNode;
  view: NodeView;
  cost: CostBreakdown;
  eta: Eta;
  prereqs: PrereqView[];
  /** Doctrine only: the alternatives that adopting this locks out. */
  locksOut: { id: string; name: string }[];
  doctrineChosen: string | null;
  moonshot: MoonshotView | null;
  inQueue: boolean;
}

export function nodeDetail(game: GameState, data: GameData, id: string, views: Map<string, NodeView>): NodeDetail | null {
  const idx = techIndex(data);
  const node = idx.byId.get(id);
  const view = views.get(id);
  if (!node || !view) return null;
  const owned = (p: string): boolean => game.research.owned[p] !== undefined;
  const prereqs: PrereqView[] = [
    ...node.prereqs.all.map((p) => ({ id: p, name: nameOf(data, p), kind: 'all' as const, owned: owned(p) })),
    ...node.prereqs.any.map((p) => ({ id: p, name: nameOf(data, p), kind: 'any' as const, owned: owned(p) })),
  ];
  const locksOut =
    node.doctrineGroup === null
      ? []
      : (idx.groupOptions.get(node.doctrineGroup) ?? []).filter((o) => o !== node.id).map((o) => ({ id: o, name: nameOf(data, o) }));
  const cost = costOf(game, node);
  let moonshot: MoonshotView | null = null;
  if (node.moonshot) {
    moonshot = {
      chance: moonshotChance(node, game.research, victoryMoonshotKnobs(game, BALANCE)),
      base: node.moonshot.successBase,
      max: node.moonshot.maxChance,
      related: node.moonshot.related.map((r) => ({ id: r.nodeId, name: nameOf(data, r.nodeId), bonus: r.bonus, owned: owned(r.nodeId) })),
      modifier: game.research.modifiers.moonshotChance,
      victoryChanceAdd: node.moonshot.victory !== null ? BALANCE.victory.moonshot.chanceAdd : 0,
      computePerWeek: node.moonshot.computePerWeek,
      victory: node.moonshot.victory,
    };
  }
  return {
    node,
    view,
    cost,
    eta: etaFor(game, node, cost.total),
    prereqs,
    locksOut,
    doctrineChosen: node.doctrineGroup === null ? null : (game.research.doctrines[node.doctrineGroup] ?? null),
    moonshot,
    inQueue: game.research.queue.includes(id),
  };
}

// --- path to target ---------------------------------------------------------------------------------------

export interface PathResult {
  /** Missing nodes (including the target) in research order. */
  nodes: string[];
  /** Missing nodes plus the OR branches NOT taken are excluded; edges between chosen nodes. */
  totalCost: number;
  /** Remaining RP per discipline. */
  byDiscipline: Record<Discipline, number>;
  /** Weeks, bottlenecked by the slowest discipline (null = a needed discipline has no RP). */
  etaWeeks: number | null;
  /** True when something on the path is permanently locked out. */
  blocked: string | null;
}

/** Cheapest set of nodes still to research to reach `targetId` (cheapest OR branch). Costs at current prices. */
export function pathTo(game: GameState, data: GameData, targetId: string): PathResult | null {
  const idx = techIndex(data);
  if (!idx.byId.has(targetId)) return null;
  const r = game.research;
  const remainingCost = new Map<string, number>();
  const rc = (n: TechNode): number => {
    let v = remainingCost.get(n.id);
    if (v === undefined) {
      v = Math.max(0, costOf(game, n).total - (r.progress[n.id] ?? 0));
      remainingCost.set(n.id, v);
    }
    return v;
  };
  // Solve returns the node set needed (or null if impossible); memoized per node.
  const memo = new Map<string, Set<string> | null>();
  const solve = (id: string, stack: Set<string>): Set<string> | null => {
    if (r.owned[id] !== undefined) return new Set();
    const hit = memo.get(id);
    if (hit !== undefined) return hit;
    const node = idx.byId.get(id);
    if (!node || r.locked[id] !== undefined || stack.has(id)) return null;
    stack.add(id);
    const set = new Set<string>([id]);
    let ok = true;
    for (const p of node.prereqs.all) {
      const sub = solve(p, stack);
      if (!sub) {
        ok = false;
        break;
      }
      for (const s of sub) set.add(s);
    }
    if (ok && node.prereqs.any.length > 0 && !node.prereqs.any.some((p) => r.owned[p] !== undefined)) {
      let best: Set<string> | null = null;
      let bestCost = Infinity;
      for (const p of node.prereqs.any) {
        const sub = solve(p, stack);
        if (!sub) continue;
        let c = 0;
        for (const s of sub) if (!set.has(s)) c += rc(idx.byId.get(s) as TechNode);
        if (c < bestCost) {
          bestCost = c;
          best = sub;
        }
      }
      if (best) for (const s of best) set.add(s);
      else ok = false;
    }
    stack.delete(id);
    const result = ok ? set : null;
    memo.set(id, result);
    return result;
  };
  const set = solve(targetId, new Set());
  const byDiscipline = Object.fromEntries(DISCIPLINES.map((d) => [d, 0])) as Record<Discipline, number>;
  if (!set) return { nodes: [], totalCost: 0, byDiscipline, etaWeeks: null, blocked: 'A required technology is locked out by a doctrine you adopted.' };
  const nodes = [...set].map((id) => idx.byId.get(id) as TechNode).sort((a, b) => a.era - b.era || data.techTree.indexOf(a) - data.techTree.indexOf(b));
  let total = 0;
  for (const n of nodes) {
    const c = rc(n);
    total += c;
    byDiscipline[n.discipline] += c;
  }
  let eta: number | null = 0;
  for (const d of DISCIPLINES) {
    if (byDiscipline[d] <= 0) continue;
    const rate = game.company.rpRate[d];
    if (rate <= 0) {
      eta = null;
      break;
    }
    eta = Math.max(eta, byDiscipline[d] / rate);
  }
  return { nodes: nodes.map((n) => n.id), totalCost: total, byDiscipline, etaWeeks: eta, blocked: null };
}

// --- queue ----------------------------------------------------------------------------------------------

export interface QueueEntry {
  id: string;
  name: string;
  active: boolean;
  progressPct: number;
  cost: number;
}

export function queueEntries(game: GameState, data: GameData): QueueEntry[] {
  const idx = techIndex(data);
  const active = new Set(game.research.active);
  const out: QueueEntry[] = [];
  for (const id of game.research.queue) {
    const node = idx.byId.get(id);
    if (!node) continue;
    const cost = costOf(game, node).total;
    const prog = game.research.progress[id] ?? 0;
    out.push({ id, name: node.name, active: active.has(id), progressPct: prog > 0 ? Math.floor(researchProgress(game, id, data) * 100) : 0, cost });
  }
  return out;
}

export function maxQueue(): number {
  return B.maxQueue;
}

// --- queue-aware ETA and doctrine comparison (M16) -------------------------------------------------------

/**
 * Weeks until `id` lands, as the research queue itself computes it (`researchQueueWhy`: slots, queue order,
 * prerequisites). A queued node reports its real place; otherwise `at` says where it would go: 'front' is what
 * "Research now" and doctrine adoption do, 'end' is what "Queue" does. One number for the side panel and the queue.
 */
export function queueEta(game: GameState, data: GameData, id: string, at: 'front' | 'end' = 'front'): number | null {
  const r = game.research;
  let g = game;
  if (!r.queue.includes(id)) {
    const queue = at === 'front' ? [id, ...r.queue] : [...r.queue, id];
    g = { ...game, research: { ...r, queue } };
  }
  return researchQueueWhy(g, data).find((w) => w.nodeId === id)?.etaWeeks ?? null;
}

export interface DoctrineRow {
  id: string;
  name: string;
  effects: string[];
  cost: number;
  /** Weeks to land if queued first (or its real queue ETA when queued already). */
  etaWeeks: number | null;
  state: 'chosen' | 'lockedOut' | 'queued' | 'blockedByQueue' | 'open';
  /** This row is the node being looked at. */
  current: boolean;
}

/** Every option of the doctrine's group side by side; null for non-doctrines. */
export function doctrineCompare(game: GameState, data: GameData, id: string, describe: (n: TechNode) => string[]): DoctrineRow[] | null {
  const idx = techIndex(data);
  const node = idx.byId.get(id);
  if (!node || node.doctrineGroup === null) return null;
  const options = idx.groupOptions.get(node.doctrineGroup) ?? [];
  const chosen = game.research.doctrines[node.doctrineGroup] ?? null;
  const queuedOption = options.find((o) => game.research.queue.includes(o)) ?? null;
  return options.flatMap((o): DoctrineRow[] => {
    const n = idx.byId.get(o);
    if (!n) return [];
    let state: DoctrineRow['state'] = 'open';
    if (chosen === o) state = 'chosen';
    else if (chosen !== null) state = 'lockedOut';
    else if (queuedOption === o) state = 'queued';
    else if (queuedOption !== null) state = 'blockedByQueue';
    // Hypothetical ETA only when it could be queued; the others cannot be.
    const canEta = state === 'open' || state === 'queued';
    return [{ id: o, name: n.name, effects: describe(n), cost: costOf(game, n).total, etaWeeks: canEta ? queueEta(game, data, o, 'front') : null, state, current: o === id }];
  });
}

/** The first id whose status is 'available', else the first id. */
export function firstAvailable(ids: readonly string[], status: (id: string) => string | undefined): string | undefined {
  return ids.find((id) => status(id) === 'available') ?? ids[0];
}

/**
 * Which match Enter opens: the match the camera is on (`cur`, -1 when none), or the next one with Shift. Enter alone
 * on an unfocused list opens the first.
 */
export function nextMatch(matches: readonly string[], cur: number, shift: boolean): string | undefined {
  if (matches.length === 0) return undefined;
  if (cur < 0) return matches[0];
  return shift ? matches[(cur + 1) % matches.length] : matches[cur];
}
