// Meta-progression validation (docs/specs/progression.md §3.2, §4, §6): the founder tree, scenarios and
// achievements. Pure functions over GameData that report through the shared `err` callback.
import { BALANCE } from '../../src/data/balance';
import { achievementTiming } from '../../src/sim/meta/achievements';
import { isHarmfulEffect, rawImpact } from '../../src/sim/meta/bonuses';
import { scenarioErrors } from '../../src/sim/meta/scenario';
import { STAT_KEYS } from '../../src/sim/types/content';
import type { EventCondition } from '../../src/sim/types/content';
import type { GameData } from '../../src/sim/types/data';
import { FOUNDER_NODE_KINDS } from '../../src/sim/types/meta';
import type { AchCondition, AchievementDef, FounderNodeDef, MetaEffect, RunStatKey } from '../../src/sim/types/meta';
import { DIFFICULTY_LEVELS, ROLES } from '../../src/sim/types/state';
import type { Balance, DeepReadonly } from '../../src/sim/types';
import { isModifierKey } from './modifierMeta';

type Err = (code: string, message: string) => void;

export interface MetaRules {
  /** Purchasable founder nodes (everything except the free root). */
  minFounderNodes: number;
  minAchievements: number;
  minScenarios: number;
  /** Achievements that unlock a scenario. */
  minScenarioAchievements: number;
  /** Float tolerance on the hard cap. */
  capEpsilon: number;
  maxLpReward: number;
}

export const DEFAULT_META_RULES: MetaRules = {
  minFounderNodes: 17,
  minAchievements: 40,
  minScenarios: 7,
  minScenarioAchievements: 6,
  capEpsilon: 1e-9,
  maxLpReward: 15,
};

const ROOT_ID = 'generalist';
const DEFAULT_SCENARIO_ID = 'garage-1978';

/** Every RunStatKey (the record type makes the compiler flag a key added to the type but not here). */
const RUN_STATS: Record<RunStatKey, true> = {
  peakValuation: true, peakAnnualRevenue: true, segmentWeeksLed: true, peakLegacyShare: true, peakDominated: true,
  moonshotsCompleted: true, purchasedCount: true, doctrines: true, techDebt: true, startYear: true, year: true,
  minCashTracked: true, maxTechDebtTracked: true, peakStaffTracked: true, tick: true, weeksPlayed: true, peakLead: true,
  peakProgress: true,
};
const PROFILE_STATS = ['finished', 'distinctPaths', 'scenarioWins', 'lifetimeLp'] as const;
const VICTORY_PATHS = ['marketCap', 'dominance', 'moonshot', 'legacy'];
const DEFEAT_REASONS = ['bankruptcy', 'fired', 'timeout', 'sold', 'retired'];
const REP_TRACKS = ['consumer', 'enterprise', 'investor'];
const STAT_SET = new Set<string>(STAT_KEYS);

// ------------------------------------------------------------------------------------------------------------
// Founder tree

/** Combinations (size ≤ k) of `items`, including the empty one. */
function combos<T>(items: readonly T[], k: number): T[][] {
  const out: T[][] = [[]];
  const rec = (start: number, cur: T[]): void => {
    if (cur.length === k) return;
    for (let i = start; i < items.length; i++) {
      const next = [...cur, items[i] as T];
      out.push(next);
      rec(i + 1, next);
    }
  };
  rec(0, []);
  return out;
}

export interface WorstLoadout {
  /** Raw (unclamped) total beneficial impact. */
  total: number;
  traitId: string;
  passiveIds: string[];
}

/** The legal loadout (one trait + up to `maxPassiveSlots` passives) with the highest raw total impact. */
export function worstLoadout(tree: readonly FounderNodeDef[], balance: DeepReadonly<Balance>): WorstLoadout {
  const traits = tree.filter((n) => n.kind === 'trait');
  const passives = tree.filter((n) => n.kind === 'passive');
  let worst: WorstLoadout = { total: 0, traitId: ROOT_ID, passiveIds: [] };
  for (const t of traits) {
    for (const combo of combos(passives, balance.meta.maxPassiveSlots)) {
      const effects: MetaEffect[] = [...t.effects, ...combo.flatMap((p) => p.effects)];
      const total = rawImpact(effects, balance);
      if (total > worst.total) worst = { total, traitId: t.id, passiveIds: combo.map((p) => p.id) };
    }
  }
  return worst;
}

