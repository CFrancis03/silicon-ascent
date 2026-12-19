// Pure validator over GameData. No I/O: returns issues; index.ts prints them and sets the exit code.
import { BUSINESS_MODELS, FEATURE_DIMS, FEATURE_FLAGS } from '../../src/sim/types/content';
import type { ProductCategory, TechNode } from '../../src/sim/types/content';
import type { GameData } from '../../src/sim/types/data';
import { DISCIPLINES } from '../../src/sim/types/state';
import { validateEras, validateEvents, validateRivalArchetypes } from './events';
import { summarizeMeta, validateMeta } from './meta';
import { validateWeekly } from './weekly';
import type { MetaSummary } from './meta';
import { allPrereqs, findCycle, reachableUnderSomeDoctrines, reachableWithDoctrines } from './graph';
import { ADD_BOUNDS, isModifierKey, judge, kindOf, MUL_MIN_DELTA, MUL_RANGE } from './modifierMeta';
import { DEFAULT_V2, validateV2 } from './v2';
import type { V2Options } from './v2';

export interface Issue {
  code: string;
  message: string;
}
export interface ValidationResult {
  errors: Issue[];
  warnings: Issue[];
}

export interface ValidatorOptions {
  minNodes: number;
  minCellNodes: number;
  minDoctrineGroups: number;
  minMoonshots: number;
  minArchetypes: number;
  minNames: number;
  minCrossDisciplineFrac: number;
  minEntryNodesPerCell: number;
  minProcessTradeoffFrac: number;
  eraMoneyScale: readonly number[];
  eraMoneyTolerance: number;
  /** Categories at or above this compute per 1,000 users are 'hosted heavy': they need compute tech upstream of their unlock. */
  hostedComputeThreshold: number;
  computeTechIds: readonly string[];
  /** Each fulfillment channel needs a reachable capacity-raising node at or before this era. */
  capacityByEra: number;
  /** Tech-tree v2 rules (tools/validate/v2.ts): frozen ids, caps on new content, stack cap, dominance, any-routes. */
  v2: V2Options;
}

export const DEFAULT_OPTIONS: ValidatorOptions = {
  minNodes: 290,
  minCellNodes: 6,
  minDoctrineGroups: 20,
  minMoonshots: 4,
  minArchetypes: 4,
  minNames: 60,
  minCrossDisciplineFrac: 0.3,
  minEntryNodesPerCell: 2,
  minProcessTradeoffFrac: 0.7,
  eraMoneyScale: [4e7, 1.5e8, 2.5e9, 4e10, 5e11, 2.5e12],
  eraMoneyTolerance: 0.2,
  hostedComputeThreshold: 0.1,
  computeTechIds: ['ai_gpu_compute', 'hw_datacenter_hw', 'nw_cloud_virtualization'],
  capacityByEra: 3,
  v2: DEFAULT_V2,
};

/** research.md §6 `nodeBaseCost` conventions. */
const COST_RANGES: Record<TechNode['type'], readonly [number, number]> = {
  tech: [15, 60],
  process: [20, 70],
  doctrine: [10, 30],
  moonshot: [200, 400],
};

/** Real company/product names that must not appear in player-facing text. */
const FORBIDDEN_NAMES = [
  'Apple', 'Microsoft', 'IBM', 'Intel', 'Google', 'Amazon', 'Facebook', 'Meta', 'Netscape', 'Atari', 'Nintendo', 'Sony',
  'Sega', 'Xerox', 'Tesla', 'OpenAI', 'Nvidia', 'NVIDIA', 'AMD', 'Oracle', 'Cisco', 'Dell', 'Compaq', 'Commodore',
  'Bell Labs', 'Windows', 'Linux', 'Unix', 'UNIX', 'iPhone', 'Android', 'Macintosh', 'Excel', 'Lotus', 'WordStar',
  'Ethernet', 'Wi-Fi', 'Bluetooth', 'Twitter', 'YouTube', 'Netflix', 'Spotify', 'Uber', 'Qualcomm', 'Samsung', 'Nokia',
  'BlackBerry', 'Yahoo', 'AltaVista', 'MySpace', 'PayPal', 'eBay', 'Alexa', 'Siri', 'ChatGPT', 'GPT', 'Claude', 'Gemini',
  'Cray', 'DEC', 'Sinclair', 'Tandy', 'Zilog', 'Motorola', 'Fairchild', 'Kodak', 'Palm', 'App Store', 'PlayStation',
  'Xbox', 'Wii', 'Mario', 'Sonic', 'Pac-Man', 'Tetris', 'Doom', 'Wikipedia', 'Silicon Valley', 'Token Ring', 'E Ink', 'GPS',
];

const dimsSet = new Set<string>(FEATURE_DIMS);

