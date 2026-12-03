// Rival helpers (docs/specs/rivals.md): content indexes, rival research (startable, cost, acquiring
// nodes), product design, pool scoring, product construction, founding a rival and absorbing one.
// Pure functions shared by the rivals system, createGame, actions and selectors. No state is changed here.
import * as mathModule from './math';
import * as marketModule from './market';
import * as modifiersModule from './modifiers';
import * as productsModule from './products';
import type { ContentIndex, MarketBalance } from './products';
import * as researchModule from './research';
import type { ResearchBalance } from './research';
import * as scaleModule from './scale';
import * as typesModule from './types';
import type {
  Balance,
  BusinessModel,
  Component,
  DeepReadonly,
  Discipline,
  FeatureDim,
  GameData,
  GameState,
  ModifierTable,
  ProductCategory,
  RivalArchetype,
  RivalArchetypeDef,
  RivalProduct,
  RivalState,
  Rng,
  Segment,
  TechNode,
} from './types';
import type { RivalArchBalance } from '../data/balance';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { choosePlatform, driftedParams } = marketModule;
const { modOf, neutralModifiers } = modifiersModule;
const { categoryInEra, componentsOf, contentIndex, devRequiredFor, emptyMarketResult, eraAt, featureDims, isLiveStage, obsFactor, unitCostOf } = productsModule;
const { deriveResearchCache, techIndex } = researchModule;
const { eraScale } = scaleModule;
const { DISCIPLINES, FEATURE_DIMS } = typesModule;

export type RivalsBalance = DeepReadonly<Balance['rivals']>;
export type ArchBalance = DeepReadonly<RivalArchBalance>;
type Mods = Readonly<Partial<ModifierTable>>;

export const RIVAL_ARCHETYPES: readonly RivalArchetype[] = ['incumbent', 'fastFollower', 'blitzscaler', 'openCollective', 'hardwareTitan'];

// --- content indexes ----------------------------------------------------------------------------------

export interface RivalContentIndex {
  /** componentId → the first tech node that unlocks it. */
  unlockNodeOf: ReadonlyMap<string, string>;
  /** categoryId → the first tech node that unlocks it. */
  categoryNodeOf: ReadonlyMap<string, string>;
  /** archetype → discipline → its nodePriority entries of that discipline, in order. */
  priorityByDisc: ReadonlyMap<RivalArchetype, ReadonlyMap<Discipline, readonly TechNode[]>>;
  /** discipline → every non-starting, non-moonshot node (fallback targets). */
  nodesByDisc: ReadonlyMap<Discipline, readonly TechNode[]>;
  /** categoryId → components usable in it. */
  compsByCat: ReadonlyMap<string, readonly Component[]>;
  /** archetype → content definition. */
  defs: ReadonlyMap<RivalArchetype, RivalArchetypeDef>;
  /** archetype → its nodePriority resolved to nodes (unknown ids and moonshots dropped). */
  priority: ReadonlyMap<RivalArchetype, readonly TechNode[]>;
  /** Moonshots that win the game (rivals only target them with the moonshotAttemptChance lever on). */
  victoryMoonshots: readonly TechNode[];
}

const RIVAL_INDEX = new WeakMap<object, RivalContentIndex>();

/** Lookups the rivals need, built once per GameData object. */
export function rivalIndex(data: GameData): RivalContentIndex {
  const hit = RIVAL_INDEX.get(data);
  if (hit) return hit;
  const tech = techIndex(data);
  const unlockNodeOf = new Map<string, string>();
  const categoryNodeOf = new Map<string, string>();
  for (const n of data.techTree) {
    for (const e of n.effects) {
      if (e.kind === 'unlockComponent' && !unlockNodeOf.has(e.componentId)) unlockNodeOf.set(e.componentId, n.id);
      if (e.kind === 'unlockCategory' && !categoryNodeOf.has(e.categoryId)) categoryNodeOf.set(e.categoryId, n.id);
    }
  }
  const compsByCat = new Map<string, Component[]>();
  for (const c of data.components) {
    for (const cat of c.categories) {
      const list = compsByCat.get(cat);
      if (list) list.push(c);
      else compsByCat.set(cat, [c]);
    }
  }
  const defs = new Map<RivalArchetype, RivalArchetypeDef>();
  const priority = new Map<RivalArchetype, TechNode[]>();
  const priorityByDisc = new Map<RivalArchetype, Map<Discipline, TechNode[]>>();
  for (const d of data.rivalArchetypes) {
    defs.set(d.id, d);
    const nodes: TechNode[] = [];
    const byDisc = new Map<Discipline, TechNode[]>(DISCIPLINES.map((x) => [x, []]));
    for (const id of d.nodePriority) {
      const n = tech.byId.get(id);
      if (n && n.type !== 'moonshot') {
        nodes.push(n);
        byDisc.get(n.discipline)?.push(n);
      }
    }
    priority.set(d.id, nodes);
    priorityByDisc.set(d.id, byDisc);
  }
  const nodesByDisc = new Map<Discipline, TechNode[]>(DISCIPLINES.map((x) => [x, []]));
  for (const n of data.techTree) if (n.type !== 'moonshot' && !n.starting) nodesByDisc.get(n.discipline)?.push(n);
  const victoryMoonshots = data.techTree.filter((n) => n.type === 'moonshot' && (n.moonshot?.victory ?? null) !== null);
  const index: RivalContentIndex = { unlockNodeOf, categoryNodeOf, priorityByDisc, nodesByDisc, compsByCat, defs, priority, victoryMoonshots };
  RIVAL_INDEX.set(data, index);
  return index;
}