export function validateFounderTree(
  data: GameData,
  balance: DeepReadonly<Balance>,
  rules: MetaRules,
  err: Err,
): void {
  const tree = data.founderTree;
  const M = balance.meta;
  const allowed = new Set<string>(M.allowedKeys);
  const byId = new Map<string, FounderNodeDef>();
  for (const n of tree) {
    if (byId.has(n.id)) err('FOUNDER_DUPLICATE_ID', `duplicate founder node id "${n.id}"`);
    byId.set(n.id, n);
  }

  // Counts: 17 purchasable nodes plus the free root.
  const root = byId.get(ROOT_ID);
  if (!root || root.kind !== 'trait' || root.cost !== 0 || root.effects.length > 0) {
    err('FOUNDER_ROOT', `the free root "${ROOT_ID}" must be a trait with cost 0 and no effects`);
  }
  const purchasable = tree.filter((n) => n.id !== ROOT_ID).length;
  if (purchasable < rules.minFounderNodes) {
    err('FOUNDER_COUNT', `${purchasable} purchasable founder nodes (plus the free root), need at least ${rules.minFounderNodes}`);
  }
  const slotNodes = tree.filter((n) => n.kind === 'slot').length;
  if (M.baseSlots + slotNodes < M.maxPassiveSlots) {
    err('FOUNDER_SLOTS', `${slotNodes} slot nodes give ${M.baseSlots + slotNodes} slots, but maxPassiveSlots is ${M.maxPassiveSlots}`);
  }
  if (M.baseSlots + slotNodes > M.maxPassiveSlots) {
    err('FOUNDER_SLOTS', `${slotNodes} slot nodes exceed maxPassiveSlots ${M.maxPassiveSlots}: the cap check would miss a slot`);
  }
  if (tree.filter((n) => n.kind === 'passive').length < M.maxPassiveSlots) {
    err('FOUNDER_COUNT', `fewer passives than slots (${M.maxPassiveSlots})`);
  }
  if (tree.filter((n) => n.kind === 'trait' && n.id !== ROOT_ID).length < 2) err('FOUNDER_COUNT', 'need at least 2 non-root traits');

  for (const n of tree) {
    const tag = `founder node ${n.id}`;
    if (!(FOUNDER_NODE_KINDS as readonly string[]).includes(n.kind)) err('FOUNDER_KIND', `${tag}: unknown kind "${String(n.kind)}"`);
    if (n.id !== ROOT_ID && !(Number.isInteger(n.cost) && n.cost > 0)) err('FOUNDER_COST', `${tag}: cost must be a positive integer (is ${n.cost})`);
    if (n.description.trim().length === 0 || n.name.trim().length === 0) err('FOUNDER_TEXT', `${tag}: needs a name and a description`);
    // Prerequisites resolve.
    for (const p of [...n.prereqs.all, ...n.prereqs.any]) {
      if (!byId.has(p)) err('FOUNDER_PREREQ', `${tag}: unknown prerequisite "${p}"`);
      else if (p === n.id) err('FOUNDER_PREREQ', `${tag}: requires itself`);
    }
    if (!Number.isInteger(n.prereqs.minPassives) || n.prereqs.minPassives < 0) err('FOUNDER_PREREQ', `${tag}: minPassives must be a whole number >= 0`);
    // Effects: allowed keys only, no neutral filler.
    for (const e of n.effects) {
      if (e.kind === 'mod') {
        if (!isModifierKey(e.key)) err('FOUNDER_KEY', `${tag}: unknown modifier key "${String(e.key)}"`);
        else if (!allowed.has(e.key)) err('FOUNDER_KEY', `${tag}: modifier key "${e.key}" is not in BALANCE.meta.allowedKeys`);
        if (!Number.isFinite(e.value)) err('FOUNDER_VALUE', `${tag}: ${e.key} value is not finite`);
      } else if (e.kind === 'startCash') {
        if (!Number.isFinite(e.value) || e.value <= 0) err('FOUNDER_VALUE', `${tag}: startCash multiplier must be > 0`);
      } else if (e.kind === 'startRep') {
        if (!REP_TRACKS.includes(e.track)) err('FOUNDER_KEY', `${tag}: unknown reputation track "${String((e as { track: unknown }).track)}"`);
        if (!Number.isFinite(e.value)) err('FOUNDER_VALUE', `${tag}: startRep value is not finite`);
      } else {
        err('FOUNDER_KEY', `${tag}: unknown effect kind "${String((e as { kind: unknown }).kind)}"`);
      }
    }
    // Kind rules.
    if (n.kind === 'trait') {
      if (n.id !== ROOT_ID) {
        if (n.effects.length < 2) err('FOUNDER_TRAIT_SHAPE', `${tag}: a trait needs a benefit and a drawback`);
        if (!n.effects.some((e) => isHarmfulEffect(e, balance))) err('FOUNDER_NO_DRAWBACK', `${tag}: every trait needs at least one drawback`);
        if (!n.effects.some((e) => !isHarmfulEffect(e, balance))) err('FOUNDER_TRAIT_SHAPE', `${tag}: a trait needs a benefit as well as its drawback`);
        if (n.founder === null) err('FOUNDER_ROLE', `${tag}: a trait must set the founder's role`);
      }
      if (n.founder !== null && !(ROLES as readonly string[]).includes(n.founder.role)) err('FOUNDER_ROLE', `${tag}: unknown founder role "${n.founder.role}"`);
    } else {
      if (n.founder !== null) err('FOUNDER_ROLE', `${tag}: only traits set a founder`);
      if (n.kind === 'passive' && n.effects.length === 0) err('FOUNDER_FILLER', `${tag}: a passive must do something`);
      if (n.kind !== 'passive' && n.effects.length > 0) err('FOUNDER_FILLER', `${tag}: a ${n.kind} node has no sim effects`);
    }
  }

  // Acyclic: DFS over all ∪ any edges.
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  let cycle: string[] | null = null;
  const visit = (id: string): void => {
    if (cycle) return;
    state.set(id, 1);
    stack.push(id);
    const n = byId.get(id);
    for (const dep of n ? [...n.prereqs.all, ...n.prereqs.any] : []) {
      if (!byId.has(dep)) continue;
      const s = state.get(dep);
      if (s === 1) {
        cycle = [...stack.slice(stack.indexOf(dep)), dep];
        return;
      }
      if (s === undefined) visit(dep);
      if (cycle) return;
    }
    stack.pop();
    state.set(id, 2);
  };
  for (const n of tree) if (!state.has(n.id)) visit(n.id);
  if (cycle) err('FOUNDER_CYCLE', `founder prerequisite cycle: ${(cycle as string[]).join(' -> ')}`);

  // Everything is buyable: owning the whole tree is reachable from the free root.
  const owned = new Set<string>(root ? [ROOT_ID] : []);
  let grew = true;
  while (grew) {
    grew = false;
    const passives = [...owned].filter((id) => byId.get(id)?.kind === 'passive').length;
    for (const n of tree) {
      if (owned.has(n.id)) continue;
      if (n.prereqs.all.every((p) => owned.has(p)) && (n.prereqs.any.length === 0 || n.prereqs.any.some((p) => owned.has(p))) && passives >= n.prereqs.minPassives) {
        owned.add(n.id);
        grew = true;
      }
    }
  }
  for (const n of tree) if (!owned.has(n.id)) err('FOUNDER_UNREACHABLE', `founder node ${n.id} can never be bought`);

  // Hard cap: the worst legal loadout's raw total impact.
  const worst = worstLoadout(tree, balance);
  if (worst.total > M.totalCap + rules.capEpsilon) {
    err(
      'FOUNDER_LOADOUT_CAP',
      `worst legal loadout (${worst.traitId} + ${worst.passiveIds.join(', ') || 'no passives'}) has raw impact ${worst.total.toFixed(4)}, above the cap ${M.totalCap}`,
    );
  }
}

