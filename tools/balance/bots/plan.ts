// One run's strategy plan (docs/specs/bots.md §2, §4): the archetype variant, the doctrine draws and the ordered
// research targets. Pure function of (content, bot, RNG state): the same bot seed gives the same plan.
import type { Discipline, GameData, Rng, StrategyArchetype, TechNode } from '../../../src/sim';
import { DOCTRINE_DRAWS, DOCTRINE_DRAWS_GIVEN, HW_PRICING_VARIANT, MOONSHOT_E6, RESEARCH_LISTS, sprintExtras, VARIANTS } from './policy';
import type { StrategyId } from './policy';
import { ZERO_DISCIPLINES } from './common';

export type TargetKind = 'doctrine' | 'category' | 'component' | 'model' | 'segment' | 'node' | 'moonshot';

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
  bot: StrategyId;
  /** Archetype variant id (src/data/archetypes.ts). */
  archetypeId: string;
  /** Doctrine node ids drawn for this run (at most one per group), in doctrineGroups order. */
  doctrines: string[];
  targets: ResearchTarget[];
  /** The victory moonshot this run aims at (AI bot), else null. */
  moonshotTarget: string | null;
  /** Fallback researcher focus when the queue is empty (share of target options per discipline). */
  disciplineWeights: Record<Discipline, number>;
}

const KIND_ORDER: Record<TargetKind, number> = { doctrine: 0, category: 1, component: 2, model: 3, segment: 4, node: 5, moonshot: 6 };

function unlockIndex(data: GameData): Record<'category' | 'component' | 'model' | 'segment', Map<string, TechNode[]>> {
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

/** Draws one option per doctrine group (§4) and the variant. Exposed for the pick-rate test. */
export function drawDoctrines(data: GameData, bot: StrategyId, rng: Rng): { variant: string; doctrines: string[] } {
  // AI: the variant is drawn first; HW: its Pricing draw decides it; the others have one archetype.
  const variants = VARIANTS[bot];
  let variant = variants.length > 1 && bot !== 'hardware' ? rng.weighted(variants, (v) => v[1])[0] : (variants[0]?.[0] ?? '');
  const doctrines: string[] = [];
  const rows = DOCTRINE_DRAWS[bot];
  for (const g of data.doctrineGroups) {
    const given = DOCTRINE_DRAWS_GIVEN[bot]?.[g.id];
    const row = given && doctrines.includes(given.given) ? given.row : rows[g.id];
    if (!row) continue;
    let pick = rng.weighted(row, (o) => o[1])[0];
    if (bot === 'moonshot' && variant === 'quantum_hardware' && g.id === 'silicon') pick = 'hw_custom_silicon';
    if (pick === null) continue;
    doctrines.push(pick);
    if (bot === 'hardware' && g.id === 'pricing') variant = HW_PRICING_VARIANT[pick] ?? variant;
  }
  return { variant, doctrines };
}

/** Builds one run's plan for a strategy bot. Pure given (data, bot, rng state). */
export function buildPlan(data: GameData, bot: StrategyId, rng: Rng, sprintEra: number | null = null): StrategyPlan {
  const { variant, doctrines } = drawDoctrines(data, bot, rng);
  const archetype: StrategyArchetype | undefined = data.archetypes.find((a) => a.id === variant);
  if (!archetype) throw new Error(`Strategy bot "${bot}": archetype "${variant}" is not in the content`);
  const nodes = new Map(data.techTree.map((n) => [n.id, n]));
  const idx = unlockIndex(data);
  const targets: ResearchTarget[] = [];
  const seen = new Set<string>();
  const addTarget = (kind: TargetKind, ref: string, options: readonly TechNode[]): void => {
    const sorted = [...new Map(options.map((n) => [n.id, n])).values()].sort(byEraThenCost);
    const first = sorted[0];
    if (!first) return;
    const key = `${kind}|${ref}`;
    if (seen.has(key)) return;
    seen.add(key);
    targets.push({ kind, ref, options: sorted.map((n) => n.id), era: first.era });
  };
  for (const id of doctrines) {
    const n = nodes.get(id);
    if (n) addTarget('doctrine', id, [n]);
  }
  // M39 G: in a weekly sprint (sprintEra = its start era) the plan also researches the categories of the sprint
  // extras (no draws: the targets only add research, so the rest of the plan is the same).
  const sprintCats = sprintEra === null ? [] : sprintExtras(bot, sprintEra).map((i) => i.category);
  for (const catId of [...archetype.categories, ...sprintCats.filter((c) => !archetype.categories.includes(c))]) {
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
  const lists = RESEARCH_LISTS[bot];
  for (const era of Object.keys(lists).map(Number).sort((a, b) => a - b)) {
    for (const id of lists[era] ?? []) {
      const n = nodes.get(id);
      if (n) addTarget('node', id, [n]);
    }
  }
  let moonshotTarget: string | null = null;
  const e6 = MOONSHOT_E6[variant];
  if (bot === 'moonshot' && e6) {
    for (const id of e6) {
      const n = nodes.get(id);
      if (!n) continue;
      if (n.type === 'moonshot') moonshotTarget = id;
      addTarget(n.type === 'moonshot' ? 'moonshot' : 'node', id, [n]);
    }
  }
  for (const id of archetype.moonshots) {
    const n = nodes.get(id);
    if (n) addTarget('moonshot', id, [n]);
  }
  // Stable era-then-kind order (Array.prototype.sort is stable).
  targets.sort((a, b) => a.era - b.era || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
  const disciplineWeights = ZERO_DISCIPLINES();
  for (const t of targets) {
    const n = nodes.get(t.options[0] ?? '');
    if (n) disciplineWeights[n.discipline] += 1;
  }
  return { bot, archetypeId: archetype.id, doctrines, targets, moonshotTarget, disciplineWeights };
}
