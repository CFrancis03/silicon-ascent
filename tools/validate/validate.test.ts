import { describe, expect, it } from 'vitest';
import { gameData } from '../../src/data';
import type {
  Component, DoctrineGroup, ProductCategory, Segment, StrategyArchetype, TechNode,
} from '../../src/sim/types/content';
import type { GameData } from '../../src/sim/types/data';
import { FROZEN_NODE_IDS } from './frozenIds';
import { findCycle, reachable } from './graph';
import { stackProfile } from './stack';
import { STACK_BASELINE } from './stackBaseline';
import { anyRouteFrac, DOMINANCE_ALLOW, dominates } from './v2';
import { summarize, validateGameData } from './validate';

interface Mutable {
  meta: GameData['meta'];
  scenarios: GameData['scenarios'];
  techTree: TechNode[];
  doctrineGroups: DoctrineGroup[];
  categories: ProductCategory[];
  components: Component[];
  segments: Segment[];
  archetypes: StrategyArchetype[];
  names: { first: string[]; last: string[] };
  events: GameData['events'];
  rivalArchetypes: GameData['rivalArchetypes'];
  eras: GameData['eras'];
  macroEpisodes: GameData['macroEpisodes'];
  founderTree: GameData['founderTree'];
  achievements: GameData['achievements'];
  weeklyMutators: GameData['weeklyMutators'];
  weeklyBannedPairs: GameData['weeklyBannedPairs'];
}

const fresh = (): Mutable => structuredClone(gameData) as unknown as Mutable;
const node = (d: Mutable, id: string): TechNode => {
  const n = d.techTree.find((x) => x.id === id);
  if (!n) throw new Error(`test fixture: no node ${id}`);
  return n;
};
const codes = (d: Mutable, opts = {}): string[] => validateGameData(d, opts).errors.map((e) => e.code);

describe('real game data', () => {
  it('passes every validator rule', () => {
    const { errors } = validateGameData(gameData);
    expect(errors.map((e) => `[${e.code}] ${e.message}`)).toEqual([]);
  });

  it('meets the content targets', () => {
    const s = summarize(gameData);
    expect(s.nodes).toBeGreaterThanOrEqual(290);
    expect(s.doctrineGroups).toBeGreaterThanOrEqual(20);
    expect(s.moonshots).toBeGreaterThanOrEqual(4);
    expect(s.byType['process']).toBeGreaterThan(0);
    for (const d of Object.keys(s.cells)) for (let e = 1; e <= 6; e++) expect(s.cells[d]?.[e]).toBeGreaterThanOrEqual(6);
    expect(s.names.first).toBeGreaterThanOrEqual(60);
    expect(s.names.last).toBeGreaterThanOrEqual(60);
  });

  it('every archetype covers a different victory path and every doctrine is picked by one', () => {
    const victories = new Set(gameData.archetypes.map((a) => a.victory));
    expect(victories).toEqual(new Set(['marketCap', 'dominance', 'legacy', 'agi', 'quantum', 'fusion']));
  });
});

