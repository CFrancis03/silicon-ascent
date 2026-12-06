// Tech-tree v2 rules (docs/specs/tech-tree-v2.md §4.2, §5): content-expansion guards that keep a 300-node tree
// made of real choices rather than filler. Split from validate.ts to keep that file readable.
import { FEATURE_DIMS, TECH_ICONS } from '../../src/sim/types/content';
import type { Component, TechNode } from '../../src/sim/types/content';
import type { ModifierKey } from '../../src/sim/types/modifiers';
import type { GameData } from '../../src/sim/types/data';
import { FROZEN_CATEGORY_IDS, FROZEN_COMPONENT_IDS, FROZEN_GROUP_IDS, FROZEN_NODE_IDS } from './frozenIds';
import { allPrereqs } from './graph';
import { ADD_BOUNDS, isModifierKey, judge, kindOf } from './modifierMeta';
import { STACK_BASELINE } from './stackBaseline';
import { stackProfile } from './stack';

type Err = (code: string, message: string) => void;

export interface V2Options {
  maxCellNodes: number;
  minAnyFrac: number;
  /** STACK_CAP headroom for 'mul' keys, as |ln| (see STACK_HEADROOM_MUL); keys in `stackTightKeys` use the tight value. */
  stackHeadroomMul: { tight: number; moderate: number };
  /** STACK_CAP headroom for 'add' keys, in ADD_BOUNDS steps of the key (see STACK_HEADROOM_ADD_STEPS). */
  stackHeadroomAddSteps: { tight: number; moderate: number };
  /** Keys held to the tight (spec-level) headroom. */
  stackTightKeys: readonly ModifierKey[];
  frozenNodes: readonly string[];
  frozenComponents: readonly string[];
  frozenCategories: readonly string[];
  frozenGroups: readonly string[];
  stackBaseline: Readonly<Partial<Record<ModifierKey, number>>>;
  dominanceAllow: readonly (readonly [string, string])[];
}

/**
 * Pairs `[dominator, dominated]` of M14 components that trip COMPONENT_DOMINATED. Each is a deliberate early-era
 * upgrade step of one slot (the newer part is meant to replace the older), listed so the rule only guards new content.
 */
export const DOMINANCE_ALLOW: readonly (readonly [string, string])[] = [];

/**
 * Shared knobs the new content may never *benefit* from (bots.md §6: they set pace and victory odds for every path).
 * They may appear as harms.
 */
export const FORBIDDEN_BENEFIT_KEYS: readonly ModifierKey[] = [
  'rp.hardware', 'rp.software', 'rp.networking', 'rp.data', 'rp.design', 'rp.all',
  'researchCost', 'researchSlots', 'breakthroughChance', 'moonshotChance', 'moonshotCost', 'observedDiscount',
  'fundingValuation', 'platformFee', 'managerSpan',
];

/**
 * STACK_CAP headroom over the M14 best-case stack (tech-tree-v2.md §5 row 8, §12.2), per key:
 * - tight (the spec's rule): |ln| + ln 1.10 for mul keys, one ADD_BOUNDS step for add keys. Applies to the
 *   chance/churn/risk keys and to brand, quality and morale, where a stacked edge compounds every week of every run;
 * - moderate: |ln| + ln 1.20 for every other mul key, two ADD_BOUNDS steps for every other add key.
 * With the 5% minimum per effect (MODIFIER_FILLER), a tight mul key admits one new contributor and a moderate one
 * two or three small ones.
 */
export const STACK_TIGHT_KEYS: readonly ModifierKey[] = [
  'churn', 'breachChance', 'outageChance', 'privacyRisk', 'quitChance', 'poachChance', 'breakthroughChance', 'moonshotChance',
  'brandConsumer', 'brandEnterprise', 'qualityBonus', 'moraleTarget',
];
export const STACK_HEADROOM_MUL = { tight: Math.log(1.1), moderate: Math.log(1.2) } as const;
export const STACK_HEADROOM_ADD_STEPS = { tight: 1, moderate: 2 } as const;