export function validateGameData(
  data: GameData,
  overrides: Partial<ValidatorOptions> = {},
): ValidationResult {
  const opt = { ...DEFAULT_OPTIONS, ...overrides };
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const err = (code: string, message: string): void => void errors.push({ code, message });
  const warn = (code: string, message: string): void => void warnings.push({ code, message });

  const nodes = data.techTree;
  const groups = data.doctrineGroups;

  // ---- ids -------------------------------------------------------------------------------------
  const nodeById = new Map<string, TechNode>();
  for (const n of nodes) {
    if (nodeById.has(n.id)) err('DUPLICATE_ID', `duplicate node id "${n.id}"`);
    nodeById.set(n.id, n);
  }
  const categoryById = uniqueMap(data.categories, 'category', err);
  const componentById = uniqueMap(data.components, 'component', err);
  const segmentById = uniqueMap(data.segments, 'segment', err);
  const groupById = uniqueMap(groups, 'doctrine group', err);
  uniqueMap(data.archetypes, 'archetype', err);

  // ---- 1. counts and coverage -------------------------------------------------------------------
  if (nodes.length < opt.minNodes) err('TOO_FEW_NODES', `${nodes.length} nodes, need at least ${opt.minNodes}`);
  const cell = new Map<string, number>();
  for (const n of nodes) {
    if (!(DISCIPLINES as readonly string[]).includes(n.discipline)) err('BAD_DISCIPLINE', `${n.id}: unknown discipline "${String(n.discipline)}"`);
    if (!Number.isInteger(n.era) || n.era < 1 || n.era > 6) err('BAD_ERA', `${n.id}: era ${n.era} not in 1..6`);
    cell.set(`${n.discipline}/${n.era}`, (cell.get(`${n.discipline}/${n.era}`) ?? 0) + 1);
  }
  for (const d of DISCIPLINES) {
    for (let era = 1; era <= 6; era++) {
      const count = cell.get(`${d}/${era}`) ?? 0;
      if (count < opt.minCellNodes) err('CELL_UNDERFILLED', `${d} era ${era} has ${count} nodes, need at least ${opt.minCellNodes}`);
    }
  }
  if (!nodes.some((n) => n.starting)) err('NO_STARTING_NODES', 'no node is marked starting');

  // ---- 2. references resolve ---------------------------------------------------------------------
  for (const n of nodes) {
    for (const p of n.prereqs.all) if (!nodeById.has(p)) err('DANGLING_PREREQ', `${n.id}: prereq.all "${p}" does not exist`);
    for (const p of n.prereqs.any) if (!nodeById.has(p)) err('DANGLING_PREREQ', `${n.id}: prereq.any "${p}" does not exist`);
    if (allPrereqs(n).includes(n.id)) err('CYCLE', `${n.id} lists itself as a prerequisite`);
    if (n.doctrineGroup !== null && !groupById.has(n.doctrineGroup)) err('DANGLING_GROUP', `${n.id}: doctrineGroup "${n.doctrineGroup}" does not exist`);
    for (const e of n.effects) {
      switch (e.kind) {
        case 'unlockComponent':
          if (!componentById.has(e.componentId)) err('DANGLING_COMPONENT', `${n.id}: unlocks unknown component "${e.componentId}"`);
          break;
        case 'unlockCategory':
          if (!categoryById.has(e.categoryId)) err('DANGLING_CATEGORY', `${n.id}: unlocks unknown category "${e.categoryId}"`);
          break;
        case 'unlockSegment':
          if (!segmentById.has(e.segmentId)) err('DANGLING_SEGMENT', `${n.id}: unlocks unknown segment "${e.segmentId}"`);
          break;
        case 'unlockBusinessModel':
          if (!(BUSINESS_MODELS as readonly string[]).includes(e.model)) err('BAD_MODEL', `${n.id}: unknown business model "${e.model}"`);
          break;
        case 'unlockFeature':
          if (!(FEATURE_FLAGS as readonly string[]).includes(e.feature)) err('BAD_FEATURE', `${n.id}: unknown feature "${e.feature}"`);
          break;
        case 'modifier':
          if (!isModifierKey(e.key)) err('BAD_MODIFIER_KEY', `${n.id}: unknown modifier key "${String(e.key)}"`);
          break;
      }
    }
    for (const r of n.moonshot?.related ?? []) {
      if (!nodeById.has(r.nodeId)) err('DANGLING_RELATED', `${n.id}: moonshot related node "${r.nodeId}" does not exist`);
    }
  }

  // ---- 3. cycles and eras ---------------------------------------------------------------------------
  const cycle = findCycle(nodes);
  if (cycle) err('CYCLE', `prerequisite cycle: ${cycle.join(' -> ')}`);
  for (const n of nodes) {
    if (n.prereqs.era > n.era) err('PREREQ_ERA', `${n.id}: prereqs.era ${n.prereqs.era} is later than node era ${n.era}`);
    if (n.prereqs.era < 1) err('PREREQ_ERA', `${n.id}: prereqs.era ${n.prereqs.era} < 1`);
    for (const p of allPrereqs(n)) {
      const pn = nodeById.get(p);
      if (pn && pn.era > n.era) err('PREREQ_ERA', `${n.id} (era ${n.era}) requires ${p} from later era ${pn.era}`);
    }
    if (n.starting && allPrereqs(n).length > 0) err('STARTING_HAS_PREREQS', `${n.id}: starting nodes cannot have prerequisites`);
  }

  // ---- 5. doctrines (before reachability so conflicts get specific messages) ---------------------------
  const optionToGroup = new Map<string, string>();
  for (const g of groups) {
    if (g.options.length < 2 || g.options.length > 3) err('GROUP_SIZE', `group ${g.id} has ${g.options.length} options, need 2-3`);
    if (new Set(g.options).size !== g.options.length) err('GROUP_SIZE', `group ${g.id} lists an option twice`);
    for (const o of g.options) {
      const opn = nodeById.get(o);
      if (!opn) {
        err('DANGLING_OPTION', `group ${g.id}: option "${o}" does not exist`);
        continue;
      }
      if (optionToGroup.has(o)) err('OPTION_IN_TWO_GROUPS', `${o} is an option of both ${optionToGroup.get(o)} and ${g.id}`);
      optionToGroup.set(o, g.id);
      if (opn.type !== 'doctrine') err('OPTION_NOT_DOCTRINE', `group ${g.id}: option ${o} is type "${opn.type}", not doctrine`);
      if (opn.doctrineGroup !== g.id) err('OPTION_BACKLINK', `group ${g.id}: option ${o} points at group "${String(opn.doctrineGroup)}"`);
      if (opn.era !== g.era) err('OPTION_ERA', `group ${g.id} (era ${g.era}): option ${o} is era ${opn.era}`);
    }
  }
  if (groups.length < opt.minDoctrineGroups) err('TOO_FEW_GROUPS', `${groups.length} doctrine groups, need at least ${opt.minDoctrineGroups}`);
  for (const n of nodes) {
    if (n.type === 'doctrine' && n.doctrineGroup === null) err('DOCTRINE_NO_GROUP', `${n.id}: doctrine node without doctrineGroup`);
    if (n.type !== 'doctrine' && n.doctrineGroup !== null) err('GROUP_ON_NON_DOCTRINE', `${n.id}: only doctrine nodes may set doctrineGroup`);
    if (n.type === 'doctrine' && n.doctrineGroup !== null && !optionToGroup.has(n.id) && groupById.has(n.doctrineGroup)) {
      err('OPTION_UNLISTED', `${n.id}: doctrine node is not listed in group ${n.doctrineGroup}`);
    }
    if (n.type === 'doctrine') {
      let good = 0;
      let bad = 0;
      for (const e of n.effects) {
        if (e.kind !== 'modifier' || !isModifierKey(e.key)) continue;
        const j = judge(e.key, e.op, e.value);
        if (j === 'good') good++;
        if (j === 'bad') bad++;
      }
      if (good === 0 || bad === 0) err('DOCTRINE_NO_TRADEOFF', `${n.id}: doctrine needs >=1 beneficial and >=1 harmful modifier (has ${good} good, ${bad} bad)`);
    }
    // a node's `all` may not contain two options of one group
    const seen = new Map<string, string>();
    for (const p of n.prereqs.all) {
      const g = optionToGroup.get(p);
      if (g === undefined) continue;
      const other = seen.get(g);
      if (other !== undefined) err('DOCTRINE_CONFLICT', `${n.id}: requires both ${other} and ${p}, mutually exclusive options of group ${g}`);
      seen.set(g, p);
    }
  }

  // ---- 4. reachability ---------------------------------------------------------------------------------
  const reach = reachableUnderSomeDoctrines(nodes, groups);
  for (const n of nodes) {
    if (!reach.has(n.id)) err('UNREACHABLE_NODE', `${n.id} cannot be researched from the starting nodes under any consistent doctrine choice`);
  }

  // ---- 6. moonshots ------------------------------------------------------------------------------------------
  const moonshots = nodes.filter((n) => n.type === 'moonshot');
  if (moonshots.length < opt.minMoonshots) err('TOO_FEW_MOONSHOTS', `${moonshots.length} moonshots, need at least ${opt.minMoonshots}`);
  const victoryCount: Record<string, number> = { agi: 0, quantum: 0, fusion: 0 };
  for (const n of nodes) {
    if (n.type === 'moonshot' && n.moonshot === null) err('MOONSHOT_NO_SPEC', `${n.id}: moonshot node without moonshot spec`);
    if (n.type !== 'moonshot' && n.moonshot !== null) err('SPEC_ON_NON_MOONSHOT', `${n.id}: only moonshot nodes may set moonshot`);
    const m = n.moonshot;
    if (n.type !== 'moonshot' || m === null) continue;
    if (m.victory !== null) {
      if (m.victory in victoryCount) victoryCount[m.victory] = (victoryCount[m.victory] ?? 0) + 1;
      else err('BAD_VICTORY', `${n.id}: unknown victory "${String(m.victory)}"`);
    }
    const relatedIds = m.related.map((r) => r.nodeId);
    if (new Set(relatedIds).size !== relatedIds.length) err('MOONSHOT_RELATED', `${n.id}: duplicate related nodes`);
    if (relatedIds.includes(n.id)) err('MOONSHOT_RELATED', `${n.id}: lists itself as related`);
    if (m.related.length < 4) err('MOONSHOT_RELATED', `${n.id}: ${m.related.length} related nodes, need >=4`);
    const relDisciplines = new Set(relatedIds.map((id) => nodeById.get(id)?.discipline).filter((d) => d !== undefined));
    if (relDisciplines.size < 2) err('MOONSHOT_RELATED', `${n.id}: related nodes span ${relDisciplines.size} discipline(s), need >=2`);
    for (const r of m.related) if (!(r.bonus > 0 && r.bonus <= 0.2)) err('MOONSHOT_BONUS', `${n.id}: related bonus ${r.bonus} for ${r.nodeId} not in (0, 0.2]`);
    if (!(m.successBase > 0 && m.successBase < 1)) err('MOONSHOT_CHANCE', `${n.id}: successBase ${m.successBase} not in (0,1)`);
    if (!(m.maxChance > m.successBase && m.maxChance <= 1)) err('MOONSHOT_CHANCE', `${n.id}: maxChance ${m.maxChance} must be in (successBase, 1]`);
    const full = m.successBase + m.related.reduce((a, r) => a + r.bonus, 0);
    if (full < m.maxChance - 0.1) err('MOONSHOT_CHANCE', `${n.id}: full investment gives ${full.toFixed(2)}, below maxChance-0.1 (${(m.maxChance - 0.1).toFixed(2)})`);
    if (!(m.computePerWeek > 0)) err('MOONSHOT_COMPUTE', `${n.id}: computePerWeek must be positive`);
    if (!(m.failure.keepFrac >= 0 && m.failure.keepFrac < 1 && m.failure.cooldownWeeks > 0)) err('MOONSHOT_FAILURE', `${n.id}: bad failure spec`);
    if (n.era < 5) err('MOONSHOT_ERA', `${n.id}: moonshots belong to era 5 or later`);
    if (n.effects.length === 0) err('NODE_NO_EFFECT', `${n.id}: moonshot has no reward effects`);
  }
  for (const v of ['agi', 'quantum', 'fusion']) {
    if (victoryCount[v] !== 1) err('VICTORY_MOONSHOT', `victory moonshot "${v}" appears ${victoryCount[v]} times, need exactly once`);
  }

  // ---- 7. unlocks -----------------------------------------------------------------------------------------------
  const unlockers = {
    component: new Map<string, string[]>(),
    category: new Map<string, string[]>(),
    segment: new Map<string, string[]>(),
    model: new Map<string, string[]>(),
    feature: new Map<string, string[]>(),
  };
  const push = (m: Map<string, string[]>, key: string, id: string): void => void m.set(key, [...(m.get(key) ?? []), id]);
  for (const n of nodes) {
    for (const e of n.effects) {
      if (e.kind === 'unlockComponent') push(unlockers.component, e.componentId, n.id);
      else if (e.kind === 'unlockCategory') push(unlockers.category, e.categoryId, n.id);
      else if (e.kind === 'unlockSegment') push(unlockers.segment, e.segmentId, n.id);
      else if (e.kind === 'unlockBusinessModel') push(unlockers.model, e.model, n.id);
      else if (e.kind === 'unlockFeature') push(unlockers.feature, e.feature, n.id);
    }
    const hasUnlock = n.effects.some((e) => e.kind !== 'modifier');
    const hasModifier = n.effects.some((e) => e.kind === 'modifier');
    if (n.type === 'tech' && !hasUnlock) err('TECH_NO_UNLOCK', `${n.id}: tech node must unlock something`);
    if (n.type === 'process' && !hasModifier) err('PROCESS_NO_MODIFIER', `${n.id}: process node must apply a modifier`);
    if (n.effects.length === 0) err('NODE_NO_EFFECT', `${n.id}: node has no effects`);
  }
  const unlockedByStarting = (ids: string[] | undefined): boolean => (ids ?? []).some((id) => nodeById.get(id)?.starting === true);
  for (const c of data.components) {
    const ids = unlockers.component.get(c.id) ?? [];
    if (ids.length !== 1) err('COMPONENT_UNLOCK_COUNT', `component ${c.id} is unlocked by ${ids.length} nodes (${ids.join(', ') || 'none'}), need exactly 1`);
    else if (!unlockedByStarting(ids) && !reach.has(ids[0] ?? '')) err('COMPONENT_UNREACHABLE', `component ${c.id}: unlocking node ${ids[0]} is unreachable`);
  }
  for (const c of data.categories) {
    const ids = unlockers.category.get(c.id) ?? [];
    if (ids.length !== 1) err('CATEGORY_UNLOCK_COUNT', `category ${c.id} is unlocked by ${ids.length} nodes (${ids.join(', ') || 'none'}), need exactly 1`);
  }
  for (const s of data.segments) {
    const ids = unlockers.segment.get(s.id) ?? [];
    if (s.requiresUnlock && ids.length !== 1) err('SEGMENT_UNLOCK_COUNT', `segment ${s.id} requires an unlock but is unlocked by ${ids.length} nodes`);
    if (!s.requiresUnlock && ids.length > 0) warn('SEGMENT_UNLOCK_UNNEEDED', `segment ${s.id} does not require unlock but ${ids.join(', ')} unlocks it`);
  }
  for (const m of BUSINESS_MODELS) {
    if ((unlockers.model.get(m) ?? []).length === 0) err('MODEL_NOT_UNLOCKABLE', `business model "${m}" is never unlocked`);
  }
  for (const f of FEATURE_FLAGS) {
    if ((unlockers.feature.get(f) ?? []).length === 0) err('FEATURE_NOT_UNLOCKABLE', `feature "${f}" is never unlocked`);
  }
  for (const m of BUSINESS_MODELS) {
    if (m !== 'platformFees' && !data.categories.some((c) => c.businessModels.includes(m))) {
      err('MODEL_UNUSED', `no category allows business model "${m}"`);
    }
  }

  // ---- 8. modifiers ----------------------------------------------------------------------------------------------------
  let processTotal = 0;
  let processWithTradeoff = 0;
  for (const n of nodes) {
    let bad = 0;
    for (const e of n.effects) {
      if (e.kind !== 'modifier' || !isModifierKey(e.key)) continue;
      const kind = kindOf(e.key);
      if (e.op !== kind) {
        err('MODIFIER_OP', `${n.id}: ${e.key} is a '${kind}' key but uses op '${e.op}'`);
        continue;
      }
      if (!Number.isFinite(e.value)) {
        err('MODIFIER_VALUE', `${n.id}: ${e.key} value is not finite`);
        continue;
      }
      if (kind === 'mul') {
        if (e.value < MUL_RANGE.min || e.value > MUL_RANGE.max) err('MODIFIER_RANGE', `${n.id}: ${e.key} x${e.value} outside [${MUL_RANGE.min}, ${MUL_RANGE.max}]`);
        if (Math.abs(e.value - 1) < MUL_MIN_DELTA - 1e-9) err('MODIFIER_FILLER', `${n.id}: ${e.key} x${e.value} is filler (<${MUL_MIN_DELTA * 100}% change)`);
      } else {
        const b = ADD_BOUNDS[e.key];
        if (!b) err('MODIFIER_RANGE', `${n.id}: no bounds defined for add key ${e.key}`);
        else {
          if (e.value < b.min || e.value > b.max) err('MODIFIER_RANGE', `${n.id}: ${e.key} ${e.value} outside [${b.min}, ${b.max}]`);
          if (Math.abs(e.value) < b.step - 1e-9) err('MODIFIER_FILLER', `${n.id}: ${e.key} ${e.value} is filler (<${b.step})`);
        }
      }
      if (judge(e.key, e.op, e.value) === 'bad') bad++;
    }
    if (n.type === 'process') {
      processTotal++;
      if (bad > 0) processWithTradeoff++;
      if (!n.effects.some((e) => e.kind === 'modifier' && isModifierKey(e.key) && judge(e.key, e.op, e.value) === 'good')) {
        err('PROCESS_NO_BENEFIT', `${n.id}: process node has no beneficial modifier`);
      }
    }
  }
  if (processTotal > 0 && processWithTradeoff / processTotal < opt.minProcessTradeoffFrac) {
    err('PROCESS_TRADEOFFS', `only ${processWithTradeoff}/${processTotal} process nodes carry a tradeoff, need >= ${Math.round(opt.minProcessTradeoffFrac * 100)}%`);
  }

  // ---- 9. cross-discipline prerequisites ----------------------------------------------------------------------------------
  const lateNodes = nodes.filter((n) => n.era >= 2);
  const cross = lateNodes.filter((n) => allPrereqs(n).some((p) => {
    const pn = nodeById.get(p);
    return pn !== undefined && pn.discipline !== n.discipline;
  }));
  if (lateNodes.length > 0 && cross.length / lateNodes.length < opt.minCrossDisciplineFrac) {
    err('CROSS_DISCIPLINE', `only ${cross.length}/${lateNodes.length} era>=2 nodes have a cross-discipline prerequisite, need >= ${Math.round(opt.minCrossDisciplineFrac * 100)}%`);
  }

  // ---- 10. costs and entry nodes ------------------------------------------------------------------------------------------------
  for (const n of nodes) {
    const [lo, hi] = COST_RANGES[n.type];
    if (!(n.baseCost >= lo && n.baseCost <= hi)) err('COST_RANGE', `${n.id}: ${n.type} baseCost ${n.baseCost} outside [${lo}, ${hi}]`);
  }
  for (const d of DISCIPLINES) {
    for (let era = 1; era <= 6; era++) {
      const entries = nodes.filter((n) => {
        if (n.discipline !== d || n.era !== era) return false;
        return allPrereqs(n).every((p) => (nodeById.get(p)?.era ?? era) < era);
      });
      if ((cell.get(`${d}/${era}`) ?? 0) > 0 && entries.length < opt.minEntryNodesPerCell) {
        err('ENTRY_NODES', `${d} era ${era} has ${entries.length} entry nodes (prereqs only from earlier eras), need >= ${opt.minEntryNodesPerCell}`);
      }
    }
  }

  // ---- text hygiene ------------------------------------------------------------------------------------------------------------------
  for (const n of nodes) {
    if (!n.name.trim()) err('EMPTY_NAME', `${n.id}: empty name`);
    const sameName = nodes.find((o) => o !== n && o.name.trim().toLowerCase() === n.name.trim().toLowerCase());
    if (sameName && n.id < sameName.id) err('DUPLICATE_NAME', `${n.id} and ${sameName.id} are both named "${n.name}"`);
    checkFlavor(n.id, n.flavor, err);
    checkForbidden(`${n.id}`, `${n.name} ${n.flavor}`, err);
  }
  for (const c of data.categories) checkForbidden(c.id, c.name, err);
  for (const c of data.components) checkForbidden(c.id, c.name, err);
  for (const s of data.segments) checkForbidden(s.id, s.name, err);
  for (const a of data.archetypes) checkForbidden(a.id, a.name, err);

  // ---- categories & components -------------------------------------------------------------------------------------------------------
  validateCategories(data, categoryById, err);
  validateChannels(data, nodeById, unlockers, opt, err);
  validateCapacityTech(data, reach, err, opt);
  validateComponents(data, categoryById, err);
  validateSegments(data, categoryById, opt, err);

  // ---- archetypes ----------------------------------------------------------------------------------------------------------------------
  validateArchetypes(data, nodeById, unlockers, err, opt);

  // ---- events, eras, rival archetypes ------------------------------------------------------------------------------------------------
  validateV2(data, opt.v2, err);

  validateEras(data, err);
  validateEvents(data, err);
  validateRivalArchetypes(data, err);

  // ---- meta-progression: founder tree, scenarios, achievements ---------------------------------------------------------------------
  validateMeta(data, err);

  // ---- weekly challenge: mutators, banned pairs, the scenario pool (weekly-m36.md §3) -------------------------------------------------
  validateWeekly(data, err);
  for (const m of data.weeklyMutators) checkForbidden(`weekly mutator ${m.id}`, `${m.name} ${m.description}`, err);

  // ---- names ----------------------------------------------------------------------------------------------------------------------------
  for (const [label, pool] of [['first', data.names.first], ['last', data.names.last]] as const) {
    if (pool.length < opt.minNames) err('NAMES', `${pool.length} ${label} names, need at least ${opt.minNames}`);
    if (new Set(pool).size !== pool.length) err('NAMES', `duplicate ${label} names`);
    if (pool.some((s) => s.trim() === '')) err('NAMES', `empty ${label} name`);
  }

  return { errors, warnings };
}