// --- research ------------------------------------------------------------------------------------------

/** research.md §4 startable rules applied to a rival's own owned/locked nodes; moonshots never. */
export function rivalStartable(node: TechNode, r: Pick<RivalState, 'owned' | 'locked'>, era: number, R: ResearchBalance): boolean {
  if (node.type === 'moonshot') return false;
  if (r.owned[node.id] !== undefined || r.locked[node.id] !== undefined) return false;
  if (era < node.prereqs.era || node.era > era + R.maxEraAhead) return false;
  for (const id of node.prereqs.all) if (r.owned[id] === undefined) return false;
  if (node.prereqs.any.length > 0) {
    let any = false;
    for (const id of node.prereqs.any) {
      if (r.owned[id] !== undefined) {
        any = true;
        break;
      }
    }
    if (!any) return false;
  }
  return true;
}

/**
 * A victory moonshot a rival may target (moonshotAttemptChance lever): prerequisites by its own nodes, the
 * era rules, not owned, and not cooling down after a failed attempt.
 */
export function rivalMoonshotStartable(node: TechNode, r: Pick<RivalState, 'owned' | 'locked' | 'moonshotCooldown'>, era: number, tick: number, R: ResearchBalance): boolean {
  if (node.type !== 'moonshot' || !node.moonshot || node.moonshot.victory === null) return false;
  if (r.owned[node.id] !== undefined || r.locked[node.id] !== undefined || (r.moonshotCooldown[node.id] ?? 0) > tick) return false;
  if (era < node.prereqs.era || node.era > era + R.maxEraAhead) return false;
  for (const id of node.prereqs.all) if (r.owned[id] === undefined) return false;
  return node.prereqs.any.length === 0 || node.prereqs.any.some((id) => r.owned[id] !== undefined);
}

/** A rival's moonshot success chance: min(maxChance, successBase + Σ related bonuses it owns + M_r('moonshotChance')). */
export function rivalMoonshotChance(node: TechNode, r: Pick<RivalState, 'owned' | 'modifiers'>): number {
  const m = node.moonshot;
  if (!m) return 0;
  let chance = m.successBase + modOf(r.modifiers, 'moonshotChance');
  for (const rel of m.related) if (r.owned[rel.nodeId] !== undefined) chance += rel.bonus;
  return clamp(chance, 0, m.maxChance);
}

/**
 * cost_r(n) = baseCost × eraMult[n.era] × (1 + k × purchasedCount) × obs_r × ahead × M_r('researchCost'),
 * obs_r = 1 − (seen ? arch.obsDiscount : 0) − (copyNeed ? copyDiscount : 0) (rivals.md §3.4); moonshots
 * also × M_r('moonshotCost').
 */
export function rivalNodeCost(
  node: TechNode,
  r: Pick<RivalState, 'purchasedCount' | 'modifiers'>,
  seen: boolean,
  copyNeed: boolean,
  era: number,
  R: ResearchBalance,
  arch: ArchBalance,
  B: RivalsBalance,
): number {
  const eraMult = eraAt(R.eraMult, node.era);
  const scaling = 1 + R.k * r.purchasedCount;
  const obs = Math.max(0, 1 - (seen ? arch.obsDiscount : 0) - (copyNeed ? B.copyDiscount : 0));
  const ahead = node.era > era ? R.aheadMult : 1;
  const moonshot = node.type === 'moonshot' ? modOf(r.modifiers, 'moonshotCost') : 1;
  return node.baseCost * eraMult * scaling * obs * ahead * modOf(r.modifiers, 'researchCost') * moonshot;
}

/** True if the player or any rival other than `selfId` owns `nodeId`. */
export function nodeSeen(nodeId: string, playerOwned: Readonly<Record<string, number>>, rivals: readonly RivalState[], selfId: string): boolean {
  if (playerOwned[nodeId] !== undefined) return true;
  for (const o of rivals) if (o.id !== selfId && o.owned[nodeId] !== undefined) return true;
  return false;
}