// ------------------------------------------------------------------------------------------------------------
// Achievements

function checkEventCondition(c: EventCondition, data: GameData, tag: string, err: Err): void {
  switch (c.kind) {
    case 'stat':
      if (!STAT_SET.has(c.stat)) err('ACH_STAT', `${tag}: unknown stat "${c.stat}"`);
      break;
    case 'node':
      if (!data.techTree.some((n) => n.id === c.nodeId)) err('ACH_REF', `${tag}: unknown node "${c.nodeId}"`);
      break;
    case 'liveCategory':
      if (!data.categories.some((x) => x.id === c.categoryId)) err('ACH_REF', `${tag}: unknown category "${c.categoryId}"`);
      break;
    case 'eventFired':
      if (!data.events.some((e) => e.id === c.eventId)) err('ACH_REF', `${tag}: unknown event "${c.eventId}"`);
      break;
    case 'era':
      if (c.min > c.max) err('ACH_RANGE', `${tag}: era range ${c.min}..${c.max} is empty`);
      break;
    case 'year':
      if (c.min > c.max) err('ACH_RANGE', `${tag}: year range ${c.min}..${c.max} is empty`);
      break;
    case 'any':
      for (const x of c.of) checkEventCondition(x, data, tag, err);
      break;
    default:
      break;
  }
}