export const DEFAULT_V2: V2Options = {
  maxCellNodes: 16,
  minAnyFrac: 0.15,
  stackHeadroomMul: STACK_HEADROOM_MUL,
  stackHeadroomAddSteps: STACK_HEADROOM_ADD_STEPS,
  stackTightKeys: STACK_TIGHT_KEYS,
  frozenNodes: FROZEN_NODE_IDS,
  frozenComponents: FROZEN_COMPONENT_IDS,
  frozenCategories: FROZEN_CATEGORY_IDS,
  frozenGroups: FROZEN_GROUP_IDS,
  stackBaseline: STACK_BASELINE,
  dominanceAllow: DOMINANCE_ALLOW,
};

const EPS = 1e-9;
const NEW_PROCESS_COST: readonly [number, number] = [22, 45];
const NEW_DOCTRINE_COST: readonly [number, number] = [15, 25];

/** Magnitude of a modifier effect in "steps" (so mul and add keys compare): 0.05 of a mul, or one ADD_BOUNDS step. */
function steps(key: ModifierKey, op: 'add' | 'mul', value: number): number {
  if (op === 'mul') return Math.abs(value - 1) / 0.05;
  return Math.abs(value) / (ADD_BOUNDS[key]?.step ?? 1);
}

/** Does component `a` dominate `b`: at least as good on every dimension, difficulty and unit cost, and better on one? */
export function dominates(a: Component, b: Component): boolean {
  if (a.id === b.id || a.era !== b.era || a.slot !== b.slot) return false;
  if (!a.categories.some((c) => b.categories.includes(c))) return false;
  if (a.difficulty > b.difficulty + EPS || a.unitCost > b.unitCost + EPS) return false;
  let strict = a.difficulty < b.difficulty - EPS || a.unitCost < b.unitCost - EPS;
  for (const d of FEATURE_DIMS) {
    const x = a.scores[d] ?? 0;
    const y = b.scores[d] ?? 0;
    if (x < y - EPS) return false;
    if (x > y + EPS) strict = true;
  }
  return strict;
}

/** Fraction of era>=2 nodes with a non-empty `any` list. */
export function anyRouteFrac(nodes: readonly TechNode[], only?: ReadonlySet<string>): number {
  const pool = nodes.filter((n) => n.era >= 2 && (only === undefined || only.has(n.id)));
  return pool.length === 0 ? 1 : pool.filter((n) => n.prereqs.any.length > 0).length / pool.length;
}