/** Rival modifier tables and unlocks refolded from `owned` (loading a save; content may have changed). */
export function recomputeRivalCaches(state: GameState, data: GameData): GameState {
  if (state.rivals.length === 0) return state;
  const rivals = state.rivals.map((r) => {
    const cache = deriveResearchCache(r.owned, data);
    const { components, categories, businessModels, segments } = cache.unlocked;
    return { ...r, modifiers: cache.modifiers, unlocked: { components, categories, businessModels, segments } };
  });
  return { ...state, rivals };
}

/**
 * Adds nodes to a rival: owned at `tick`, purchasedCount (non-starting), doctrine lock-out of siblings
 * (for this rival only), and its modifier/unlock cache refolded once. Products' dims are marked for
 * recomputation when obsolescence or unit-cost modifiers change.
 */
export function withNodes(r: RivalState, nodes: readonly TechNode[], tick: number, data: GameData): RivalState {
  if (nodes.length === 0) return r;
  const tech = techIndex(data);
  // A key-by-key copy: same keys and order as a spread, but much cheaper for these large dictionary-mode records.
  const owned: Record<string, number> = {};
  for (const id in r.owned) owned[id] = r.owned[id] as number;
  let locked = r.locked;
  let doctrines = r.doctrines;
  // Progress entries to drop (completed nodes and locked-out siblings). `progress` is rebuilt without them
  // rather than copied and `delete`d: deleting turns it into a slow dictionary-mode object, and rivals copy
  // it every week.
  const drop = new Set<string>();
  let bought = 0;
  for (const node of nodes) {
    if (owned[node.id] !== undefined) continue;
    owned[node.id] = tick;
    drop.add(node.id);
    if (!node.starting) bought += 1;
    if (node.type === 'doctrine' && node.doctrineGroup !== null) {
      const group = node.doctrineGroup;
      doctrines = { ...doctrines, [group]: node.id };
      locked = { ...locked };
      for (const sib of tech.groupOptions.get(group) ?? []) {
        if (sib === node.id) continue;
        locked[sib] = group;
        drop.add(sib);
      }
    }
  }
  const progress: Record<string, number> = {};
  for (const id in r.progress) if (!drop.has(id)) progress[id] = r.progress[id] as number;
  const cache = deriveResearchCache(owned, data);
  const { components, categories, businessModels, segments } = cache.unlocked;
  const dirty =
    modOf(cache.modifiers, 'obsolescence') !== modOf(r.modifiers, 'obsolescence') ||
    modOf(cache.modifiers, 'unitCost') !== modOf(r.modifiers, 'unitCost');
  return {
    ...r,
    owned,
    locked,
    doctrines,
    progress,
    purchasedCount: r.purchasedCount + bought,
    modifiers: cache.modifiers,
    unlocked: { components, categories, businessModels, segments },
    products: dirty ? r.products.map((p) => ({ ...p, dimsEraF: -1 })) : r.products,
  };
}

/** Whether a rival may take `node` given what it owns (prereqs, era, doctrine locks). */
function seedable(node: TechNode, owned: Readonly<Record<string, number>>, locked: Readonly<Record<string, string>>, maxEra: number): boolean {
  if (node.type === 'moonshot' || node.era > maxEra || owned[node.id] !== undefined || locked[node.id] !== undefined) return false;
  for (const id of node.prereqs.all) if (owned[id] === undefined) return false;
  return node.prereqs.any.length === 0 || node.prereqs.any.some((id) => owned[id] !== undefined);
}

/**
 * The first `count` nodePriority nodes of era ≤ maxEra a rival can take in order (each entry's prereqs
 * already owned), as a head start (setup: headStart; entrants: more, rivals.md §3.10).
 */
export function seedNodes(def: RivalArchetypeDef, owned: Readonly<Record<string, number>>, maxEra: number, count: number, data: GameData): TechNode[] {
  const list = rivalIndex(data).priority.get(def.id) ?? [];
  const tech = techIndex(data);
  const have: Record<string, number> = { ...owned };
  const locked: Record<string, string> = {};
  const out: TechNode[] = [];
  let progressed = true;
  while (out.length < count && progressed) {
    progressed = false;
    for (const node of list) {
      if (out.length >= count) break;
      if (!seedable(node, have, locked, maxEra)) continue;
      have[node.id] = 0;
      out.push(node);
      progressed = true;
      if (node.type === 'doctrine' && node.doctrineGroup !== null) {
        for (const sib of tech.groupOptions.get(node.doctrineGroup) ?? []) if (sib !== node.id) locked[sib] = node.doctrineGroup;
      }
    }
  }
  return out;
}

/** Number of nodePriority entries of era < E (entrants' tech budget, rivals.md §3.10). */
export function priorityCountBelow(def: RivalArchetypeDef, era: number, data: GameData): number {
  let n = 0;
  for (const node of rivalIndex(data).priority.get(def.id) ?? []) if (node.era < era) n += 1;
  return n;
}

// --- products: design, model, host, build -------------------------------------------------------------

