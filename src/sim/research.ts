// Research helpers (docs/specs/research.md §2–§4): node lookup, cost with breakdown, prerequisite checks
// and the derived cache (folded modifiers + unlocks). Shared by the research system, actions, createGame
// and selectors. Pure: no state is changed here.
import * as modifiersModule from './modifiers';
import type {
  Balance,
  BusinessModel,
  DeepReadonly,
  DifficultyMods,
  Effect,
  FeatureFlag,
  GameData,
  GameState,
  ModifierTable,
  ResearchState,
  ResearchUnlocks,
  TechNode,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { combineModifiers, foldModifiers, modOf } = modifiersModule;

export type ResearchBalance = DeepReadonly<Balance['research']>;

/** `BALANCE.victory.moonshot` knobs research applies to victory moonshots only (victory.md §6). */
export interface VictoryMoonshotKnobs {
  costMult: number;
  chanceAdd: number;
}

/** No change to victory moonshots (the default when a caller has no balance at hand). */
export const NEUTRAL_VICTORY_MOONSHOT: Readonly<VictoryMoonshotKnobs> = { costMult: 1, chanceAdd: 0 };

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

/**
 * Folds the effects of every owned node (in tech-tree order, so the result never depends on the order
 * nodes were acquired in) into the modifier table and the unlock lists.
 */
export function deriveResearchCache(
  owned: Readonly<Record<string, number>>,
  data: GameData,
): { modifiers: ModifierTable; unlocked: ResearchUnlocks } {
  const lists: (readonly Effect[])[] = [];
  // Sets keep first-seen order and dedupe in O(1) (rivals refold on every completion, with hundreds of unlocks).
  const components = new Set<string>();
  const categories = new Set<string>();
  const businessModels = new Set<BusinessModel>();
  const segments = new Set<string>();
  const features = new Set<FeatureFlag>();
  for (const node of data.techTree) {
    if (owned[node.id] === undefined) continue;
    lists.push(node.effects);
    for (const e of node.effects) {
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
  return {
    modifiers: foldModifiers(lists),
    unlocked: { components: [...components], categories: [...categories], businessModels: [...businessModels], segments: [...segments], features: [...features] },
  };
}

/**
 * The player's research cache: owned nodes folded (deriveResearchCache), with the timed event modifiers
 * (`events.tempMods`) combined into `modifiers` (events-eras.md §2: mod() = techs ⊗ event modifiers).
 */
export function playerResearchCache(
  owned: Readonly<Record<string, number>>,
  tempMods: Readonly<Partial<ModifierTable>> | undefined,
  data: GameData,
): { modifiers: ModifierTable; unlocked: ResearchUnlocks } {
  const cache = deriveResearchCache(owned, data);
  return tempMods ? { modifiers: combineModifiers(cache.modifiers, tempMods), unlocked: cache.unlocked } : cache;
}

/** Recomputes the modifier/unlock cache from owned nodes and event modifiers (use after loading a save with new content). */
export function recomputeResearchCache(state: GameState, data: GameData): GameState {
  const { modifiers, unlocked } = playerResearchCache(state.research.owned, state.events.tempMods, data);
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