// ------------------------------------------------------------------------------------------------------------
function uniqueMap<T extends { id: string }>(items: readonly T[], label: string, err: (c: string, m: string) => void): Map<string, T> {
  const m = new Map<string, T>();
  for (const item of items) {
    if (m.has(item.id)) err('DUPLICATE_ID', `duplicate ${label} id "${item.id}"`);
    m.set(item.id, item);
  }
  return m;
}

function checkFlavor(id: string, flavor: string, err: (c: string, m: string) => void): void {
  const f = flavor.trim();
  if (f.length < 20) err('FLAVOR', `${id}: flavor line missing or too short`);
  else if (!/[.!?]$/.test(f) || /[.!?]\s+[A-Z]/.test(f)) err('FLAVOR', `${id}: flavor must be exactly one sentence`);
}

export function checkForbidden(id: string, text: string, err: (c: string, m: string) => void): void {
  for (const name of FORBIDDEN_NAMES) {
    const re = new RegExp(`(^|[^A-Za-z])${name.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}($|[^A-Za-z])`);
    if (re.test(text)) err('REAL_NAME', `${id}: mentions real name "${name}"`);
  }
}

function validateCategories(data: GameData, byId: Map<string, ProductCategory>, err: (c: string, m: string) => void): void {
  for (const c of data.categories) {
    const to = c.eraTo ?? 6;
    if (!(c.eraFrom >= 1 && c.eraFrom <= to && to <= 6)) err('CATEGORY_ERA', `${c.id}: bad era range ${c.eraFrom}-${String(c.eraTo)}`);
    if (c.businessModels.length === 0) err('CATEGORY_MODELS', `${c.id}: no business models`);
    for (const m of c.businessModels) if (!(BUSINESS_MODELS as readonly string[]).includes(m)) err('BAD_MODEL', `${c.id}: unknown model "${m}"`);
    if (c.businessModels.includes('platformFees')) err('CATEGORY_MODELS', `${c.id}: platformFees is not a primary business model`);
    for (const h of c.hostCategories) if (!byId.has(h)) err('DANGLING_CATEGORY', `${c.id}: host category "${h}" does not exist`);
    if (c.hostCategories.length > 0 && !c.hostCategories.some((h) => (byId.get(h)?.eraFrom ?? 99) <= c.eraFrom)) {
      err('HOST_ERA', `${c.id} (era ${c.eraFrom}) has no host category available by that era (${c.hostCategories.join(', ')})`);
    }
    const slotIds = c.slots.map((s) => s.id);
    if (new Set(slotIds).size !== slotIds.length) err('CATEGORY_SLOTS', `${c.id}: duplicate slot ids`);
    if (!c.slots.some((s) => s.required)) err('CATEGORY_SLOTS', `${c.id}: needs at least one required slot`);
    if (c.refPrice.length !== 6 || c.refPrice.some((p) => !(p > 0))) err('CATEGORY_NUMBERS', `${c.id}: refPrice needs 6 positive numbers`);
    if (c.netRef.length !== 6 || c.netRef.some((p) => !(p > 0))) err('CATEGORY_NUMBERS', `${c.id}: netRef needs 6 positive numbers`);
    if (!(c.baseDP > 0) || !(c.lifespanWeeks > 0) || c.computePerKUser < 0 || c.dataPerKUser < 0) err('CATEGORY_NUMBERS', `${c.id}: baseDP/lifespanWeeks must be positive, compute/data non-negative`);
    if (c.platformBaseFee < 0 || c.platformBaseFee > 0.4) err('CATEGORY_NUMBERS', `${c.id}: platformBaseFee ${c.platformBaseFee} outside [0, 0.4]`);
    if (c.platformBaseFee > 0 && !c.isPlatform) err('CATEGORY_NUMBERS', `${c.id}: charges platform fees but isPlatform is false`);
  }
}