/** Σ_d w_d × score_d × obsFactor(c.era): how much a segment values a component now. */
function componentValue(c: Component, fw: Readonly<Record<FeatureDim, number>>, eraF: number, obsolescence: number, K: MarketBalance): number {
  const f = obsFactor(c.era, eraF, obsolescence, K);
  let v = 0;
  for (const d of FEATURE_DIMS) {
    const s = c.scores[d];
    if (s !== undefined) v += (fw[d] ?? 0) * s;
  }
  return v * f;
}

/** Membership sets of unlocked-id arrays (pure cache keyed by the array, which a rival replaces when it changes). */
const ID_SETS = new WeakMap<readonly string[], ReadonlySet<string>>();
function idSet(ids: readonly string[]): ReadonlySet<string> {
  let set = ID_SETS.get(ids);
  if (!set) {
    set = new Set(ids);
    ID_SETS.set(ids, set);
  }
  return set;
}

/**
 * Per slot the owned component that maximizes Σ_d w_d(s) × score_d × obsFactor (rivals.md §3.6b); optional
 * slots are filled when the rival owns something for them. Null if a required slot can't be filled.
 */
export function bestDesign(
  r: Pick<RivalState, 'unlocked' | 'modifiers'>,
  cat: ProductCategory,
  fw: Readonly<Record<FeatureDim, number>>,
  eraF: number,
  K: MarketBalance,
  data: GameData,
): string[] | null {
  const comps = rivalIndex(data).compsByCat.get(cat.id) ?? [];
  const obs = modOf(r.modifiers, 'obsolescence');
  const owned = idSet(r.unlocked.components);
  const out: string[] = [];
  for (const slot of cat.slots) {
    let best: Component | null = null;
    let bestV = -1;
    for (const c of comps) {
      if (c.slot !== slot.id || !owned.has(c.id)) continue;
      const v = componentValue(c, fw, eraF, obs, K);
      if (v > bestV) {
        bestV = v;
        best = c;
      }
    }
    if (best) out.push(best.id);
    else if (slot.required) return null;
  }
  return out;
}

/**
 * The components a rival can actually build `componentIds` with now (copies are designed from the
 * player's parts): owned parts are kept; a missing one is replaced by the rival's best owned part for
 * the same slot. Null while a required slot can't be filled.
 */
export function resolveDesign(
  r: Pick<RivalState, 'unlocked' | 'modifiers'>,
  cat: ProductCategory,
  componentIds: readonly string[],
  fw: Readonly<Record<FeatureDim, number>>,
  eraF: number,
  K: MarketBalance,
  data: GameData,
): string[] | null {
  const index = contentIndex(data);
  let missing = false;
  for (const id of componentIds) if (!r.unlocked.components.includes(id)) missing = true;
  if (!missing) return componentIds.slice();
  const best = bestDesign(r, cat, fw, eraF, K, data);
  const bySlot = new Map<string, string>();
  for (const id of best ?? []) {
    const c = index.components.get(id);
    if (c) bySlot.set(c.slot, id);
  }
  const out: string[] = [];
  for (const slot of cat.slots) {
    const own = componentIds.find((id) => index.components.get(id)?.slot === slot.id && r.unlocked.components.includes(id));
    const sub = own ?? bySlot.get(slot.id);
    if (sub !== undefined) out.push(sub);
    else if (slot.required) return null;
  }
  return out;
}

/** F = Σ_d w_d × dims_d of a build. */
export function featureValue(dims: Readonly<Record<FeatureDim, number>>, fw: Readonly<Record<FeatureDim, number>>): number {
  let f = 0;
  for (const d of FEATURE_DIMS) f += (fw[d] ?? 0) * (dims[d] ?? 0);
  return f;
}

/** First modelPrefs entry the category allows and the rival has unlocked, else any allowed+unlocked model. */
export function modelFor(r: Pick<RivalState, 'unlocked'>, cat: ProductCategory, prefs: readonly BusinessModel[]): BusinessModel | null {
  const ok = (m: BusinessModel): boolean => m !== 'platformFees' && cat.businessModels.includes(m) && r.unlocked.businessModels.includes(m);
  for (const m of prefs) if (ok(m)) return m;
  for (const m of cat.businessModels) if (ok(m)) return m;
  return null;
}

/** Host for a hosted category: the rival's own biggest live host if `ownPlatform`, else choosePlatform. */
export function hostFor(
  state: Pick<GameState, 'research' | 'rivals' | 'products'>,
  r: Pick<RivalState, 'id' | 'products'>,
  cat: ProductCategory,
  ownPlatform: boolean,
  data: GameData,
  K: MarketBalance,
): string | null {
  if (cat.hostCategories.length === 0) return null;
  if (ownPlatform) {
    let best: RivalProduct | null = null;
    for (const p of r.products) {
      if (p.status === 'live' && cat.hostCategories.includes(p.categoryId) && (!best || p.installedBase + p.users > best.installedBase + best.users)) best = p;
    }
    if (best) return best.id;
  }
  return choosePlatform(state, data, K, cat.id, r.id);
}