export function validateV2(data: GameData, opt: V2Options, err: Err): void {
  const nodes = data.techTree;
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  // ---- ID_FREEZE: nothing from M14 is renamed or removed --------------------------------------------------
  const has = {
    node: new Set(nodes.map((n) => n.id)),
    component: new Set(data.components.map((c) => c.id)),
    category: new Set(data.categories.map((c) => c.id)),
    group: new Set(data.doctrineGroups.map((g) => g.id)),
  };
  for (const id of opt.frozenNodes) if (!has.node.has(id)) err('ID_FREEZE', `node "${id}" existed in M14 and must not be renamed or removed`);
  for (const id of opt.frozenComponents) if (!has.component.has(id)) err('ID_FREEZE', `component "${id}" existed in M14 and must not be renamed or removed`);
  for (const id of opt.frozenCategories) if (!has.category.has(id)) err('ID_FREEZE', `category "${id}" existed in M14 and must not be renamed or removed`);
  for (const id of opt.frozenGroups) if (!has.group.has(id)) err('ID_FREEZE', `doctrine group "${id}" existed in M14 and must not be renamed or removed`);

  // ---- layout budget ---------------------------------------------------------------------------------------
  const cell = new Map<string, number>();
  for (const n of nodes) cell.set(`${n.discipline}/${n.era}`, (cell.get(`${n.discipline}/${n.era}`) ?? 0) + 1);
  for (const [k, count] of cell) if (count > opt.maxCellNodes) err('CELL_OVERFILLED', `${k.replace('/', ' era ')} has ${count} nodes, at most ${opt.maxCellNodes} fit the tree layout`);

  // ---- new content caps (§4.2) -----------------------------------------------------------------------------
  const frozen = new Set(opt.frozenNodes);
  const forbidden = new Set<string>(FORBIDDEN_BENEFIT_KEYS);
  const newNodes = nodes.filter((n) => !frozen.has(n.id));
  let newProcesses = 0;
  let crossProcesses = 0;
  let anyProcesses = 0;
  for (const n of newNodes) {
    const mods = n.effects.filter((e) => e.kind === 'modifier' && isModifierKey(e.key) && e.op === kindOf(e.key));
    if (n.type === 'tech' && n.effects.some((e) => e.kind === 'modifier')) err('NEW_TECH_MODIFIER', `${n.id}: new tech nodes carry no modifiers`);
    let largestBenefit = 0;
    let largestHarm = 0;
    let hasHarm = false;
    for (const e of mods) {
      if (e.kind !== 'modifier') continue;
      const j = judge(e.key, e.op, e.value);
      const mag = steps(e.key, e.op, e.value);
      if (j === 'good') {
        if (forbidden.has(e.key)) err('NEW_FORBIDDEN_KEY', `${n.id}: ${e.key} is a shared/victory knob and may not be a benefit of new content`);
        largestBenefit = Math.max(largestBenefit, mag);
        if (n.type === 'process' || n.type === 'doctrine') {
          if (e.op === 'mul') {
            const cap = n.type === 'process' ? 0.15 : ['outageChance', 'breachChance', 'privacyRisk'].includes(e.key) ? 0.4 : 0.25;
            if (Math.abs(e.value - 1) > cap + EPS) err('NEW_BENEFIT_CAP', `${n.id}: ${e.key} x${e.value} exceeds the ${cap * 100}% benefit cap for a new ${n.type}`);
          } else {
            const max = ADD_BOUNDS[e.key]?.max ?? 0;
            const cap = (n.type === 'process' ? 0.5 : 0.8) * max;
            if (Math.abs(e.value) > cap + EPS) err('NEW_BENEFIT_CAP', `${n.id}: ${e.key} ${e.value} exceeds ${cap} (the benefit cap for a new ${n.type})`);
          }
        }
      } else if (j === 'bad') {
        largestHarm = Math.max(largestHarm, mag);
        if (mag >= 1 - EPS) hasHarm = true; // >= 5% mul or >= 1 add step
      }
    }
    if (n.type === 'process') {
      newProcesses++;
      if (!hasHarm) err('NEW_PROCESS_NO_HARM', `${n.id}: a new process needs a harmful term of at least 5% (mul) or one step (add)`);
      if (n.baseCost < NEW_PROCESS_COST[0] || n.baseCost > NEW_PROCESS_COST[1]) err('NEW_COST_RANGE', `${n.id}: new process baseCost ${n.baseCost} outside [${NEW_PROCESS_COST.join(', ')}]`);
      if (n.prereqs.any.length > 0) anyProcesses++;
      if (allPrereqs(n).some((p) => nodeById.get(p) !== undefined && nodeById.get(p)?.discipline !== n.discipline)) crossProcesses++;
    }
    if (n.type === 'doctrine') {
      if (n.baseCost < NEW_DOCTRINE_COST[0] || n.baseCost > NEW_DOCTRINE_COST[1]) err('NEW_COST_RANGE', `${n.id}: new doctrine baseCost ${n.baseCost} outside [${NEW_DOCTRINE_COST.join(', ')}]`);
      if (largestHarm < 0.6 * largestBenefit - EPS) {
        err('NEW_DOCTRINE_HARM', `${n.id}: its largest harm (${largestHarm.toFixed(1)} steps) must be at least 0.6 x its largest benefit (${largestBenefit.toFixed(1)} steps)`);
      }
    }
  }
  if (newProcesses >= 5) {
    if (crossProcesses / newProcesses < 0.4) err('NEW_PROCESS_MIX', `only ${crossProcesses}/${newProcesses} new processes have a cross-discipline prerequisite, need >= 40%`);
    if (anyProcesses / newProcesses < 0.25) err('NEW_PROCESS_MIX', `only ${anyProcesses}/${newProcesses} new processes use an any-of prerequisite, need >= 25%`);
  }

  // ---- STACK_CAP: the best-case stack of a key may grow only a little over the M14 baseline ---------------------
  const profile = stackProfile(nodes);
  const tight = new Set<ModifierKey>(opt.stackTightKeys);
  for (const [key, size] of Object.entries(profile) as [ModifierKey, number][]) {
    const base = opt.stackBaseline[key] ?? 0;
    const level = tight.has(key) ? 'tight' : 'moderate';
    if (kindOf(key) === 'mul') {
      const room = opt.stackHeadroomMul[level];
      if (size > base + room + EPS) {
        err('STACK_CAP', `${key}: best-case stack x${Math.exp(-size).toFixed(2)}/x${Math.exp(size).toFixed(2)} (|ln| ${size.toFixed(3)}) exceeds the M14 baseline ${base.toFixed(3)} by more than ${room.toFixed(3)} (${level})`);
      }
    } else {
      const room = opt.stackHeadroomAddSteps[level] * (ADD_BOUNDS[key]?.step ?? 1);
      if (size > base + room + EPS) err('STACK_CAP', `${key}: best-case stack ${size.toFixed(2)} exceeds the M14 baseline ${base.toFixed(2)} by more than ${room.toFixed(2)} (${level})`);
    }
  }

  // ---- COMPONENT_DOMINATED -----------------------------------------------------------------------------------
  const allowed = new Set(opt.dominanceAllow.map(([a, b]) => `${a}>${b}`));
  for (const a of data.components) {
    for (const b of data.components) {
      if (dominates(a, b) && !allowed.has(`${a.id}>${b.id}`)) {
        err('COMPONENT_DOMINATED', `${b.id} is dominated by ${a.id}: era ${a.era} ${a.slot}, no worse on any dimension, difficulty or unit cost`);
      }
    }
  }

  // ---- CROSS_TECH: every era has a tech node that needs two disciplines ------------------------------------------
  for (let era = 1; era <= 6; era++) {
    const ok = nodes.some((n) => {
      if (n.type !== 'tech' || n.era !== era) return false;
      const ds = new Set(n.prereqs.all.map((p) => nodeById.get(p)?.discipline).filter((d) => d !== undefined));
      return ds.size >= 2;
    });
    if (!ok) err('CROSS_TECH', `era ${era} has no tech node whose required prerequisites span two disciplines`);
  }

  // ---- ANY_ROUTES ------------------------------------------------------------------------------------------------------------
  const frac = anyRouteFrac(nodes);
  if (frac < opt.minAnyFrac) err('ANY_ROUTES', `only ${(frac * 100).toFixed(1)}% of era>=2 nodes have an any-of prerequisite, need >= ${opt.minAnyFrac * 100}%`);

  // ---- ICON ----------------------------------------------------------------------------------------------------------------------
  for (const n of nodes) {
    if (n.icon !== undefined && !(TECH_ICONS as readonly string[]).includes(n.icon)) err('ICON', `${n.id}: icon "${String(n.icon)}" is not in TECH_ICONS`);
  }

  validateAltRoutes(data, err);
}