function validateComponents(data: GameData, catById: Map<string, ProductCategory>, err: (c: string, m: string) => void): void {
  for (const comp of data.components) {
    if (comp.categories.length === 0) err('COMPONENT_CATEGORIES', `${comp.id}: no categories`);
    if (!(comp.era >= 1 && comp.era <= 6)) err('COMPONENT_ERA', `${comp.id}: era ${comp.era} not in 1..6`);
    if (!(comp.difficulty > 0)) err('COMPONENT_NUMBERS', `${comp.id}: difficulty must be positive`);
    const scores = Object.entries(comp.scores);
    if (scores.length === 0) err('COMPONENT_SCORES', `${comp.id}: no feature scores`);
    for (const [dim, v] of scores) {
      if (!dimsSet.has(dim)) err('COMPONENT_SCORES', `${comp.id}: unknown feature dimension "${dim}"`);
      if (!(typeof v === 'number' && v >= 0 && v <= 10)) err('COMPONENT_SCORES', `${comp.id}: score ${dim}=${String(v)} outside 0..10`);
    }
    const cats = comp.categories.map((id) => catById.get(id));
    for (const [i, c] of cats.entries()) {
      const id = comp.categories[i] ?? '?';
      if (!c) {
        err('DANGLING_CATEGORY', `${comp.id}: category "${id}" does not exist`);
        continue;
      }
      if (!c.slots.some((s) => s.id === comp.slot)) err('COMPONENT_SLOT', `${comp.id}: category ${id} has no slot "${comp.slot}"`);
      if (c.eraTo !== null && comp.era > c.eraTo) err('COMPONENT_ERA', `${comp.id} (era ${comp.era}) is newer than category ${id} (ends era ${c.eraTo})`);
    }
    const hardwareOnly = cats.length > 0 && cats.every((c) => c?.kind === 'hardware');
    if (hardwareOnly && !(comp.unitCost > 0)) err('COMPONENT_NUMBERS', `${comp.id}: hardware component needs a positive unitCost`);
    if (comp.unitCost < 0) err('COMPONENT_NUMBERS', `${comp.id}: negative unitCost`);
  }
  for (const c of data.categories) {
    for (const s of c.slots) {
      const options = data.components.filter((x) => x.slot === s.id && x.categories.includes(c.id));
      if (options.length === 0) err('SLOT_EMPTY', `${c.id}: slot "${s.id}" has no components`);
      else if (s.required && !options.some((x) => x.era <= c.eraFrom)) {
        err('SLOT_NOT_PLAYABLE', `${c.id}: required slot "${s.id}" has no component available by era ${c.eraFrom}`);
      }
    }
  }
}