export interface RivalBuild {
  dims: Record<FeatureDim, number>;
  unitCost: number;
}

/** Obsolescence-adjusted feature scores and unit cost of a rival build (its own M_r modifiers). */
export function rivalBuild(componentIds: readonly string[], eraF: number, mods: Mods, K: MarketBalance, index: ContentIndex): RivalBuild {
  const comps = componentsOf(componentIds, index);
  return { dims: featureDims(comps, eraF, modOf(mods, 'obsolescence'), K), unitCost: unitCostOf(comps, eraF, modOf(mods, 'unitCost'), K) };
}

function zeroDims(): Record<FeatureDim, number> {
  const out = {} as Record<FeatureDim, number>;
  for (const d of FEATURE_DIMS) out[d] = 0;
  return out;
}

export interface NewRivalProduct {
  id: string;
  name: string;
  ownerId: string;
  cat: ProductCategory;
  targetSegmentId: string;
  componentIds: string[];
  model: BusinessModel;
  qualityTarget: number;
  basePrice: number;
  platformId: string | null;
  tick: number;
  readyTick: number;
  copyOf: string | null;
  predecessorId: string | null;
}

/** A rival product in development (market fields neutral until launch). */
export function newRivalProduct(o: NewRivalProduct, P: DeepReadonly<Balance['products']>, data: GameData): RivalProduct {
  const index = contentIndex(data);
  return {
    id: o.id,
    name: o.name,
    ownerId: o.ownerId,
    categoryId: o.cat.id,
    targetSegmentId: o.targetSegmentId,
    dims: zeroDims(),
    quality: o.qualityTarget,
    price: o.basePrice,
    businessModel: o.model,
    platformId: o.platformId,
    marketingBudget: 0,
    awareness: 0,
    freshness: 1,
    installedBase: 0,
    users: 0,
    brand: { consumer: 0, enterprise: 0 },
    brandMod: { consumer: 0, enterprise: 0 },
    salesPower: 0,
    marketingPower: 0,
    unitCost: 0,
    launchedTick: null,
    last: emptyMarketResult(),
    componentIds: o.componentIds,
    qualityTarget: o.qualityTarget,
    status: 'development',
    devRequired: devRequiredFor(o.cat, componentsOf(o.componentIds, index), o.qualityTarget, P),
    devProgress: 0,
    basePrice: o.basePrice,
    priceWarUntil: -1,
    lastHostCheck: o.tick,
    copyOf: o.copyOf,
    readyTick: o.readyTick,
    shareFast: 0,
    shareSlow: 0,
    predecessorId: o.predecessorId,
    dimsEraF: -1,
    playerAhead: false,
  };
}

/**
 * Product display name: "<Rival> <Category>"; "<Rival> <Category> (<Segment>)" when the rival already has
 * that name; a new version counts up ("… 2", "… 3").
 */
export function rivalProductName(
  r: Pick<RivalState, 'name' | 'products'>,
  cat: ProductCategory,
  predecessor: RivalProduct | null,
  segment: Pick<Segment, 'name'> | null = null,
): string {
  if (predecessor) {
    const m = /^(.*?)(?: (\d+))?$/.exec(predecessor.name);
    const base = m?.[1] ?? predecessor.name;
    const n = m?.[2] !== undefined ? Number(m[2]) : 1;
    return `${base} ${n + 1}`;
  }
  const plain = `${r.name.split(' ')[0] ?? r.name} ${cat.name}`;
  const taken = (name: string): boolean => r.products.some((p) => p.name === name || p.name.startsWith(`${name} `));
  if (!taken(plain) || !segment) return plain;
  return `${plain} (${segment.name})`;
}

// --- pool scoring (rivals.md §3.6b) ----------------------------------------------------------------------

/** World view the planner reads: live products by category (prices, shares), host lookups. */
export interface PlanWorld {
  state: Pick<GameState, 'research' | 'rivals' | 'products' | 'world' | 'market' | 'tick'>;
  data: GameData;
  balance: DeepReadonly<Balance>;
  era: number;
  eraF: number;
  /** categoryId → { mean live price, top share per segment }. */
  catStats: Map<string, { priceSum: number; n: number; top: Map<string, number> }>;
  /** (segment, category) of the player's top-revenue live product if its target share ≥ bestShareMin. */
  playerBest: { segmentId: string; categoryId: string } | null;
}