function checkAchCondition(c: AchCondition, data: GameData, tag: string, err: Err): void {
  switch (c.kind) {
    case 'state':
      checkEventCondition(c.cond, data, tag, err);
      break;
    case 'runStat':
      if (!Object.hasOwn(RUN_STATS, c.stat)) err('ACH_STAT', `${tag}: unknown run stat "${c.stat}"`);
      if (!Number.isFinite(c.value)) err('ACH_VALUE', `${tag}: run stat threshold is not finite`);
      break;
    case 'outcome':
      if (c.victory !== null && c.victory !== 'any' && !VICTORY_PATHS.includes(c.victory)) err('ACH_REF', `${tag}: unknown victory path "${c.victory}"`);
      if (c.defeat !== null && !DEFEAT_REASONS.includes(c.defeat)) err('ACH_REF', `${tag}: unknown defeat reason "${c.defeat}"`);
      break;
    case 'endStat':
      if (c.stat !== 'score' && c.stat !== 'founderWealth') err('ACH_STAT', `${tag}: unknown end stat "${String(c.stat)}"`);
      break;
    case 'difficulty':
      if (!(DIFFICULTY_LEVELS as readonly string[]).includes(c.min)) err('ACH_REF', `${tag}: unknown difficulty "${c.min}"`);
      break;
    case 'scenario':
      if (!data.scenarios.some((s) => s.id === c.id)) err('ACH_REF', `${tag}: unknown scenario "${c.id}"`);
      break;
    case 'profile':
      if (!(PROFILE_STATS as readonly string[]).includes(c.stat)) err('ACH_STAT', `${tag}: unknown profile stat "${c.stat}"`);
      if (!(c.value > 0)) err('ACH_VALUE', `${tag}: profile threshold must be > 0`);
      break;
    case 'all':
    case 'any':
      if (c.of.length === 0) err('ACH_EMPTY', `${tag}: an empty ${c.kind} group`);
      for (const x of c.of) checkAchCondition(x, data, tag, err);
      break;
    default:
      err('ACH_KIND', `${tag}: unknown condition kind "${String((c as { kind: unknown }).kind)}"`);
  }
}