function validateSegments(
  data: GameData,
  catById: Map<string, ProductCategory>,
  opt: ValidatorOptions,
  err: (c: string, m: string) => void,
): void {
  const eraTotals = [0, 0, 0, 0, 0, 0];
  const mixTotals = new Map<string, number[]>();
  for (const c of data.categories) mixTotals.set(c.id, [0, 0, 0, 0, 0, 0]);
  for (const s of data.segments) {
    if (s.eras.length !== 6) {
      err('SEGMENT_ERAS', `${s.id}: needs 6 era entries, has ${s.eras.length}`);
      continue;
    }
    s.eras.forEach((e, i) => {
      const era = i + 1;
      const tag = `${s.id} era ${era}`;
      eraTotals[i] = (eraTotals[i] ?? 0) + e.size;
      if (!(e.size > 0)) err('SEGMENT_NUMBERS', `${tag}: size must be positive`);
      if (!(e.growth >= -0.5 && e.growth <= 1.5)) err('SEGMENT_NUMBERS', `${tag}: growth ${e.growth} outside [-0.5, 1.5]`);
      if (!(e.priceSensitivity >= 0.5 && e.priceSensitivity <= 3)) err('SEGMENT_NUMBERS', `${tag}: priceSensitivity ${e.priceSensitivity} outside [0.5, 3]`);
      if (!(e.qualityWeight >= 0.5 && e.qualityWeight <= 2)) err('SEGMENT_NUMBERS', `${tag}: qualityWeight ${e.qualityWeight} outside [0.5, 2]`);
      if (!(e.brandWeight >= 0.3 && e.brandWeight <= 1.5)) err('SEGMENT_NUMBERS', `${tag}: brandWeight ${e.brandWeight} outside [0.3, 1.5]`);
      if (!(e.outsideUtility >= -1 && e.outsideUtility <= 1)) err('SEGMENT_NUMBERS', `${tag}: outsideUtility ${e.outsideUtility} outside [-1, 1]`);
      const w = FEATURE_DIMS.map((d) => e.featureWeights[d]);
      if (w.some((x) => !(typeof x === 'number' && x >= 0))) err('SEGMENT_WEIGHTS', `${tag}: featureWeights must define all ${FEATURE_DIMS.length} dimensions, non-negative`);
      const sum = w.reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
      if (Math.abs(sum - 1) > 0.01) err('SEGMENT_WEIGHTS', `${tag}: featureWeights sum to ${sum.toFixed(3)}, need 1`);
      let mixSum = 0;
      for (const [catId, frac] of Object.entries(e.categoryMix)) {
        const c = catById.get(catId);
        if (!c) {
          err('DANGLING_CATEGORY', `${tag}: categoryMix references unknown category "${catId}"`);
          continue;
        }
        if (!(frac > 0)) err('SEGMENT_MIX', `${tag}: mix for ${catId} must be positive`);
        mixSum += frac;
        if (era < c.eraFrom || era > (c.eraTo ?? 6)) err('SEGMENT_MIX', `${tag}: mix includes ${catId}, which is not sellable in era ${era}`);
        const arr = mixTotals.get(catId);
        if (arr) arr[i] = (arr[i] ?? 0) + frac * e.size;
      }
      if (mixSum > 1 + 1e-6) err('SEGMENT_MIX', `${tag}: category mix sums to ${mixSum.toFixed(3)} > 1`);
    });
  }
  eraTotals.forEach((total, i) => {
    const target = opt.eraMoneyScale[i];
    if (target !== undefined && Math.abs(total / target - 1) > opt.eraMoneyTolerance) {
      err('SEGMENT_SCALE', `era ${i + 1}: segment sizes sum to ${total.toExponential(2)}, expected ${target.toExponential(2)} within ${opt.eraMoneyTolerance * 100}%`);
    }
  });
  for (const c of data.categories) {
    for (let era = c.eraFrom; era <= (c.eraTo ?? 6); era++) {
      if ((mixTotals.get(c.id)?.[era - 1] ?? 0) <= 0) err('CATEGORY_NO_DEMAND', `${c.id}: no segment buys it in era ${era}`);
    }
  }
  const segIds = new Set(data.segments.map((s) => s.id));
  for (const need of ['hobbyist', 'home', 'students', 'smb', 'enterprise', 'government', 'developers', 'gamers', 'creators']) {
    if (!segIds.has(need)) err('SEGMENT_MISSING', `required segment "${need}" is missing`);
  }
}