/** Collects live-product prices and top shares per category, and the player's best pool. */
export function planWorld(
  state: Pick<GameState, 'research' | 'rivals' | 'products' | 'world' | 'market' | 'tick'>,
  data: GameData,
  balance: DeepReadonly<Balance>,
): PlanWorld {
  const catStats: PlanWorld['catStats'] = new Map();
  const add = (categoryId: string, price: number, shares: Readonly<Record<string, number>>): void => {
    let st = catStats.get(categoryId);
    if (!st) {
      st = { priceSum: 0, n: 0, top: new Map() };
      catStats.set(categoryId, st);
    }
    st.priceSum += price;
    st.n += 1;
    for (const seg in shares) {
      const v = shares[seg] ?? 0;
      if (v > (st.top.get(seg) ?? 0)) st.top.set(seg, v);
    }
  };
  let best: { segmentId: string; categoryId: string; revenue: number; share: number } | null = null;
  for (const p of state.products) {
    if (!isLiveStage(p.stage)) continue;
    add(p.categoryId, p.price, p.last.shareBySegment);
    if (!best || p.last.revenue > best.revenue) {
      best = { segmentId: p.targetSegmentId, categoryId: p.categoryId, revenue: p.last.revenue, share: p.last.shareBySegment[p.targetSegmentId] ?? 0 };
    }
  }
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) if (p.status === 'live') add(p.categoryId, p.price, p.last.shareBySegment);
  }
  const era = state.world.era;
  const playerBest = best && best.share >= balance.rivals.bestShareMin ? { segmentId: best.segmentId, categoryId: best.categoryId } : null;
  return { state, data, balance, era, eraF: era + state.world.eraProgress, catStats, playerBest };
}

export interface PoolChoice {
  segment: Segment;
  cat: ProductCategory;
  score: number;
  componentIds: string[];
  model: BusinessModel;
  platformId: string | null;
}

/**
 * Every feasible pool for a rival to enter, best first: category unlocked & in era, segment targetable,
 * a design and a model exist, a host is live, no own product there; score per rivals.md §3.6b.
 */
export function rankPools(r: RivalState, arch: ArchBalance, def: RivalArchetypeDef, w: PlanWorld, aggr: number): PoolChoice[] {
  const K = w.balance.market;
  const index = contentIndex(w.data);
  const hostCache = new Map<string, string | null>();
  const out: PoolChoice[] = [];
  for (const seg of w.data.segments) {
    if (seg.eras.length === 0) continue;
    const segPref = def.segmentPrefs[seg.id] ?? 0;
    if (segPref <= 0) continue;
    if (seg.requiresUnlock && !r.unlocked.segments.includes(seg.id)) continue;
    const params = driftedParams(seg, w.era, w.state.world.eraProgress, K);
    const size = w.state.market.segments[seg.id]?.size ?? 0;
    for (const catId of Object.keys(params.categoryMix)) {
      const mix = params.categoryMix[catId] ?? 0;
      const catPref = def.categoryPrefs[catId] ?? 0;
      if (mix <= 0 || catPref <= 0 || !r.unlocked.categories.includes(catId)) continue;
      const cat = index.categories.get(catId);
      if (!cat || !categoryInEra(cat, w.era)) continue;
      if (r.products.some((p) => p.categoryId === catId && p.targetSegmentId === seg.id)) continue;
      const model = modelFor(r, cat, def.modelPrefs);
      if (!model) continue;
      const componentIds = bestDesign(r, cat, params.featureWeights, w.eraF, K, w.data);
      if (!componentIds) continue;
      let platformId: string | null = null;
      if (cat.hostCategories.length > 0) {
        if (!hostCache.has(catId)) hostCache.set(catId, hostFor(w.state, r, cat, arch.ownPlatform, w.data, K));
        platformId = hostCache.get(catId) ?? null;
        if (platformId === null) continue;
      }
      const ref = eraAt(cat.refPrice, w.era);
      const st = w.catStats.get(catId);
      const avgPrice = st && st.n > 0 ? st.priceSum / st.n : ref;
      const topShare = st?.top.get(seg.id) ?? 0;
      const isBest = w.playerBest !== null && w.playerBest.segmentId === seg.id && w.playerBest.categoryId === catId;
      const score =
        size *
        mix *
        catPref *
        segPref *
        (1 + arch.risk * (cat.eraFrom === w.era ? 1 : 0)) *
        (1 + arch.marginHunt * Math.max(0, ref > 0 ? avgPrice / ref - 1 : 0)) *
        Math.max(0, 1 - arch.crowdAversion * topShare) *
        (isBest ? 1 + arch.enterBest * aggr : 1);
      if (score > 0) out.push({ segment: seg, cat, score, componentIds, model, platformId });
    }
  }
  out.sort((a, b) => b.score - a.score || (a.segment.id < b.segment.id ? -1 : a.segment.id > b.segment.id ? 1 : a.cat.id < b.cat.id ? -1 : 1));
  return out;
}

/** List price of a new design: ref × priceMult × (1 + noise); 0 for ad-funded products. */
export function listPrice(cat: ProductCategory, model: BusinessModel, era: number, priceMult: number, noise: number): number {
  if (model === 'ads') return 0;
  return Math.max(0, eraAt(cat.refPrice, era) * priceMult * (1 + noise));
}

// --- founding a rival ---------------------------------------------------------------------------------------