/**
 * ALT_ROUTE: a business model or feature with more than one unlocker must have its unlockers in at least two
 * disciplines, and no unlocker may sit in another's prerequisite closure (otherwise one buys both for free).
 */
function validateAltRoutes(data: GameData, err: Err): void {
  const nodeById = new Map(data.techTree.map((n) => [n.id, n]));
  const closure = (id: string, seen = new Set<string>()): Set<string> => {
    const n = nodeById.get(id);
    if (!n) return seen;
    for (const p of allPrereqs(n)) {
      if (!seen.has(p)) {
        seen.add(p);
        closure(p, seen);
      }
    }
    return seen;
  };
  const byTarget = new Map<string, string[]>();
  for (const n of data.techTree) {
    for (const e of n.effects) {
      if (e.kind === 'unlockBusinessModel') byTarget.set(`model ${e.model}`, [...(byTarget.get(`model ${e.model}`) ?? []), n.id]);
      else if (e.kind === 'unlockFeature') byTarget.set(`feature ${e.feature}`, [...(byTarget.get(`feature ${e.feature}`) ?? []), n.id]);
    }
  }
  for (const [target, ids] of byTarget) {
    if (ids.length < 2) continue;
    const disciplines = new Set(ids.map((id) => nodeById.get(id)?.discipline));
    if (disciplines.size < 2) err('ALT_ROUTE', `${target} has ${ids.length} unlockers (${ids.join(', ')}) all in one discipline; alternative routes must come from different disciplines`);
    for (const a of ids) {
      const anc = closure(a);
      for (const b of ids) if (a !== b && anc.has(b)) err('ALT_ROUTE', `${target}: unlocker ${a} requires the other unlocker ${b}, so owning both is not a choice`);
    }
  }
}
