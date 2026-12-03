// Content types: the shape of game content in src/data (docs/specs/research.md §2, docs/specs/market.md §2).
// Pure type declarations (plus a few const lists) so the sim, the data files and the validator share one schema.
import type { ModifierKey } from './modifiers';
import type { Discipline } from './state';

export type { ModifierKey, ModifierKind, ModifierTable } from './modifiers';

export type Era = 1 | 2 | 3 | 4 | 5 | 6;

// --- tech tree ------------------------------------------------------------------------------------
export type NodeType = 'tech' | 'process' | 'doctrine' | 'moonshot';
export const BUSINESS_MODELS = ['oneTime', 'licensing', 'subscription', 'freemium', 'ads', 'platformFees'] as const;
export type BusinessModel = (typeof BUSINESS_MODELS)[number];
export const FEATURE_FLAGS = ['rentCompute', 'ownCompute', 'platformHosting', 'acquisitions'] as const;
export type FeatureFlag = (typeof FEATURE_FLAGS)[number];
export type VictoryMoonshot = 'agi' | 'quantum' | 'fusion';

export type Effect =
  | { kind: 'unlockComponent'; componentId: string }
  | { kind: 'unlockCategory'; categoryId: string }
  | { kind: 'unlockBusinessModel'; model: BusinessModel }
  | { kind: 'unlockSegment'; segmentId: string } // segment targetable (e.g. government needs certification)
  | { kind: 'unlockFeature'; feature: FeatureFlag }
  | { kind: 'modifier'; key: ModifierKey; op: 'add' | 'mul'; value: number };

export interface MoonshotSpec {
  successBase: number; // 0..1
  related: { nodeId: string; bonus: number }[]; // owned related nodes add bonus
  maxChance: number;
  computePerWeek: number; // CU × company.unitSize while active (era ≥ 5)
  failure: { keepFrac: number; cooldownWeeks: number; investorRepHit: number; consumerRepHit: number };
  victory: VictoryMoonshot | null; // null = non-victory moonshot (accelerator)
}

export interface TechNode {
  id: string;
  name: string;
  discipline: Discipline;
  era: Era;
  type: NodeType;
  baseCost: number; // RP before multipliers
  prereqs: { all: string[]; any: string[]; era: number }; // era = min world.era to start
  doctrineGroup: string | null; // required iff type === 'doctrine'
  effects: Effect[];
  moonshot: MoonshotSpec | null; // required iff type === 'moonshot'
  starting: boolean; // owned at game start, excluded from techsOwned
  flavor: string;
}

export interface DoctrineGroup {
  id: string;
  name: string;
  era: number;
  options: string[]; // 2-3 node ids
}

// --- products & market (market.md §2) -------------------------------------------------------------
export const FEATURE_DIMS = [
  'performance',
  'usability',
  'capability',
  'reliability',
  'connectivity',
  'media',
  'security',
  'intelligence',
  'portability',
] as const;
export type FeatureDim = (typeof FEATURE_DIMS)[number];

export type SixEraNumbers = readonly [number, number, number, number, number, number];

export interface CategorySlot {
  id: string;
  required: boolean;
}

export interface ProductCategory {
  id: string;
  name: string;
  eraFrom: number;
  eraTo: number | null; // null = sellable through the last era
  kind: 'hardware' | 'software' | 'service';
  businessModels: BusinessModel[]; // allowed (still needs unlockBusinessModel)
  isPlatform: boolean;
  platformBaseFee: number; // fee share taken from hosted third-party revenue
  hostCategories: string[]; // must run on a live product of one of these ([] = standalone)
  slots: CategorySlot[];
  baseDP: number; // dev points, in units of its eraFrom
  refPrice: SixEraNumbers; // $ one-time, or $/user-year (subscription/freemium/ads)
  lifespanWeeks: number; // replacement cycle (installed-base decay)
  computePerKUser: number; // CU per 1,000 users/installs (service & hosted); 0 = none
  dataPerKUser: number; // data points per 1,000 users per week
  netRef: SixEraNumbers; // installed base that gives ln(2) network bonus
  b2b: boolean; // sales power & enterprise brand apply
}

export interface Component {
  id: string;
  name: string;
  slot: string;
  categories: string[];
  era: number;
  scores: Partial<Record<FeatureDim, number>>; // 0..10 at its era of origin
  difficulty: number; // DP in units of its era
  unitCost: number; // $ per unit at origin era (hardware only; else 0)
}

export interface SegmentEra {
  size: number; // annual $ at era start
  growth: number; // annual growth within the era
  categoryMix: Record<string, number>; // categoryId → fraction of size (Σ ≤ 1)
  priceSensitivity: number; // βP
  featureWeights: Record<FeatureDim, number>; // Σ = 1
  qualityWeight: number;
  brandWeight: number;
  brandTrack: 'consumer' | 'enterprise';
  outsideUtility: number; // U0: utility of "buy nothing"
}

export interface Segment {
  id: string;
  name: string;
  requiresUnlock: boolean;
  eras: SegmentEra[]; // length 6
}

// --- strategy archetypes (market.md §9) ------------------------------------------------------------
/** A designed path through the tree. The validator proves each one is complete and coherent; bots follow them. */
export interface StrategyArchetype {
  id: string;
  name: string;
  victory: 'marketCap' | 'dominance' | 'legacy' | VictoryMoonshot;
  categories: string[]; // category path (every one must be unlockable with the chosen doctrines)
  segments: string[];
  models: BusinessModel[];
  doctrines: string[]; // doctrine node ids, at most one per group
  moonshots: string[]; // moonshot node ids pursued (must include the victory moonshot for moonshot paths)
}

// --- names (candidate generation) -------------------------------------------------------------------
export interface NamePools {
  first: string[];
  last: string[];
}