export interface FoundRivalInput {
  id: string;
  name: string;
  archetype: RivalArchetype;
  tick: number;
  /** 0-based order among the rivals founded together (plan stagger). */
  order: number;
  entrant: boolean;
  /** Product ids are allocated from here (state.nextId); the next free one is returned. */
  nextId: number;
  diff: { rivalCashMult: number; rivalCompetence: number };
}

/** Neutral per-discipline record. */
export function perDiscipline<T>(make: (d: Discipline) => T): Record<Discipline, T> {
  const out = {} as Record<Discipline, T>;
  for (const d of DISCIPLINES) out[d] = make(d);
  return out;
}

/**
 * A rival as founded (rivals.md §2 setup, §3.10 entrants): starting + head-start nodes (entrants: plus a
 * share of the earlier eras' priority nodes), cash, capacity at its share of world spend, and its first
 * live product(s) in the best pools. Returns the rival, the nodes it owns beyond the starting set
 * (research.observed) and the next free id.
 */
export function foundRival(
  state: Pick<GameState, 'research' | 'rivals' | 'products' | 'world' | 'market' | 'tick'>,
  input: FoundRivalInput,
  data: GameData,
  balance: DeepReadonly<Balance>,
  rng: Rng,
): { rival: RivalState; seeded: TechNode[]; nextId: number } {
  const B = balance.rivals;
  const K = balance.market;
  const arch = B.arch[input.archetype];
  const def = rivalIndex(data).defs.get(input.archetype);
  const era = state.world.era;
  const W = balance.time.weeksPerYear;
  let sizeTotal = 0;
  for (const id in state.market.segments) sizeTotal += state.market.segments[id]?.size ?? 0;
  const capFrac = input.entrant ? B.entrantFrac : 1;
  const capacity = (arch.startCapShare * sizeTotal * capFrac) / W;

  const base: RivalState = {
    id: input.id,
    name: input.name,
    archetype: input.archetype,
    status: 'active',
    foundedTick: input.tick,
    endedTick: null,
    acquiredBy: null,
    cash: arch.startCash * eraScale(era, balance) * input.diff.rivalCashMult,
    negativeCashWeeks: 0,
    revenueEma: 0,
    cogsEma: 0,
    revQ: [],
    valuation: 0,
    scale: B.scaleMin,
    capacity,
    demandEma: capacity,
    spend: { rd: 0, dev: 0, marketing: 0, sales: 0, fulfillment: 0, overhead: 0, total: 0 },
    rpRate: perDiscipline(() => 0),
    dpRate: 0,
    salesPower: 0,
    banks: perDiscipline(() => 0),
    targets: perDiscipline(() => null),
    progress: {},
    owned: {},
    purchasedCount: 0,
    doctrines: {},
    locked: {},
    modifiers: neutralModifiers(),
    unlocked: { components: [], categories: [], businessModels: [], segments: [] },
    reputation: { ...arch.rep },
    products: [],
    grudge: 0,
    rpBoost: 0,
    distressOffered: false,
    raises: 0,
    nextPlanTick: input.tick + B.planStagger * input.order,
    cooldownUntil: { priceWar: 0, poach: 0, patent: 0, offer: 0, copy: 0, absorb: 0, playerPoach: 0 },
    stats: { launched: 0, copies: 0, priceWars: 0, poaches: 0, suits: 0, acquisitions: 0 },
    copied: [],
    copyNeeds: [],
    moonshotCooldown: {},
  };
  let r = withNodes(base, data.techTree.filter((n) => n.starting), input.tick, data);
  let seeded: TechNode[] = [];
  if (def) {
    const count = input.entrant ? arch.headStart + Math.round(B.entrantTechFrac * priorityCountBelow(def, era, data)) : arch.headStart;
    seeded = seedNodes(def, r.owned, input.entrant ? Math.max(1, era - 1) : era, count, data);
    r = withNodes(r, seeded, input.tick, data);
  }

  // First live product(s) in the best pools.
  let nextId = input.nextId;
  if (def) {
    const w = planWorld({ ...state, rivals: [...state.rivals, r] }, data, balance);
    const pools = rankPools(r, arch, def, w, 1);
    const quality = arch.quality * (input.entrant ? B.entrantQualityMult : 1);
    const awareness = arch.startAwareness * (input.entrant ? B.entrantFrac : 1);
    const products: RivalProduct[] = [];
    const used = new Set<string>();
    const count = input.entrant ? 1 : arch.startProducts;
    for (const pool of pools) {
      if (products.length >= count) break;
      const key = `${pool.segment.id}|${pool.cat.id}`;
      if (used.has(key)) continue;
      used.add(key);
      const id = `rp-${nextId}`;
      nextId += 1;
      const basePrice = listPrice(pool.cat, pool.model, era, arch.priceMult, rng.normal(0, B.priceNoise));
      const p = newRivalProduct(
        {
          id,
          name: rivalProductName({ name: r.name, products }, pool.cat, null, pool.segment),
          ownerId: r.id,
          cat: pool.cat,
          targetSegmentId: pool.segment.id,
          componentIds: pool.componentIds,
          model: pool.model,
          qualityTarget: quality,
          basePrice,
          platformId: pool.platformId,
          tick: input.tick,
          readyTick: input.tick,
          copyOf: null,
          predecessorId: null,
        },
        balance.products,
        data,
      );
      const build = rivalBuild(p.componentIds, w.eraF, r.modifiers, K, contentIndex(data));
      products.push({
        ...p,
        status: 'live',
        devProgress: p.devRequired,
        quality,
        awareness,
        launchedTick: input.tick,
        dims: build.dims,
        unitCost: build.unitCost,
        dimsEraF: w.eraF,
        brand: { consumer: r.reputation.consumer, enterprise: r.reputation.enterprise },
      });
    }
    r = { ...r, products };
  }
  return { rival: { ...r, valuation: 0 }, seeded, nextId };
}