function validateArchetypes(
  data: GameData,
  nodeById: Map<string, TechNode>,
  unlockers: { component: Map<string, string[]>; category: Map<string, string[]>; segment: Map<string, string[]>; model: Map<string, string[]> },
  err: (c: string, m: string) => void,
  opt: ValidatorOptions,
): void {
  if (data.archetypes.length < opt.minArchetypes) err('TOO_FEW_ARCHETYPES', `${data.archetypes.length} archetypes, need at least ${opt.minArchetypes}`);
  const optionToGroup = new Map(data.doctrineGroups.flatMap((g) => g.options.map((o) => [o, g.id] as const)));
  const covered = new Set<string>();
  const victories = new Set<string>();
  for (const a of data.archetypes) {
    victories.add(a.victory);
    const tag = `archetype ${a.id}`;
    const targets = new Set<string>();
    const need = (nodeIds: string[] | undefined, what: string): void => {
      if (!nodeIds || nodeIds.length === 0) err('ARCH_PATH', `${tag}: nothing unlocks ${what}`);
      else targets.add(nodeIds.join('|'));
    };
    // doctrines: distinct groups, real doctrine nodes
    const groupsPicked = new Map<string, string>();
    for (const d of a.doctrines) {
      const g = optionToGroup.get(d);
      if (g === undefined) {
        err('ARCH_REF', `${tag}: "${d}" is not a doctrine option`);
        continue;
      }
      const prev = groupsPicked.get(g);
      if (prev !== undefined) err('ARCH_DOCTRINE_CONFLICT', `${tag}: picks both ${prev} and ${d} from group ${g}`);
      groupsPicked.set(g, d);
      covered.add(d);
    }
    for (const id of a.categories) if (!data.categories.some((c) => c.id === id)) err('ARCH_REF', `${tag}: unknown category "${id}"`);
    for (const id of a.segments) if (!data.segments.some((s) => s.id === id)) err('ARCH_REF', `${tag}: unknown segment "${id}"`);
    for (const id of a.moonshots) if (nodeById.get(id)?.type !== 'moonshot') err('ARCH_REF', `${tag}: "${id}" is not a moonshot node`);
    if (['agi', 'quantum', 'fusion'].includes(a.victory)) {
      const hasVictoryNode = a.moonshots.some((id) => nodeById.get(id)?.moonshot?.victory === a.victory);
      if (!hasVictoryNode) err('ARCH_VICTORY', `${tag}: victory "${a.victory}" requires its moonshot node in moonshots`);
    }

    const reach = reachableWithDoctrines(data.techTree, data.doctrineGroups, new Set(a.doctrines));
    const reachableAny = (ids: string[] | undefined): boolean => (ids ?? []).some((id) => reach.has(id));

    for (const d of a.doctrines) if (nodeById.has(d) && !reach.has(d)) err('ARCH_PATH', `${tag}: doctrine ${d} is unreachable with the archetype's other doctrines`);
    for (const m of a.moonshots) if (nodeById.has(m) && !reach.has(m)) err('ARCH_PATH', `${tag}: moonshot ${m} is unreachable`);
    for (const catId of a.categories) {
      const cat = data.categories.find((c) => c.id === catId);
      if (!cat) continue;
      need(unlockers.category.get(catId), `category ${catId}`);
      if (!reachableAny(unlockers.category.get(catId))) err('ARCH_PATH', `${tag}: category ${catId} is unreachable (unlock ${(unlockers.category.get(catId) ?? []).join(', ')})`);
      for (const slot of cat.slots.filter((s) => s.required)) {
        const options = data.components.filter((c) => c.slot === slot.id && c.categories.includes(catId));
        if (!options.some((c) => reachableAny(unlockers.component.get(c.id)))) {
          err('ARCH_PATH', `${tag}: no reachable component for required slot "${slot.id}" of ${catId}`);
        }
      }
    }
    for (const segId of a.segments) {
      const seg = data.segments.find((s) => s.id === segId);
      if (seg?.requiresUnlock && !reachableAny(unlockers.segment.get(segId))) err('ARCH_PATH', `${tag}: segment ${segId} requires an unlock that is unreachable`);
      // at least one of the archetype's categories must sell into the segment in some era
      if (seg && !seg.eras.some((e) => a.categories.some((c) => (e.categoryMix[c] ?? 0) > 0))) {
        err('ARCH_DEMAND', `${tag}: segment ${segId} never buys any of the archetype's categories`);
      }
    }
    for (const m of a.models) {
      if (!reachableAny(unlockers.model.get(m))) err('ARCH_PATH', `${tag}: business model ${m} is unreachable`);
      if (m !== 'platformFees' && !a.categories.some((c) => data.categories.find((x) => x.id === c)?.businessModels.includes(m))) {
        err('ARCH_MODEL', `${tag}: none of its categories can use business model ${m}`);
      }
    }
    if (a.categories.length < 4) err('ARCH_SHAPE', `${tag}: needs at least 4 categories`);
    if (a.segments.length < 3) err('ARCH_SHAPE', `${tag}: needs at least 3 segments`);
    if (a.doctrines.length < 6) err('ARCH_SHAPE', `${tag}: needs at least 6 doctrine picks`);
  }
  for (const g of data.doctrineGroups) {
    for (const o of g.options) if (!covered.has(o)) err('ARCH_DOCTRINE_COVERAGE', `doctrine ${o} is not chosen by any archetype`);
  }
  for (const v of ['marketCap', 'dominance', 'legacy', 'agi', 'quantum', 'fusion']) {
    if (!victories.has(v)) err('ARCH_VICTORY_COVERAGE', `no archetype pursues victory "${v}"`);
  }
}