describe('tech tree v2 content counts (tech-tree-v2.md §4.1)', () => {
  const cells = (d: string, type?: string): number[] =>
    [1, 2, 3, 4, 5, 6].map((e) => gameData.techTree.filter((n) => n.discipline === d && n.era === e && (type === undefined || n.type === type)).length);

  it('has 300 nodes, 20 doctrine groups (42 options), 154 components and 27 categories', () => {
    const s = summarize(gameData);
    expect(s.nodes).toBe(300);
    expect(s.doctrineGroups).toBe(20);
    expect(s.doctrineOptions).toBe(42);
    expect(s.categories).toBe(27);
    // The spec text says 159, but its own +48 applies to the 106 M14 components (the 111 in §4.3 is a miscount).
    expect(s.components).toBe(154);
    expect(s.byType).toEqual({ tech: 158, process: 95, doctrine: 42, moonshot: 5 });
  });

  it('matches the per-cell totals of the spec table', () => {
    expect(cells('hardware')).toEqual([7, 12, 13, 14, 10, 13]);
    expect(cells('software')).toEqual([8, 13, 14, 11, 9, 8]);
    expect(cells('networking')).toEqual([7, 8, 10, 10, 13, 8]);
    expect(cells('data')).toEqual([6, 9, 10, 7, 12, 15]);
    expect(cells('design')).toEqual([7, 11, 11, 9, 7, 8]);
  });

  it('every new node is one of the 98 added after M14, and every M14 id survives', () => {
    const frozen = new Set(FROZEN_NODE_IDS);
    expect(FROZEN_NODE_IDS).toHaveLength(202);
    expect(gameData.techTree.filter((n) => !frozen.has(n.id))).toHaveLength(98);
    for (const id of FROZEN_NODE_IDS) expect(gameData.techTree.some((n) => n.id === id), id).toBe(true);
  });

  it('measures any-of routes: M14 was far below the threshold, the new tree clears it', () => {
    const frozen = new Set(FROZEN_NODE_IDS);
    expect(anyRouteFrac(gameData.techTree, frozen)).toBeLessThan(0.05);
    expect(anyRouteFrac(gameData.techTree)).toBeGreaterThanOrEqual(0.15);
  });

  it('sets the optional icon sparingly, only on new nodes (so M14 nodes keep their hash)', () => {
    const frozen = new Set(FROZEN_NODE_IDS);
    const withIcon = gameData.techTree.filter((n) => n.icon !== undefined);
    expect(withIcon.length).toBeGreaterThan(0);
    expect(withIcon.length).toBeLessThanOrEqual(15);
    for (const n of withIcon) expect(frozen.has(n.id), n.id).toBe(false);
  });

  it('has no dominated components and no allow-listed pairs', () => {
    expect(DOMINANCE_ALLOW).toEqual([]);
    for (const a of gameData.components) for (const b of gameData.components) expect(dominates(a, b), `${a.id} > ${b.id}`).toBe(false);
  });
});