export function validateAchievements(data: GameData, rules: MetaRules, err: Err): void {
  const list = data.achievements;
  if (list.length < rules.minAchievements) err('ACH_COUNT', `${list.length} achievements, need at least ${rules.minAchievements}`);
  const seen = new Set<string>();
  const scenarioIds = new Set(data.scenarios.map((s) => s.id));
  let unlockers = 0;
  for (const a of list) {
    const tag = `achievement ${a.id}`;
    if (seen.has(a.id)) err('ACH_DUPLICATE_ID', `duplicate achievement id "${a.id}"`);
    seen.add(a.id);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.id)) err('ACH_ID', `${tag}: ids are lowercase-kebab (they are stored in profiles)`);
    if (a.name.trim().length === 0 || a.description.trim().length === 0) err('ACH_TEXT', `${tag}: needs a name and a description`);
    if (!Number.isInteger(a.lpReward) || a.lpReward < 0 || a.lpReward > rules.maxLpReward) {
      err('ACH_LP', `${tag}: lpReward ${a.lpReward} is not a whole number in 0..${rules.maxLpReward}`);
    }
    checkAchCondition(a.condition, data, tag, err);
    if (a.unlocksScenario !== null) {
      unlockers++;
      if (!scenarioIds.has(a.unlocksScenario)) err('ACH_UNLOCK', `${tag}: unlocks unknown scenario "${a.unlocksScenario}"`);
      else {
        const sc = data.scenarios.find((s) => s.id === a.unlocksScenario);
        if (sc && sc.unlock.achievementId !== a.id) err('ACH_UNLOCK', `${tag}: unlocks ${sc.id}, but that scenario names "${sc.unlock.achievementId}" as its unlock`);
      }
    }
    if (a.scenarios !== null) checkAchScenarios(a, scenarioIds, tag, err);
    // Story can only earn tick achievements (outcome/end/profile ones need a finished run); a storyOk end achievement is fine,
    // but a storyOk achievement gated on difficulty >= normal could never be earned there.
    if (a.storyOk && achievementTiming(a.condition) === 'tick' && mentionsDifficulty(a.condition)) {
      err('ACH_STORY', `${tag}: storyOk but gated on a difficulty`);
    }
  }
  if (unlockers < rules.minScenarioAchievements) {
    err('ACH_COUNT', `${unlockers} achievements unlock a scenario, need at least ${rules.minScenarioAchievements}`);
  }
}

/**
 * The `scenarios` restriction (progression.md §4.1): a non-empty list of distinct, known scenario ids that
 * agrees with any `scenario` leaf of the condition (a leaf naming a start outside the list could never hold).
 */
function checkAchScenarios(a: AchievementDef, scenarioIds: ReadonlySet<string>, tag: string, err: Err): void {
  const list = a.scenarios;
  if (list === null) return;
  if (list.length === 0) {
    err('ACH_SCENARIOS', `${tag}: scenarios must be null (any start) or a non-empty list`);
    return;
  }
  if (new Set(list).size !== list.length) err('ACH_SCENARIOS', `${tag}: scenarios lists a start twice`);
  for (const id of list) if (!scenarioIds.has(id)) err('ACH_SCENARIOS', `${tag}: scenarios names unknown scenario "${id}"`);
  const leaves: string[] = [];
  const walk = (c: AchCondition): void => {
    if (c.kind === 'all' || c.kind === 'any') c.of.forEach(walk);
    else if (c.kind === 'scenario') leaves.push(c.id);
  };
  walk(a.condition);
  for (const id of leaves) if (!list.includes(id)) err('ACH_SCENARIOS', `${tag}: its condition needs scenario "${id}", which scenarios excludes`);
}

function mentionsDifficulty(c: AchCondition): boolean {
  if (c.kind === 'difficulty') return true;
  if (c.kind === 'all' || c.kind === 'any') return c.of.some(mentionsDifficulty);
  return false;
}

// ------------------------------------------------------------------------------------------------------------
// Scenarios

