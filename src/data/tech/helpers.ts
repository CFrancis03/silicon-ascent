// Tiny constructors that keep the tech-tree files readable. They only fill in schema defaults.
import type {
  BusinessModel,
  Effect,
  Era,
  FeatureFlag,
  ModifierKey,
  MoonshotSpec,
  NodeType,
  TechIconId,
  TechNode,
} from '../../sim/types/content';
import type { Discipline } from '../../sim/types/state';

export interface Pre {
  all?: string[];
  any?: string[];
  /** Minimum world era to start; defaults to the node's era. */
  era?: number;
}

export const comp = (componentId: string): Effect => ({ kind: 'unlockComponent', componentId });
export const cat = (categoryId: string): Effect => ({ kind: 'unlockCategory', categoryId });
export const model = (m: BusinessModel): Effect => ({ kind: 'unlockBusinessModel', model: m });
export const segment = (segmentId: string): Effect => ({ kind: 'unlockSegment', segmentId });
export const feature = (f: FeatureFlag): Effect => ({ kind: 'unlockFeature', feature: f });
export const mul = (key: ModifierKey, value: number): Effect => ({ kind: 'modifier', key, op: 'mul', value });
export const add = (key: ModifierKey, value: number): Effect => ({ kind: 'modifier', key, op: 'add', value });

function build(
  discipline: Discipline,
  era: Era,
  type: NodeType,
  id: string,
  name: string,
  baseCost: number,
  pre: Pre,
  effects: Effect[],
  flavor: string,
  extra: { doctrineGroup?: string; moonshot?: MoonshotSpec; starting?: boolean; icon?: TechIconId } = {},
): TechNode {
  const node: TechNode = {
    id,
    name,
    discipline,
    era,
    type,
    baseCost,
    prereqs: { all: pre.all ?? [], any: pre.any ?? [], era: pre.era ?? era },
    doctrineGroup: extra.doctrineGroup ?? null,
    effects,
    moonshot: extra.moonshot ?? null,
    starting: extra.starting ?? false,
    flavor,
  };
  // Only set when given, so nodes without an icon stay byte-identical in the rules hash.
  if (extra.icon !== undefined) node.icon = extra.icon;
  return node;
}

/** Optional trailing constructor argument: a badge glyph override, for where the UI's derived glyph would be wrong. */
export interface NodeOpts {
  icon?: TechIconId;
}

/** Per-discipline node constructors. */
export function lane(discipline: Discipline) {
  return {
    tech: (era: Era, id: string, name: string, cost: number, pre: Pre, effects: Effect[], flavor: string, opts?: NodeOpts): TechNode =>
      build(discipline, era, 'tech', id, name, cost, pre, effects, flavor, { icon: opts?.icon }),
    startingTech: (era: Era, id: string, name: string, cost: number, effects: Effect[], flavor: string): TechNode =>
      build(discipline, era, 'tech', id, name, cost, {}, effects, flavor, { starting: true }),
    process: (era: Era, id: string, name: string, cost: number, pre: Pre, effects: Effect[], flavor: string, opts?: NodeOpts): TechNode =>
      build(discipline, era, 'process', id, name, cost, pre, effects, flavor, { icon: opts?.icon }),
    doctrine: (
      era: Era,
      group: string,
      id: string,
      name: string,
      cost: number,
      pre: Pre,
      effects: Effect[],
      flavor: string,
      opts?: NodeOpts,
    ): TechNode => build(discipline, era, 'doctrine', id, name, cost, pre, effects, flavor, { doctrineGroup: group, icon: opts?.icon }),
    moonshot: (
      era: Era,
      id: string,
      name: string,
      cost: number,
      pre: Pre,
      effects: Effect[],
      spec: MoonshotSpec,
      flavor: string,
    ): TechNode => build(discipline, era, 'moonshot', id, name, cost, pre, effects, flavor, { moonshot: spec }),
  };
}