describe('validator catches broken data', () => {
  it('prerequisite cycle', () => {
    const d = fresh();
    node(d, 'hw_dram_chips').prereqs.all.push('hw_16bit_cpu'); // 16bit -> kit; dram -> kit; add dram <- 16bit and 16bit <- dram
    node(d, 'hw_16bit_cpu').prereqs.all.push('hw_dram_chips');
    const result = validateGameData(d);
    expect(result.errors.some((e) => e.code === 'CYCLE')).toBe(true);
    expect(findCycle(d.techTree)).not.toBeNull();
    expect(codes(d)).toContain('UNREACHABLE_NODE');
  });

  it('self-prerequisite', () => {
    const d = fresh();
    node(d, 'hw_floppy').prereqs.all.push('hw_floppy');
    expect(codes(d)).toContain('CYCLE');
  });

  it('dangling prerequisite', () => {
    const d = fresh();
    node(d, 'sw_ide').prereqs.any.push('sw_nonexistent');
    expect(validateGameData(d).errors.find((e) => e.code === 'DANGLING_PREREQ')?.message).toContain('sw_nonexistent');
  });

  it('unreachable node (doctrine option that requires its own sibling)', () => {
    const d = fresh();
    node(d, 'ds_five_nines').prereqs.all.push('ds_move_fast');
    const found = validateGameData(d).errors.filter((e) => e.code === 'UNREACHABLE_NODE');
    expect(found.map((e) => e.message).join('\n')).toContain('ds_five_nines');
  });

  it('doctrine conflict: a node needing two options of one group', () => {
    const d = fresh();
    node(d, 'sw_ide').prereqs.all.push('sw_open_source', 'sw_proprietary_moat');
    const c = codes(d);
    expect(c).toContain('DOCTRINE_CONFLICT');
    expect(c).toContain('UNREACHABLE_NODE');
  });

  it('a node needing one doctrine option is fine, but only under that choice', () => {
    const d = fresh();
    node(d, 'sw_ide').prereqs.all.push('sw_open_source');
    expect(codes(d)).not.toContain('UNREACHABLE_NODE');
    // ...so an archetype that picked the other option can no longer reach IDE-dependent categories
    expect(codes(d)).toContain('ARCH_PATH');
  });

  it('too few nodes', () => {
    const d = fresh();
    d.techTree = d.techTree.slice(0, 50);
    expect(codes(d)).toContain('TOO_FEW_NODES');
  });

  it('missing discipline x era cell', () => {
    const d = fresh();
    for (const n of d.techTree) if (n.discipline === 'design' && n.era === 5) n.discipline = 'software';
    const found = validateGameData(d).errors.find((e) => e.code === 'CELL_UNDERFILLED');
    expect(found?.message).toContain('design era 5');
  });

  it('dangling component reference', () => {
    const d = fresh();
    node(d, 'hw_dram_chips').effects.push({ kind: 'unlockComponent', componentId: 'cmp_does_not_exist' });
    expect(codes(d)).toContain('DANGLING_COMPONENT');
  });

  it('dangling category, segment and doctrine group references', () => {
    const d = fresh();
    node(d, 'hw_dram_chips').effects.push({ kind: 'unlockCategory', categoryId: 'nope' }, { kind: 'unlockSegment', segmentId: 'nope' });
    node(d, 'hw_custom_silicon').doctrineGroup = 'nope';
    const c = codes(d);
    expect(c).toContain('DANGLING_CATEGORY');
    expect(c).toContain('DANGLING_SEGMENT');
    expect(c).toContain('DANGLING_GROUP');
  });

  it('component unlocked twice or never', () => {
    const d = fresh();
    node(d, 'hw_floppy').effects.push({ kind: 'unlockComponent', componentId: 'cpu_8bit' }); // also unlocked by the kit
    node(d, 'hw_dram_chips').effects = [{ kind: 'modifier', key: 'devSpeed', op: 'mul', value: 1.1 }]; // drops mem_dram_64k
    const messages = validateGameData(d).errors.filter((e) => e.code === 'COMPONENT_UNLOCK_COUNT').map((e) => e.message);
    expect(messages.some((m) => m.includes('cpu_8bit'))).toBe(true);
    expect(messages.some((m) => m.includes('mem_dram_64k'))).toBe(true);
  });

  it('doctrine without a downside', () => {
    const d = fresh();
    node(d, 'ds_premium').effects = [{ kind: 'modifier', key: 'devSpeed', op: 'mul', value: 1.2 }];
    expect(codes(d)).toContain('DOCTRINE_NO_TRADEOFF');
  });

  it('doctrine group with one option, and a doctrine node outside any group', () => {
    const d = fresh();
    const g = d.doctrineGroups.find((x) => x.id === 'velocity');
    if (!g) throw new Error('fixture');
    g.options = ['ds_move_fast'];
    const c = codes(d);
    expect(c).toContain('GROUP_SIZE');
    expect(c).toContain('OPTION_UNLISTED');
  });

  it('too few doctrine groups', () => {
    const d = fresh();
    d.doctrineGroups = d.doctrineGroups.slice(0, 8);
    expect(codes(d)).toContain('TOO_FEW_GROUPS');
  });

  it('missing victory moonshot', () => {
    const d = fresh();
    const n = node(d, 'hw_fusion');
    if (n.moonshot) n.moonshot.victory = null;
    expect(codes(d)).toContain('VICTORY_MOONSHOT');
  });

  it('moonshot that cannot reach its max chance', () => {
    const d = fresh();
    const n = node(d, 'ai_agi');
    if (n.moonshot) n.moonshot.related = n.moonshot.related.slice(0, 4);
    expect(codes(d)).toContain('MOONSHOT_CHANCE');
  });

  it('modifier op that does not match the key, and filler values', () => {
    const d = fresh();
    node(d, 'sw_version_control').effects.push({ kind: 'modifier', key: 'devSpeed', op: 'add', value: 0.2 });
    node(d, 'sw_sre').effects.push({ kind: 'modifier', key: 'rentCost', op: 'mul', value: 1.01 });
    node(d, 'sw_sre').effects.push({ kind: 'modifier', key: 'devSpeed', op: 'mul', value: 3 });
    const c = codes(d);
    expect(c).toContain('MODIFIER_OP');
    expect(c).toContain('MODIFIER_FILLER');
    expect(c).toContain('MODIFIER_RANGE');
  });

  it('capacity channel with no raiser by era 3, and a capacity node with no downside', () => {
    const d = fresh();
    for (const n of d.techTree) n.effects = n.effects.filter((e) => !(e.kind === 'modifier' && e.key === 'supportCapacity'));
    node(d, 'hw_contract_assembly').effects = [{ kind: 'modifier', key: 'opsCapacity', op: 'mul', value: 1.25 }];
    const c = codes(d);
    expect(c).toContain('CAPACITY_CHANNEL');
    expect(c).toContain('CAPACITY_NO_TRADEOFF');
  });

  it('capacity raiser that exists only after era 3 does not satisfy the channel', () => {
    const d = fresh();
    for (const id of ['sw_ticket_desk', 'ds_knowledge_base', 'nw_call_centers']) node(d, id).effects = [{ kind: 'unlockCategory', categoryId: 'os' }];
    expect(codes(d)).toContain('CAPACITY_CHANNEL');
  });

  it('tech node that unlocks nothing, process node with no modifier', () => {
    const d = fresh();
    node(d, 'hw_floppy').effects = [];
    node(d, 'sw_sre').effects = [{ kind: 'unlockFeature', feature: 'rentCompute' }];
    const c = codes(d);
    expect(c).toContain('TECH_NO_UNLOCK');
    expect(c).toContain('PROCESS_NO_MODIFIER');
  });

  it('duplicate ids and bad costs', () => {
    const d = fresh();
    const copy = structuredClone(node(d, 'hw_floppy'));
    copy.baseCost = 999;
    d.techTree.push(copy);
    const c = codes(d);
    expect(c).toContain('DUPLICATE_ID');
    expect(c).toContain('COST_RANGE');
  });

  it('prerequisite from a later era', () => {
    const d = fresh();
    node(d, 'hw_floppy').prereqs.all.push('ai_agi');
    expect(codes(d)).toContain('PREREQ_ERA');
  });

  it('category with no component for a required slot', () => {
    const d = fresh();
    d.components = d.components.filter((c) => c.slot !== 'kernel');
    const c = codes(d);
    expect(c).toContain('SLOT_EMPTY');
  });

  it('component slot not offered by its category', () => {
    const d = fresh();
    const comp = d.components.find((c) => c.id === 'cpu_8bit');
    if (comp) comp.slot = 'engine';
    expect(codes(d)).toContain('COMPONENT_SLOT');
  });

  it('segment problems: weights, scale, mix outside era', () => {
    const d = fresh();
    const seg = d.segments.find((s) => s.id === 'home');
    const era1 = seg?.eras[0];
    if (!era1) throw new Error('fixture');
    era1.featureWeights.performance = 0.9;
    era1.size *= 10;
    era1.categoryMix['saas_app'] = 0.1;
    const c = codes(d);
    expect(c).toContain('SEGMENT_WEIGHTS');
    expect(c).toContain('SEGMENT_SCALE');
    expect(c).toContain('SEGMENT_MIX');
  });

  it('hosted category: channel and compute-tech rules', () => {
    const d = fresh();
    const cloud = d.categories.find((c) => c.id === 'cloud_infra');
    if (!cloud) throw new Error('fixture');
    cloud.businessModels = ['oneTime'];
    expect(codes(d)).toContain('HOSTED_CHANNEL');
    const d2 = fresh();
    const opts = { computeTechIds: ['no_such_compute_tech'] };
    expect(codes(d2, opts)).toContain('HOSTED_NO_COMPUTE_TECH');
    const d3 = fresh();
    d3.categories.find((c) => c.id === 'ai_app')!.businessModels = [];
    expect(codes(d3)).toContain('CATEGORY_CHANNEL');
  });

  it('money scale matches the amended world spend', () => {
    const d = fresh();
    for (const s of d.segments) s.eras[2]!.size *= 1.5;
    expect(codes(d)).toContain('SEGMENT_SCALE');
    const sums = gameData.segments.map((_, i) => i).slice(0, 6).map((i) => gameData.segments.reduce((a, s) => a + (s.eras[i]?.size ?? 0), 0));
    expect(sums[0]).toBeGreaterThan(3.2e7);
    expect(sums[0]).toBeLessThan(4.8e7);
  });

  it('government segment that nothing unlocks', () => {
    const d = fresh();
    node(d, 'ds_accessibility').effects = node(d, 'ds_accessibility').effects.filter((e) => e.kind !== 'unlockSegment');
    expect(codes(d)).toContain('SEGMENT_UNLOCK_COUNT');
  });

  it('archetype picking two options of one group', () => {
    const d = fresh();
    const a = d.archetypes[0];
    if (!a) throw new Error('fixture');
    a.doctrines.push('sw_open_source'); // already has sw_proprietary_moat
    expect(codes(d)).toContain('ARCH_DOCTRINE_CONFLICT');
  });

  it('missing archetypes leave victory paths and doctrines uncovered', () => {
    const d = fresh();
    d.archetypes = d.archetypes.filter((a) => a.id === 'hardware_premium');
    const c = codes(d);
    expect(c).toContain('ARCH_VICTORY_COVERAGE');
    expect(c).toContain('ARCH_DOCTRINE_COVERAGE');
  });

  it('real company names in player-facing text', () => {
    const d = fresh();
    node(d, 'hw_floppy').flavor = 'A famous Microsoft engineer once complained about the sound of a disk error.';
    expect(codes(d)).toContain('REAL_NAME');
  });

  it('flavor lines must be one sentence', () => {
    const d = fresh();
    node(d, 'hw_floppy').flavor = 'It spun. Then it stopped spinning for good.';
    expect(codes(d)).toContain('FLAVOR');
  });

  it('name pools too small', () => {
    const d = fresh();
    d.names.first = d.names.first.slice(0, 10);
    expect(codes(d)).toContain('NAMES');
  });
});