/** An unused company name for an archetype (falls back to a numbered one). */
export function rivalName(def: RivalArchetypeDef | undefined, taken: readonly RivalState[], rng: Rng): string {
  const names = def?.names ?? [];
  const used = new Set(taken.map((r) => r.name));
  const free = names.filter((n) => !used.has(n));
  if (free.length > 0) return rng.pick(free);
  const root = names[0] ?? 'Rival';
  let k = 2;
  while (used.has(`${root} ${k}`)) k += 1;
  return `${root} ${k}`;
}

/** Net weekly outflow (spend + COGS − revenue); ≤ 0 = profitable. */
export function rivalNetBurn(r: Pick<RivalState, 'spend' | 'cogsEma' | 'revenueEma'>): number {
  return r.spend.total + r.cogsEma - r.revenueEma;
}

/** Weeks of cash at the current net burn (Infinity when profitable). */
export function rivalRunway(r: Pick<RivalState, 'cash' | 'spend' | 'cogsEma' | 'revenueEma'>): number {
  const burn = rivalNetBurn(r);
  return burn <= 0 ? Infinity : r.cash / Math.max(1, burn);
}

/** rpPrice(E): $ per RP (researcher salary / era productivity × costOverhead), rivals.md §3.2; also prices acquired RP. */
export function rivalRpPrice(era: number, balance: DeepReadonly<Balance>): number {
  const econ = balance.economy;
  return ((econ.roleBaseSalary.researcher * eraAt(econ.wageIndex, era)) / eraAt(econ.eraProd, era)) * balance.rivals.costOverhead;
}

/** clamp(x, 0, grudgeMax). */
export function clampGrudge(g: number, B: RivalsBalance): number {
  return clamp(g, 0, B.grudgeMax);
}

// --- absorbing a rival (rivals.md §3.8) -----------------------------------------------------------------

/**
 * `buyer` absorbs `target`: pays target.valuation × (1 + arch_t.acqPremium), gains the target's nodes
 * (doctrines and nodes the buyer has locked are skipped; purchasedCount += new) and its products
 * (ownerId = buyer; overflow beyond maxProducts deleted lowest revenue first). The target is 'acquired'.
 */
export function absorbRival(
  buyer: RivalState,
  target: RivalState,
  tick: number,
  data: GameData,
  balance: DeepReadonly<Balance>,
): { buyer: RivalState; target: RivalState; price: number } {
  const B = balance.rivals;
  const price = target.valuation * (1 + B.arch[target.archetype].acqPremium);
  const tech = techIndex(data);
  const nodes: TechNode[] = [];
  for (const id in target.owned) {
    const n = tech.byId.get(id);
    if (!n || n.starting || n.type === 'doctrine' || buyer.owned[id] !== undefined || buyer.locked[id] !== undefined) continue;
    nodes.push(n);
  }
  let next = withNodes(buyer, nodes, tick, data);
  const moved = target.products.map((p) => ({ ...p, ownerId: buyer.id, dimsEraF: -1, predecessorId: null, copyOf: null }));
  let products = [...next.products, ...moved];
  const max = B.arch[buyer.archetype].maxProducts;
  if (products.length > max) {
    const keep = new Set(
      products
        .map((p, i) => ({ i, rev: p.last.revenue + p.last.feeRevenue }))
        .sort((a, b) => b.rev - a.rev || a.i - b.i)
        .slice(0, max)
        .map((x) => x.i),
    );
    products = products.filter((_, i) => keep.has(i));
  }
  next = {
    ...next,
    cash: next.cash - price + Math.max(0, target.cash),
    products,
    stats: { ...next.stats, acquisitions: next.stats.acquisitions + 1 },
    cooldownUntil: { ...next.cooldownUntil, absorb: tick + B.absorbCooldown },
  };
  return {
    buyer: next,
    target: { ...target, status: 'acquired', acquiredBy: buyer.id, endedTick: tick, products: [], cash: 0 },
    price,
  };
}