// ------------------------------------------------------------------------------------------------------------
export interface Summary {
  nodes: number;
  byDiscipline: Record<string, number>;
  byEra: Record<number, number>;
  byType: Record<string, number>;
  cells: Record<string, Record<number, number>>;
  doctrineGroups: number;
  doctrineOptions: number;
  moonshots: number;
  categories: number;
  components: number;
  segments: number;
  archetypes: number;
  names: { first: number; last: number };
  events: { total: number; byMode: Record<string, number>; byCategory: Record<string, number>; byEra: Record<string, number>; major: number };
  rivalArchetypes: number;
  rivalNames: number;
  meta: MetaSummary;
}

export function summarize(data: GameData): Summary {
  const byDiscipline: Record<string, number> = {};
  const byEra: Record<number, number> = {};
  const byType: Record<string, number> = {};
  const cells: Record<string, Record<number, number>> = {};
  for (const n of data.techTree) {
    byDiscipline[n.discipline] = (byDiscipline[n.discipline] ?? 0) + 1;
    byEra[n.era] = (byEra[n.era] ?? 0) + 1;
    byType[n.type] = (byType[n.type] ?? 0) + 1;
    const row = (cells[n.discipline] ??= {});
    row[n.era] = (row[n.era] ?? 0) + 1;
  }
  return {
    nodes: data.techTree.length,
    byDiscipline,
    byEra,
    byType,
    cells,
    doctrineGroups: data.doctrineGroups.length,
    doctrineOptions: data.doctrineGroups.reduce((a, g) => a + g.options.length, 0),
    moonshots: byType['moonshot'] ?? 0,
    categories: data.categories.length,
    components: data.components.length,
    segments: data.segments.length,
    archetypes: data.archetypes.length,
    names: { first: data.names.first.length, last: data.names.last.length },
    events: summarizeEvents(data),
    rivalArchetypes: data.rivalArchetypes.length,
    rivalNames: data.rivalArchetypes.reduce((a, r) => a + r.names.length, 0),
    meta: summarizeMeta(data),
  };
}