export function validateScenarios(data: GameData, balance: DeepReadonly<Balance>, rules: MetaRules, err: Err): void {
  const list = data.scenarios;
  if (list.length < rules.minScenarios) err('SCENARIO_COUNT', `${list.length} scenarios, need at least ${rules.minScenarios}`);
  if (!list.some((s) => s.id === DEFAULT_SCENARIO_ID)) err('SCENARIO_DEFAULT', `the default scenario "${DEFAULT_SCENARIO_ID}" is missing`);
  const seen = new Set<string>();
  const achievementIds = new Set(data.achievements.map((a) => a.id));
  for (const sc of list) {
    if (seen.has(sc.id)) err('SCENARIO_DUPLICATE_ID', `duplicate scenario id "${sc.id}"`);
    seen.add(sc.id);
    // Closure, doctrines, era window, start tick, staff fit, rounds, macro: the same checks createGame runs.
    for (const m of scenarioErrors(sc, data, balance)) err('SCENARIO_INVALID', m);
    if (sc.id === DEFAULT_SCENARIO_ID) {
      if (sc.unlock.achievementId !== null || sc.unlock.lpCost !== null) err('SCENARIO_UNLOCK', `scenario ${sc.id}: the default scenario is always unlocked (no unlock fields)`);
      continue;
    }
    const u = sc.unlock;
    if (u.achievementId === null && u.lpCost === null) err('SCENARIO_UNLOCK', `scenario ${sc.id}: has no unlock path (achievement or LP cost)`);
    if (u.lpCost !== null && !(Number.isInteger(u.lpCost) && u.lpCost > 0)) err('SCENARIO_UNLOCK', `scenario ${sc.id}: lpCost must be a positive integer`);
    if (u.achievementId !== null) {
      if (!achievementIds.has(u.achievementId)) err('SCENARIO_UNLOCK', `scenario ${sc.id}: unlock achievement "${u.achievementId}" does not exist`);
      else if (data.achievements.find((a) => a.id === u.achievementId)?.unlocksScenario !== sc.id) {
        err('SCENARIO_UNLOCK', `scenario ${sc.id}: achievement "${u.achievementId}" does not list it in unlocksScenario`);
      }
    }
    if (!(sc.lpMult > 0 && sc.lpMult <= 1)) err('SCENARIO_LP', `scenario ${sc.id}: lpMult ${sc.lpMult} must be in (0, 1] (late starts earn less, never more)`);
  }
}

// ------------------------------------------------------------------------------------------------------------
export function validateMeta(
  data: GameData,
  err: Err,
  balance: DeepReadonly<Balance> = BALANCE,
  rules: MetaRules = DEFAULT_META_RULES,
): void {
  validateFounderTree(data, balance, rules, err);
  validateScenarios(data, balance, rules, err);
  validateAchievements(data, rules, err);
}

export interface MetaSummary {
  founderNodes: number;
  founderByKind: Record<string, number>;
  worstLoadout: WorstLoadout;
  achievements: number;
  achievementsByTiming: Record<string, number>;
  hiddenAchievements: number;
  storyAchievements: number;
  lpAvailable: number;
  scenarios: number;
  scenarioEras: number[];
}

export function summarizeMeta(data: GameData, balance: DeepReadonly<Balance> = BALANCE): MetaSummary {
  const founderByKind: Record<string, number> = {};
  for (const n of data.founderTree) founderByKind[n.kind] = (founderByKind[n.kind] ?? 0) + 1;
  const achievementsByTiming: Record<string, number> = {};
  for (const a of data.achievements) {
    const t = achievementTiming(a.condition);
    achievementsByTiming[t] = (achievementsByTiming[t] ?? 0) + 1;
  }
  return {
    founderNodes: data.founderTree.length,
    founderByKind,
    worstLoadout: worstLoadout(data.founderTree, balance),
    achievements: data.achievements.length,
    achievementsByTiming,
    hiddenAchievements: data.achievements.filter((a) => a.hidden).length,
    storyAchievements: data.achievements.filter((a) => a.storyOk).length,
    lpAvailable: data.achievements.reduce((s, a) => s + a.lpReward, 0),
    scenarios: data.scenarios.length,
    scenarioEras: data.scenarios.map((s) => s.era),
  };
}
