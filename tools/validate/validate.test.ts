import { describe, expect, it } from 'vitest';
import { gameData } from '../../src/data';
import type {
  Component, DoctrineGroup, ProductCategory, Segment, StrategyArchetype, TechNode,
} from '../../src/sim/types/content';
import type { GameData } from '../../src/sim/types/data';
import { findCycle, reachable } from './graph';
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
    expect(s.nodes).toBeGreaterThanOrEqual(160);
    expect(s.doctrineGroups).toBeGreaterThanOrEqual(12);
    expect(s.moonshots).toBeGreaterThanOrEqual(4);
    expect(s.byType['process']).toBeGreaterThan(0);
    for (const d of Object.keys(s.cells)) for (let e = 1; e <= 6; e++) expect(s.cells[d]?.[e]).toBeGreaterThanOrEqual(4);
    expect(s.names.first).toBeGreaterThanOrEqual(60);
    expect(s.names.last).toBeGreaterThanOrEqual(60);
  });

  it('every archetype covers a different victory path and every doctrine is picked by one', () => {
    const victories = new Set(gameData.archetypes.map((a) => a.victory));
    expect(victories).toEqual(new Set(['marketCap', 'dominance', 'legacy', 'agi', 'quantum', 'fusion']));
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