/** Events grouped by mode, category and the first era they can fire in ('any' when no era gate). */
function summarizeEvents(data: GameData): Summary['events'] {
  const byMode: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  const byEra: Record<string, number> = {};
  for (const e of data.events) {
    byMode[e.trigger.mode] = (byMode[e.trigger.mode] ?? 0) + 1;
    byCategory[e.category] = (byCategory[e.category] ?? 0) + 1;
    let first: number | null = null;
    for (const c of e.trigger.conditions) {
      if (c.kind === 'era') first = Math.max(first ?? 1, c.min);
      else if (c.kind === 'eraStarted') first = Math.max(first ?? 1, c.era);
    }
    const key = first === null ? 'any' : `E${first}+`;
    byEra[key] = (byEra[key] ?? 0) + 1;
  }
  return { total: data.events.length, byMode, byCategory, byEra, major: data.events.filter((e) => e.major).length };
}

/** Fulfillment channel per market.md 5.6b: ops for hardware, support for user-stock models, sales for other b2b, else ops. */
export function channelFor(c: ProductCategory, model: string): 'ops' | 'sales' | 'support' {
  if (c.kind === 'hardware') return 'ops';
  if (model === 'subscription' || model === 'freemium' || model === 'ads') return 'support';
  return c.b2b ? 'sales' : 'ops';
}

function validateChannels(
  data: GameData,
  nodeById: Map<string, TechNode>,
  unlockers: { category: Map<string, string[]> },
  opt: ValidatorOptions,
  err: (c: string, m: string) => void,
): void {
  const ancestors = (id: string, seen = new Set<string>()): Set<string> => {
    if (seen.has(id)) return seen;
    seen.add(id);
    const n = nodeById.get(id);
    if (n) for (const p of allPrereqs(n)) ancestors(p, seen);
    return seen;
  };
  for (const c of data.categories) {
    const channels = c.businessModels.map((m) => channelFor(c, m));
    if (channels.length === 0) err('CATEGORY_CHANNEL', `${c.id}: no fulfillment channel (no business models)`);
    if (c.kind !== 'hardware' && c.computePerKUser > 0 && !channels.includes('support')) {
      err('HOSTED_CHANNEL', `${c.id}: needs compute (${c.computePerKUser}/kuser) but allows no subscription/freemium/ads model, so no hosted support channel`);
    }
    if (c.computePerKUser >= opt.hostedComputeThreshold) {
      const unl = unlockers.category.get(c.id) ?? [];
      const ok = unl.length > 0 && unl.every((u) => [...ancestors(u)].some((a) => opt.computeTechIds.includes(a)));
      if (!ok) err('HOSTED_NO_COMPUTE_TECH', `${c.id}: compute-heavy hosted category must be unlocked downstream of a compute tech (${opt.computeTechIds.join(', ')})`);
    }
  }
}

/** The modifier key that raises each fulfillment channel's capacity (market.md §5.6b). */
export const CAPACITY_KEYS = { ops: 'opsCapacity', sales: 'salesEff', support: 'supportCapacity' } as const;

/**
 * Every capacity channel needs at least one reachable, capacity-raising node by `capacityByEra`, and every
 * non-doctrine capacity node must carry a real downside (no pure upgrades).
 */
function validateCapacityTech(data: GameData, reach: ReadonlySet<string>, err: (c: string, m: string) => void, opt: ValidatorOptions): void {
  for (const [channel, key] of Object.entries(CAPACITY_KEYS)) {
    const raisers = data.techTree.filter((n) =>
      n.effects.some((e) => e.kind === 'modifier' && e.key === key && judge(key, e.op, e.value) === 'good'));
    if (!raisers.some((n) => n.type !== 'doctrine' && n.era <= opt.capacityByEra && reach.has(n.id))) {
      err('CAPACITY_CHANNEL', `no reachable node raising ${key} (${channel} capacity) by era ${opt.capacityByEra}`);
    }
    for (const n of raisers) {
      if (n.type === 'doctrine') continue;
      const hasDownside = n.effects.some((e) => e.kind === 'modifier' && isModifierKey(e.key) && judge(e.key, e.op, e.value) === 'bad');
      if (!hasDownside) err('CAPACITY_NO_TRADEOFF', `${n.id}: raises ${key} with no downside`);
    }
  }
}