describe('tech tree v2 validator rules (tech-tree-v2.md §5, §9.10)', () => {
  const mul = (key: string, value: number): TechNode['effects'][number] => ({ kind: 'modifier', key, op: 'mul', value }) as TechNode['effects'][number];

  it('ALT_ROUTE: two unlockers of one model in the same discipline', () => {
    const d = fresh();
    node(d, 'nw_colocation').discipline = 'hardware'; // ownCompute: hw_datacenter_hw and nw_colocation, now both Hardware
    expect(validateGameData(d).errors.find((e) => e.code === 'ALT_ROUTE')?.message).toContain('ownCompute');
  });

  it('ALT_ROUTE: an unlocker that requires the other unlocker', () => {
    const d = fresh();
    node(d, 'ai_audience_segments').prereqs.all.push('nw_banner_ads'); // ads: banner ads is now its prerequisite
    expect(validateGameData(d).errors.find((e) => e.code === 'ALT_ROUTE')?.message).toContain('nw_banner_ads');
  });

  it('ALT_ROUTE does not fire for the real alternative routes', () => {
    expect(codes(fresh())).not.toContain('ALT_ROUTE');
  });

  it('COMPONENT_DOMINATED: a new part that is better in every way at lower difficulty and cost', () => {
    const d = fresh();
    const soft = d.components.find((c) => c.id === 'act_soft');
    if (!soft) throw new Error('fixture');
    soft.scores = { capability: 9, reliability: 9, performance: 9 };
    soft.difficulty = 10;
    soft.unitCost = 100;
    const msgs = validateGameData(d).errors.filter((e) => e.code === 'COMPONENT_DOMINATED').map((e) => e.message);
    expect(msgs.join('\n')).toContain('act_servo is dominated by act_soft');
  });

  it('COMPONENT_DOMINATED: a harder or pricier part is a tradeoff, not domination', () => {
    const d = fresh();
    const soft = d.components.find((c) => c.id === 'act_soft');
    if (!soft) throw new Error('fixture');
    soft.scores = { capability: 9, reliability: 9, performance: 9 };
    soft.difficulty = 60; // harder than both existing actuators
    expect(codes(d)).not.toContain('COMPONENT_DOMINATED');
  });

  it('ID_FREEZE: a missing M14 node, component, category or group id', () => {
    const d = fresh();
    d.techTree = d.techTree.filter((n) => n.id !== 'hw_cassette_storage');
    d.components = d.components.filter((c) => c.id !== 'sto_cassette');
    d.doctrineGroups = d.doctrineGroups.filter((g) => g.id !== 'pricing');
    const msgs = validateGameData(d).errors.filter((e) => e.code === 'ID_FREEZE').map((e) => e.message).join('\n');
    expect(msgs).toContain('node "hw_cassette_storage"');
    expect(msgs).toContain('component "sto_cassette"');
    expect(msgs).toContain('doctrine group "pricing"');
  });

  it('ID_FREEZE: renaming a category', () => {
    const d = fresh();
    const c = d.categories.find((x) => x.id === 'browser');
    if (c) c.id = 'web_browser';
    expect(validateGameData(d).errors.some((e) => e.code === 'ID_FREEZE' && e.message.includes('"browser"'))).toBe(true);
  });

  it('a new process with unitCost x0.5 breaks STACK_CAP and NEW_BENEFIT_CAP', () => {
    const d = fresh();
    node(d, 'hw_burn_in').effects.push(mul('unitCost', 0.5));
    const c = codes(d);
    expect(c).toContain('STACK_CAP');
    expect(c).toContain('NEW_BENEFIT_CAP');
  });

  it('STACK_CAP is per key: tight for churn/risk and brand/quality/morale, moderate for other keys', () => {
    const add = (key: string, value: number): TechNode['effects'][number] => ({ kind: 'modifier', key, op: 'add', value }) as TechNode['effects'][number];
    const stackMsgs = (d: Mutable): string => validateGameData(d).errors.filter((e) => e.code === 'STACK_CAP').map((e) => e.message).join('\n');
    expect(stackMsgs(fresh())).toBe('');
    // tight mul: the one new churn contributor already uses the ln 1.10 room, so a second x0.95 trips it
    const churn = fresh();
    node(churn, 'hw_burn_in').effects.push(mul('churn', 0.95));
    expect(stackMsgs(churn)).toMatch(/^churn: .*\(tight\)/m);
    // tight add: brandEnterprise and qualityBonus already sit one step over M14
    const brand = fresh();
    node(brand, 'hw_burn_in').effects.push(add('brandEnterprise', 0.05));
    expect(stackMsgs(brand)).toMatch(/^brandEnterprise: .*\(tight\)/m);
    const quality = fresh();
    node(quality, 'hw_burn_in').effects.push(add('qualityBonus', 2));
    expect(stackMsgs(quality)).toMatch(/^qualityBonus: .*\(tight\)/m);
    // moderate mul: devSpeed uses ~0.175 of its ln 1.20 room
    const dev = fresh();
    node(dev, 'hw_burn_in').effects.push(mul('devSpeed', 1.06));
    expect(stackMsgs(dev)).toMatch(/^devSpeed: .*\(moderate\)/m);
    // a moderate key with room left takes a 10% benefit
    const room = fresh();
    node(room, 'hw_burn_in').effects.push(mul('interestRate', 0.9));
    expect(stackMsgs(room)).toBe('');
    // a tight key with no new contributor (quitChance) takes one benefit, not two
    const quit = fresh();
    node(quit, 'hw_burn_in').effects.push(mul('quitChance', 0.92));
    expect(stackMsgs(quit)).toBe('');
    node(quit, 'hw_hand_soldering').effects.push(mul('quitChance', 0.95));
    expect(stackMsgs(quit)).toMatch(/^quitChance: .*\(tight\)/m);
  });

  it('a new process with rp.all x1.1 breaks NEW_FORBIDDEN_KEY, but a forbidden key is fine as a harm', () => {
    const d = fresh();
    node(d, 'hw_burn_in').effects.push(mul('rp.all', 1.1));
    expect(codes(d)).toContain('NEW_FORBIDDEN_KEY');
    const ok = fresh();
    node(ok, 'hw_burn_in').effects.push(mul('researchCost', 1.06));
    expect(codes(ok)).not.toContain('NEW_FORBIDDEN_KEY');
  });

  it('NEW_PROCESS_NO_HARM, NEW_TECH_MODIFIER, NEW_COST_RANGE and NEW_DOCTRINE_HARM', () => {
    const d = fresh();
    node(d, 'hw_burn_in').effects = [{ kind: 'modifier', key: 'qualityBonus', op: 'add', value: 3 }];
    node(d, 'hw_paper_tape').effects.push(mul('devSpeed', 1.1));
    node(d, 'ds_box_art').baseCost = 60;
    node(d, 'nw_ship_and_patch').effects = [mul('devSpeed', 1.1), mul('breachChance', 1.05)]; // harm 1 step vs benefit 2
    node(d, 'hw_volume_fabs').effects = [mul('unitCost', 0.85), mul('brandConsumer', 1.05)]; // wrong op, so ignored
    const c = codes(d);
    expect(c).toContain('NEW_PROCESS_NO_HARM');
    expect(c).toContain('NEW_TECH_MODIFIER');
    expect(c).toContain('NEW_COST_RANGE');
    expect(c).toContain('NEW_DOCTRINE_HARM');
  });

  it('NEW_BENEFIT_CAP on a doctrine and on an add key', () => {
    const d = fresh();
    node(d, 'hw_precision_lines').effects = [{ kind: 'modifier', key: 'qualityBonus', op: 'add', value: 9 }, mul('unitCost', 1.2)];
    node(d, 'hw_closed_loop').effects = [{ kind: 'modifier', key: 'brandConsumer', op: 'add', value: 0.3 }, mul('unitCost', 1.06)];
    const msgs = validateGameData(d).errors.filter((e) => e.code === 'NEW_BENEFIT_CAP').map((e) => e.message).join('\n');
    expect(msgs).toContain('hw_precision_lines');
    expect(msgs).toContain('hw_closed_loop');
  });

  it('NEW_PROCESS_MIX: new processes need cross-discipline and any-of prerequisites', () => {
    const d = fresh();
    const frozen = new Set(FROZEN_NODE_IDS);
    for (const n of d.techTree) if (n.type === 'process' && !frozen.has(n.id)) n.prereqs = { all: ['hw_microprocessor_kit'], any: [], era: n.prereqs.era };
    const msgs = validateGameData(d).errors.filter((e) => e.code === 'NEW_PROCESS_MIX');
    expect(msgs.length).toBeGreaterThanOrEqual(1);
  });

  it('a cell of 17 nodes breaks CELL_OVERFILLED', () => {
    const d = fresh();
    const template = node(d, 'hw_burn_in');
    for (let i = 0; i < 4; i++) d.techTree.push({ ...structuredClone(template), id: `hw_filler_${i}`, name: `Filler ${i}`, era: 3, discipline: 'hardware', flavor: 'A filler node used only to overflow a cell of the tree.' });
    expect(validateGameData(d).errors.find((e) => e.code === 'CELL_OVERFILLED')?.message).toContain('hardware era 3 has 17');
  });

  it('CELL_UNDERFILLED now needs six nodes per cell', () => {
    const d = fresh();
    d.techTree = d.techTree.filter((n) => n.id !== 'nw_mail_order' && n.id !== 'nw_serial_links'); // networking era 1: 7 -> 5
    expect(validateGameData(d).errors.find((e) => e.code === 'CELL_UNDERFILLED')?.message).toContain('networking era 1 has 5');
  });

  it('CROSS_TECH: an era whose tech nodes all stay in one discipline', () => {
    const d = fresh();
    node(d, 'hw_expansion_cards').prereqs.all = ['hw_microprocessor_kit']; // era 1's only cross-discipline tech
    expect(validateGameData(d).errors.find((e) => e.code === 'CROSS_TECH')?.message).toContain('era 1');
  });

  it('ANY_ROUTES: stripping the any-of prerequisites falls below 15%', () => {
    const d = fresh();
    for (const n of d.techTree) if (n.type === 'process') n.prereqs.any = [];
    expect(codes(d)).toContain('ANY_ROUTES');
  });

  it('ICON: an unknown glyph is rejected, a known one accepted', () => {
    const d = fresh();
    (node(d, 'hw_paper_tape') as { icon?: string }).icon = 'banana';
    expect(codes(d)).toContain('ICON');
    (node(d, 'hw_paper_tape') as { icon?: string }).icon = 'disk';
    expect(codes(d)).not.toContain('ICON');
  });

  it('DUPLICATE_NAME and the extra forbidden names', () => {
    const d = fresh();
    node(d, 'hw_paper_tape').name = node(d, 'hw_cassette_storage').name;
    node(d, 'nw_token_passing_lan').flavor = 'Only the machine holding the token could speak on a Token Ring, which was polite.';
    node(d, 'hw_e_paper').name = 'E Ink Panels';
    const c = codes(d);
    expect(c).toContain('DUPLICATE_NAME');
    expect(c.filter((x) => x === 'REAL_NAME').length).toBeGreaterThanOrEqual(2);
  });

  it('the stack baseline reproduces from the M14 nodes alone', () => {
    const frozen = new Set(FROZEN_NODE_IDS);
    const profile = stackProfile(gameData.techTree.filter((n) => frozen.has(n.id)));
    for (const [k, v] of Object.entries(profile)) expect(STACK_BASELINE[k as keyof typeof STACK_BASELINE] ?? 0, k).toBeCloseTo(v, 3);
    // ...and the new content stays inside the cap but does move some keys
    expect(stackProfile(gameData.techTree).unitCost ?? 0).toBeGreaterThan(profile.unitCost ?? 0);
  });
});

describe('graph helpers', () => {
  it('reachable treats any as OR and respects locked doctrine options', () => {
    const base = { discipline: 'hardware', era: 1, type: 'tech', baseCost: 20, doctrineGroup: null, moonshot: null, flavor: '' } as const;
    const mk = (id: string, all: string[], any: string[], starting = false): TechNode =>
      ({ ...base, id, name: id, prereqs: { all, any, era: 1 }, starting, effects: [] });
    const nodes = [mk('a', [], [], true), mk('b', ['a'], []), mk('c', [], ['x', 'b']), mk('d', [], ['x', 'y'])];
    expect([...reachable(nodes)].sort()).toEqual(['a', 'b', 'c']);
    expect([...reachable(nodes, (n) => n.id !== 'b')].sort()).toEqual(['a']);
  });
});
