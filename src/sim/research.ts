// Research helpers (docs/specs/research.md §2–§4): node lookup, cost with breakdown, prerequisite checks
// and the derived cache (folded modifiers + unlocks). Shared by the research system, actions, createGame
// and selectors. Pure: no state is changed here.
import * as modifiersModule from './modifiers';
import * as typesModule from './types';
import type {
  Balance,
  BusinessModel,
  DeepReadonly,
  DifficultyMods,
  Discipline,
  Effect,
  FeatureFlag,
  GameData,
  GameState,
  ModifierKey,
  ModifierTable,
  ResearchState,
  ResearchUnlocks,
  TechNode,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { combineModifiers, modOf, neutralModifiers } = modifiersModule;
const { DISCIPLINES: DISCIPLINE_LIST, MODIFIER_KEYS, MODIFIER_KINDS } = typesModule;

export type ResearchBalance = DeepReadonly<Balance['research']>;

/** `BALANCE.victory.moonshot` knobs research applies to victory moonshots only (victory.md §6). */
export interface VictoryMoonshotKnobs {
  costMult: number;
  chanceAdd: number;
}

/** No change to victory moonshots (the default when a caller has no balance at hand). */
export const NEUTRAL_VICTORY_MOONSHOT: Readonly<VictoryMoonshotKnobs> = { costMult: 1, chanceAdd: 0 };

/**
 * The victory-moonshot knobs that apply to the player now (M27 §1.1): BALANCE.victory.moonshot with the cost
 * multiplied by (1 − the moonshot milestone bank). The same object as the balance's when nothing is banked.
 * `victoryBars(...).moonshot` returns the same knobs.
 */
export function victoryMoonshotKnobs(state: Pick<GameState, 'victory'>, balance: DeepReadonly<Balance>): Readonly<VictoryMoonshotKnobs> {
  const M = balance.victory.moonshot;
  const raw = state.victory.milestones?.bank.moonshot ?? 0;
  const b = Math.min(1, Math.max(0, raw));
  return b === 0 ? M : { costMult: M.costMult * (1 - b), chanceAdd: M.chanceAdd };
}

function isVictoryMoonshot(node: TechNode): boolean {
  return node.moonshot !== null && node.moonshot.victory !== null;
}

/**
 * Float tolerance for "progress reached cost": spending cost/minWeeks per week must finish in exactly
 * minWeeks weeks even when cost/minWeeks isn't exactly representable. Not a tunable.
 */
export const COMPLETE_EPS = 1e-9;

export interface TechIndex {
  byId: ReadonlyMap<string, TechNode>;
  /** Doctrine group id → its option node ids. */
  groupOptions: ReadonlyMap<string, readonly string[]>;
}

const INDEX_CACHE = new WeakMap<object, TechIndex>();

/** id → node and doctrine-group lookups for a content set (built once per GameData object). */
export function techIndex(data: GameData): TechIndex {
  const cached = INDEX_CACHE.get(data.techTree);
  if (cached) return cached;
  const byId = new Map<string, TechNode>();
  const groupOptions = new Map<string, string[]>();
  for (const n of data.techTree) byId.set(n.id, n);
  for (const g of data.doctrineGroups) groupOptions.set(g.id, [...g.options]);
  for (const n of data.techTree) {
    if (n.doctrineGroup === null) continue;
    const opts = groupOptions.get(n.doctrineGroup) ?? [];
    if (!opts.includes(n.id)) opts.push(n.id);
    groupOptions.set(n.doctrineGroup, opts);
  }
  const index: TechIndex = { byId, groupOptions };
  INDEX_CACHE.set(data.techTree, index);
  return index;
}

export function nodeById(data: GameData, id: string): TechNode | null {
  return techIndex(data).byId.get(id) ?? null;
}

// --- cost ------------------------------------------------------------------------------------------

export interface CostBreakdown {
  base: number;
  /** eraMult[node.era] */
  eraMult: number;
  /** 1 + k × purchasedCount */
  scaling: number;
  /** 1 − observed discount (1 if no rival owns it yet) */
  observed: number;
  /** aheadMult if node.era > world.era */
  ahead: number;
  /** M('researchCost') × (moonshot ? M('moonshotCost') : 1) */
  modifiers: number;
  /** BALANCE.victory.moonshot.costMult for victory moonshots (AGI, Quantum, Fusion), else 1 */
  victory: number;
  /** ctx.diff.researchCostMult */
  difficulty: number;
  total: number;
}

/** cost(n) (research §4), recomputed every tick so delaying a project costs more as you own more. */
export function costBreakdown(
  node: TechNode,
  research: Pick<ResearchState, 'purchasedCount' | 'observed' | 'modifiers'>,
  worldEra: number,
  B: ResearchBalance,
  diff: Readonly<DifficultyMods>,
  victoryKnobs: Readonly<VictoryMoonshotKnobs> = NEUTRAL_VICTORY_MOONSHOT,
): CostBreakdown {
  const mods = research.modifiers;
  const eraMult = B.eraMult[Math.min(B.eraMult.length, Math.max(1, node.era)) - 1] ?? 1;
  const scaling = 1 + B.k * research.purchasedCount;
  const discount = Math.min(B.observedDiscountMax, B.observedDiscount + modOf(mods, 'observedDiscount'));
  const observed = research.observed[node.id] !== undefined ? 1 - Math.max(0, discount) : 1;
  const ahead = node.era > worldEra ? B.aheadMult : 1;
  const modifiers = modOf(mods, 'researchCost') * (node.type === 'moonshot' ? modOf(mods, 'moonshotCost') : 1);
  const victory = isVictoryMoonshot(node) ? victoryKnobs.costMult : 1;
  const difficulty = diff.researchCostMult;
  const total = node.baseCost * eraMult * scaling * observed * ahead * modifiers * victory * difficulty;
  return { base: node.baseCost, eraMult, scaling, observed, ahead, modifiers, victory, difficulty, total };
}

export function nodeCost(
  node: TechNode,
  research: Pick<ResearchState, 'purchasedCount' | 'observed' | 'modifiers'>,
  worldEra: number,
  B: ResearchBalance,
  diff: Readonly<DifficultyMods>,
  victoryKnobs: Readonly<VictoryMoonshotKnobs> = NEUTRAL_VICTORY_MOONSHOT,
): number {
  return costBreakdown(node, research, worldEra, B, diff, victoryKnobs).total;
}

// --- prerequisites -----------------------------------------------------------------------------------

export type BlockReason =
  | { kind: 'owned' }
  | { kind: 'doctrineLocked'; groupId: string; chosenId: string | null }
  | { kind: 'missingAll'; nodeIds: string[] }
  | { kind: 'missingAny'; nodeIds: string[] }
  | { kind: 'eraGate'; era: number }
  | { kind: 'tooFarAhead'; era: number }
  | { kind: 'cooldown'; untilTick: number };

/** Fast startability check (research §4 "Startable") used every tick. */
export function isStartable(
  node: TechNode,
  research: Pick<ResearchState, 'owned' | 'locked' | 'moonshots'>,
  worldEra: number,
  tick: number,
  B: ResearchBalance,
): boolean {
  if (research.owned[node.id] !== undefined || research.locked[node.id] !== undefined) return false;
  if (worldEra < node.prereqs.era || node.era > worldEra + B.maxEraAhead) return false;
  for (const id of node.prereqs.all) if (research.owned[id] === undefined) return false;
  if (node.prereqs.any.length > 0 && !node.prereqs.any.some((id) => research.owned[id] !== undefined)) return false;
  const ms = research.moonshots[node.id];
  return !(ms && ms.cooldownUntil > tick);
}

/** Every reason `node` can't be researched right now (empty = startable). */
export function blockReasons(
  node: TechNode,
  state: Pick<GameState, 'research' | 'world' | 'tick'>,
  B: ResearchBalance,
): BlockReason[] {
  const r = state.research;
  if (r.owned[node.id] !== undefined) return [{ kind: 'owned' }];
  const out: BlockReason[] = [];
  const lockedBy = r.locked[node.id];
  if (lockedBy !== undefined) out.push({ kind: 'doctrineLocked', groupId: lockedBy, chosenId: r.doctrines[lockedBy] ?? null });
  const missingAll = node.prereqs.all.filter((id) => r.owned[id] === undefined);
  if (missingAll.length > 0) out.push({ kind: 'missingAll', nodeIds: missingAll });
  if (node.prereqs.any.length > 0 && !node.prereqs.any.some((id) => r.owned[id] !== undefined)) {
    out.push({ kind: 'missingAny', nodeIds: [...node.prereqs.any] });
  }
  if (state.world.era < node.prereqs.era) out.push({ kind: 'eraGate', era: node.prereqs.era });
  if (node.era > state.world.era + B.maxEraAhead) out.push({ kind: 'tooFarAhead', era: node.era });
  const ms = r.moonshots[node.id];
  if (ms && ms.cooldownUntil > state.tick) out.push({ kind: 'cooldown', untilTick: ms.cooldownUntil });
  return out;
}

// --- derived cache -----------------------------------------------------------------------------------

/** One tech node's effects, pre-split for folding: modifier key indices/values and the unlocks. */
interface NodeFold {
  id: string;
  /** Index into MODIFIER_KEYS, multiply?, value — per modifier effect, in effect order. */
  modKey: number[];
  modMul: boolean[];
  modVal: number[];
  unlocks: readonly Effect[];
}

interface FoldIndex {
  folds: readonly NodeFold[];
  /** Node id → its position(s) in the tech tree (fold order). */
  posById: ReadonlyMap<string, readonly number[]>;
}

const FOLD_INDEX = new WeakMap<object, FoldIndex>();
const KEY_INDEX = new Map<string, number>(MODIFIER_KEYS.map((k, i) => [k, i]));
const NEUTRAL_VALUES: readonly number[] = MODIFIER_KEYS.map((k) => (MODIFIER_KINDS[k] === 'mul' ? 1 : 0));

function foldIndex(data: GameData): FoldIndex {
  const cached = FOLD_INDEX.get(data.techTree);
  if (cached) return cached;
  const folds: NodeFold[] = data.techTree.map((node) => {
    const f: NodeFold = { id: node.id, modKey: [], modMul: [], modVal: [], unlocks: node.effects.filter((e) => e.kind !== 'modifier') };
    for (const e of node.effects) {
      if (e.kind !== 'modifier') continue;
      const k = KEY_INDEX.get(e.key);
      if (k === undefined) continue; // unknown key (content from a newer build): ignored, as foldModifiers does
      f.modKey.push(k);
      f.modMul.push(MODIFIER_KINDS[e.key] === 'mul');
      f.modVal.push(e.value);
    }
    return f;
  });
  const posById = new Map<string, number[]>();
  folds.forEach((f, i) => {
    const list = posById.get(f.id);
    if (list) list.push(i);
    else posById.set(f.id, [i]);
  });
  const out: FoldIndex = { folds, posById };
  FOLD_INDEX.set(data.techTree, out);
  return out;
}

interface ResearchCache {
  modifiers: ModifierTable;
  unlocked: ResearchUnlocks;
}

/** deriveResearchCache by `owned` identity (owned maps are replaced, never edited, when nodes are added). */
const CACHE_BY_OWNED = new WeakMap<object, { data: GameData; cache: ResearchCache }>();

/**
 * Folds the effects of every owned node (in tech-tree order, so the result never depends on the order
 * nodes were acquired in) into the modifier table and the unlock lists. Same arithmetic, in the same
 * order, as `foldModifiers` over the owned nodes' effect lists; memoized by the identity of `owned`, so
 * callers must treat the returned tables as immutable (they may be shared).
 */
export function deriveResearchCache(owned: Readonly<Record<string, number>>, data: GameData): ResearchCache {
  const hit = CACHE_BY_OWNED.get(owned);
  if (hit !== undefined && hit.data === data) return hit.cache;
  const vals = NEUTRAL_VALUES.slice();
  // Sets keep first-seen order and dedupe in O(1) (rivals refold on every completion, with hundreds of unlocks).
  const components = new Set<string>();
  const categories = new Set<string>();
  const businessModels = new Set<BusinessModel>();
  const segments = new Set<string>();
  const features = new Set<FeatureFlag>();
  // The owned nodes' tech-tree positions, ascending (iterating owned's keys is much cheaper than probing
  // every tree node: `owned` maps are large dictionary-mode objects where misses are slow).
  const { folds, posById } = foldIndex(data);
  const pos: number[] = [];
  for (const id in owned) {
    const at = posById.get(id);
    if (at === undefined || owned[id] === undefined) continue;
    for (const k of at) pos.push(k);
  }
  pos.sort((a, b) => a - b);
  for (const k of pos) {
    const f = folds[k] as NodeFold;
    for (let i = 0; i < f.modKey.length; i++) {
      const k = f.modKey[i] as number;
      const v = f.modVal[i] as number;
      vals[k] = f.modMul[i] ? (vals[k] as number) * v : (vals[k] as number) + v;
    }
    for (const e of f.unlocks) {
      switch (e.kind) {
        case 'unlockComponent':
          components.add(e.componentId);
          break;
        case 'unlockCategory':
          categories.add(e.categoryId);
          break;
        case 'unlockBusinessModel':
          businessModels.add(e.model);
          break;
        case 'unlockSegment':
          segments.add(e.segmentId);
          break;
        case 'unlockFeature':
          features.add(e.feature);
          break;
        case 'modifier':
          break;
      }
    }
  }
  const modifiers = neutralModifiers();
  for (let i = 0; i < MODIFIER_KEYS.length; i++) modifiers[MODIFIER_KEYS[i] as ModifierKey] = vals[i] as number;
  const cache: ResearchCache = {
    modifiers,
    unlocked: { components: [...components], categories: [...categories], businessModels: [...businessModels], segments: [...segments], features: [...features] },
  };
  CACHE_BY_OWNED.set(owned, { data, cache });
  return cache;
}

/**
 * The player's research cache (progression.md §2.2: player modifiers = techs ⊗ meta ⊗ event temp mods): owned
 * nodes folded (deriveResearchCache), combined with the run's capped meta bonuses (`meta.bonuses.mods`) and
 * then the timed event modifiers (`events.tempMods`, events-eras.md §2). The one fold every rebuild of the
 * player's cache goes through (create, research acquisition, acquireNodes, tempMod changes, load). Rivals
 * never get meta mods: they use deriveResearchCache directly. Empty meta/temp tables leave the tech table
 * untouched (same object), so neutral runs fold exactly as before M7.
 */
export function playerResearchCache(
  owned: Readonly<Record<string, number>>,
  metaMods: Readonly<Partial<ModifierTable>> | undefined,
  tempMods: Readonly<Partial<ModifierTable>> | undefined,
  data: GameData,
): { modifiers: ModifierTable; unlocked: ResearchUnlocks } {
  const cache = deriveResearchCache(owned, data);
  let modifiers = cache.modifiers;
  if (metaMods) modifiers = combineModifiers(modifiers, metaMods);
  if (tempMods) modifiers = combineModifiers(modifiers, tempMods);
  return modifiers === cache.modifiers ? cache : { modifiers, unlocked: cache.unlocked };
}

/** The run's meta modifier table (empty for saves without a meta slice). */
export function metaModsOf(state: Pick<GameState, 'meta'>): Readonly<Partial<ModifierTable>> | undefined {
  return (state.meta as GameState['meta'] | undefined)?.bonuses.mods;
}

/** playerResearchCache for `state` with `owned` (default: the state's own) and `tempMods` (default: the state's own). */
export function playerCacheOf(
  state: Pick<GameState, 'meta' | 'events' | 'research'>,
  data: GameData,
  owned: Readonly<Record<string, number>> = state.research.owned,
  tempMods: Readonly<Partial<ModifierTable>> | undefined = state.events.tempMods,
): { modifiers: ModifierTable; unlocked: ResearchUnlocks } {
  return playerResearchCache(owned, metaModsOf(state), tempMods, data);
}

/** Recomputes the modifier/unlock cache from owned nodes, meta bonuses and event modifiers (use after loading a save with new content). */
export function recomputeResearchCache(state: GameState, data: GameData): GameState {
  const { modifiers, unlocked } = playerCacheOf(state, data);
  return { ...state, research: { ...state.research, modifiers, unlocked } };
}

/**
 * Moonshot success chance: min(maxChance, successBase + Σ owned related bonus + M('moonshotChance')
 * + (victory moonshot ? BALANCE.victory.moonshot.chanceAdd : 0)).
 */
export function moonshotChance(
  node: TechNode,
  research: Pick<ResearchState, 'owned' | 'modifiers'>,
  victoryKnobs: Readonly<VictoryMoonshotKnobs> = NEUTRAL_VICTORY_MOONSHOT,
): number {
  const m = node.moonshot;
  if (!m) return 0;
  let chance = m.successBase + modOf(research.modifiers, 'moonshotChance') + (m.victory !== null ? victoryKnobs.chanceAdd : 0);
  for (const rel of m.related) if (research.owned[rel.nodeId] !== undefined) chance += rel.bonus;
  return Math.max(0, Math.min(m.maxChance, chance));
}

/** Research slots: min(maxSlots, baseSlots + floor(researchers / researchersPerSlot) + M('researchSlots')). */
export function researchSlotCount(researchers: number, mods: Readonly<Partial<ModifierTable>>, B: ResearchBalance): number {
  return Math.max(
    0,
    Math.min(B.maxSlots, Math.floor(B.baseSlots + Math.floor(researchers / B.researchersPerSlot) + modOf(mods, 'researchSlots'))),
  );
}

/** Banks after a week of RP is banked, overflow above bankCapWeeks × rate lost (the research step's step 1). */
export function bankAfterWeek(bank: number, rate: number, B: ResearchBalance): number {
  return Math.min(bank + rate, bankCap(rate, B));
}

/**
 * The projects that hold the research slots (M29 E1): the first `slots` queue entries that can progress this week,
 * that is startable (era, prerequisites, doctrine, cooldown) and with RP banked in their discipline, or already paid
 * for (they complete). A 0-RP item with an empty bank waits without holding a slot. Shared by the research step and
 * the queue actions (playtest M38 #2), so a reorder moves the slot at once.
 */
export function slotProjects(
  research: Pick<ResearchState, 'queue' | 'owned' | 'locked' | 'moonshots' | 'progress' | 'purchasedCount' | 'observed' | 'modifiers'>,
  banks: Readonly<Record<Discipline, number>>,
  slots: number,
  worldEra: number,
  tick: number,
  data: GameData,
  B: ResearchBalance,
  diff: Readonly<DifficultyMods>,
  victoryKnobs: Readonly<VictoryMoonshotKnobs>,
): TechNode[] {
  const index = techIndex(data);
  const active: TechNode[] = [];
  for (const id of research.queue) {
    if (active.length >= slots) break;
    const node = index.byId.get(id);
    if (!node || !isStartable(node, research, worldEra, tick, B)) continue;
    if (banks[node.discipline] > 0 || (research.progress[id] ?? 0) >= nodeCost(node, research, worldEra, B, diff, victoryKnobs) * (1 - COMPLETE_EPS)) {
      active.push(node);
    }
  }
  return active;
}

/** A discipline's bank cap: bankCapWeeks × max(rate, bankCapFloor). */
export function bankCap(rate: number, B: ResearchBalance): number {
  return B.bankCapWeeks * Math.max(rate, B.bankCapFloor);
}

/** research.lanes.openFrac above 1 switches lanes off (a bank can pass its cap in a claim week). */
export function lanesOn(B: ResearchBalance): boolean {
  return B.lanes.openFrac <= 1 && B.lanes.max > 0;
}

/**
 * M39 F2 overflow lanes (m39-living-market.md §F2, research §4 step 2), after the slots are filled. A lane keeps its node
 * while the node is queued and startable (a drained bank does not close it: no flicker); a lane whose node holds a
 * slot this week stays but does not run twice. Then, while fewer than lanes.max lanes are open, each discipline with no
 * lane and no active slot whose bank is ≥ openFrac × its cap opens a lane on its first startable queued node that holds
 * no slot. Returns the lanes and the nodes they run this week (kept lanes, then new ones, each in discipline order).
 */
export function laneProjects(
  research: Pick<ResearchState, 'queue' | 'owned' | 'locked' | 'moonshots' | 'lanes'>,
  banks: Readonly<Record<Discipline, number>>,
  rates: Readonly<Record<Discipline, number>>,
  slotNodes: readonly TechNode[],
  worldEra: number,
  tick: number,
  data: GameData,
  B: ResearchBalance,
): { lanes: Record<Discipline, string | null>; nodes: TechNode[] } {
  const prev = research.lanes;
  const on = lanesOn(B);
  let any = false;
  for (const d of DISCIPLINE_LIST) if (prev[d] !== null) any = true;
  if (!on && !any) return { lanes: prev, nodes: [] };
  const index = techIndex(data);
  const lanes = { ...prev };
  const nodes: TechNode[] = [];
  const inSlot = (id: string): boolean => slotNodes.some((n) => n.id === id);
  let open = 0;
  for (const d of DISCIPLINE_LIST) {
    const id = lanes[d];
    if (id === null) continue;
    const node = index.byId.get(id);
    if (!node || node.discipline !== d || !research.queue.includes(id) || !isStartable(node, research, worldEra, tick, B)) {
      lanes[d] = null;
      continue;
    }
    open += 1;
    if (!inSlot(id)) nodes.push(node);
  }
  if (on) {
    for (const d of DISCIPLINE_LIST) {
      if (open >= B.lanes.max) break;
      if (lanes[d] !== null || slotNodes.some((n) => n.discipline === d)) continue;
      if (banks[d] < B.lanes.openFrac * bankCap(rates[d], B)) continue;
      for (const qid of research.queue) {
        const node = index.byId.get(qid);
        if (!node || node.discipline !== d || inSlot(qid) || !isStartable(node, research, worldEra, tick, B)) continue;
        lanes[d] = qid;
        nodes.push(node);
        open += 1;
        break;
      }
    }
  }
  let same = true;
  for (const d of DISCIPLINE_LIST) if (lanes[d] !== prev[d]) same = false;
  return { lanes: same ? prev : lanes, nodes };
}

/**
 * The research slots after a queue change (playtest M38 #2): the projects the research step will run this week, from
 * the banks as they will stand once this week's RP is banked. The step recomputes them from the same rule, so this
 * only makes a reorder or "Research now" show (and count, for event effects resolved this week) at once.
 */
export function activeAfterQueueChange(state: Pick<GameState, 'research' | 'company' | 'world' | 'tick' | 'victory'>, data: GameData, balance: DeepReadonly<Balance>, diff: Readonly<DifficultyMods>): string[] {
  const B = balance.research;
  const r = state.research;
  if (r.queue.length === 0) return [];
  let researchers = 0;
  for (const e of state.company.staff) if (e.role === 'researcher') researchers += 1;
  const banks = { ...r.banks };
  for (const d of DISCIPLINE_LIST) banks[d] = bankAfterWeek(banks[d], state.company.rpRate[d], B);
  const slots = researchSlotCount(researchers, r.modifiers, B);
  return slotProjects(r, banks, slots, state.world.era, state.tick, data, B, diff, victoryMoonshotKnobs(state, balance)).map((n) => n.id);
}

/**
 * Weekly breakthrough chance of one active project (research §4.4):
 * min(btMax, btBase × (1 + btStarWeight × min(btStarCap, stars)) × (1 + btDesignWeight × designShare) × M).
 */
export function breakthroughChance(
  stars: number,
  designShare: number,
  mods: Readonly<Partial<ModifierTable>>,
  B: ResearchBalance,
): number {
  return Math.min(
    B.btMax,
    B.btBase *
      (1 + B.btStarWeight * Math.min(B.btStarCap, stars)) *
      (1 + B.btDesignWeight * designShare) *
      modOf(mods, 'breakthroughChance'),
  );
}

/**
 * Acquires nodes outside the research step (M&A, finance.md §4 — research's `acquireNode`): each node the
 * player neither owns nor has locked, and that isn't a doctrine, becomes owned at this tick, counts toward
 * `purchasedCount` (that is the cost of buying), leaves the queue and progress, and its effects apply (the
 * cache is recomputed once). Returns the new state and the ids actually acquired.
 */
export function acquireNodes(state: GameState, ids: readonly string[], data: GameData): { state: GameState; acquired: string[] } {
  const r = state.research;
  const tech = techIndex(data);
  const acquired: string[] = [];
  let owned: Record<string, number> | null = null;
  for (const id of ids) {
    const node = tech.byId.get(id);
    if (!node || node.type === 'doctrine' || r.owned[id] !== undefined || r.locked[id] !== undefined || owned?.[id] !== undefined) continue;
    owned ??= { ...r.owned };
    owned[id] = state.tick;
    acquired.push(id);
  }
  if (!owned) return { state, acquired };
  const got = new Set(acquired);
  const progress = { ...r.progress };
  for (const id of acquired) delete progress[id];
  let bought = 0;
  for (const id of acquired) if (!tech.byId.get(id)?.starting) bought += 1;
  // Through the player fold, so the meta bonuses and the timed event modifiers survive the rebuild.
  const cache = playerCacheOf(state, data, owned);
  return {
    state: {
      ...state,
      research: {
        ...r,
        owned,
        purchasedCount: r.purchasedCount + bought,
        queue: r.queue.filter((id) => !got.has(id)),
        active: r.active.filter((id) => !got.has(id)),
        progress,
        modifiers: cache.modifiers,
        unlocked: cache.unlocked,
      },
    },
    acquired,
  };
}
