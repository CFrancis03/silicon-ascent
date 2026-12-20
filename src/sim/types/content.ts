// Content types: the shape of game content in src/data (docs/specs/research.md §2, docs/specs/market.md §2).
// Pure type declarations (plus a few const lists) so the sim, the data files and the validator share one schema.
import type { ModifierKey } from './modifiers';
import type { Discipline, MacroPhase, RivalArchetype, Role } from './state';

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

// --- tech-tree badge glyphs (tech-tree-v2.md §3.4). UI-only; the sim never reads `icon`.
export const TECH_ICONS = [
  'chip', 'memory', 'disk', 'display', 'keyboard', 'printer', 'gamepad', 'handheld', 'phone', 'watch',
  'rack', 'factory', 'robot', 'atom', 'sun',
  'terminal', 'window', 'code', 'database', 'gear', 'shield', 'lock', 'puzzle', 'layers',
  'antenna', 'globe', 'link', 'cloud', 'satellite', 'network', 'handshake',
  'chart', 'brain', 'eye', 'funnel', 'spark',
  'pen', 'cursor', 'speaker', 'people', 'megaphone', 'coin', 'fork', 'rocket',
] as const; // 44 glyphs
export type TechIconId = (typeof TECH_ICONS)[number];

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
  /** Optional badge glyph; omitted = derived by the UI (tech-tree-v2.md §3.4). Optional (not `| null`) so data JSON and the rules hash are unchanged when unset. */
  icon?: TechIconId;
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

// --- eras & macro (docs/specs/events-eras.md) --------------------------------------------------------------
export interface EraDef {
  era: Era;
  id: string;
  name: string;
  /** Nominal calendar year the era starts (BALANCE.world.eraYears mirrors this). */
  startYear: number;
  /** [earliest, latest] year the era can start; null for era 1. */
  window: readonly [number, number] | null;
  themes: string[];
  blurb: string;
}

/** An anchored macro episode (bubble then bust, or a bust alone). Numbers live in BALANCE.world.episodes. */
export interface MacroEpisodeDef {
  id: string;
  name: string;
  era: Era;
  window: readonly [number, number];
  hasBubble: boolean;
  bubbleEventId: string | null;
  bustEventId: string;
}

// --- rival archetypes (docs/specs/rivals.md §2) -------------------------------------------------------------
export interface RivalArchetypeDef {
  id: RivalArchetype;
  label: string;
  blurb: string;
  names: string[]; // >= 6 invented company names
  /** Ordered tech ids; each entry's prereqs appear earlier or are `starting`; includes the doctrine stance; no moonshots. */
  nodePriority: string[];
  categoryPrefs: Record<string, number>; // categoryId -> weight (missing = 0 = never)
  segmentPrefs: Record<string, number>; // segmentId -> weight
  modelPrefs: BusinessModel[]; // first allowed + unlocked wins
}

// --- events (docs/specs/events-eras.md §2) ------------------------------------------------------------------
/** 'valuation' (M30 D8): value × the company value (finance.valuation), for equity-for-cash choices. */
export type CashBase = 'flat' | 'weeklyRevenue' | 'weeklyBurn' | 'cash' | 'param' | 'valuation';
export const STAT_KEYS = [
  'runwayWeeks', 'cashScaled', 'revenueScaled', 'valuationScaled', 'debtToRevenue',
  'staff', 'moraleAvg', 'burnoutAvg', 'stars', 'subjectLoyalty', 'subjectSkill',
  'debtRatio', 'repConsumer', 'repEnterprise', 'repInvestor',
  'dataLog', 'dataLiability', 'usersLog',
  'liveProducts', 'liveHardware', 'liveService', 'hostedOnRivals',
  'topSegmentShare', 'segmentsAbove50', 'legacyShare',
  'boardPressure', 'founderEquity', 'isPublic', 'sentiment', 'rounds',
  'computeRented', 'macroValuation', 'activeRivals',
  // M35b (weekly-m36.md §5.2): 1 while a weekly twist bans venture rounds, else 0 (gates equity-for-cash event choices).
  'roundsBanned',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export type EventCondition =
  | { kind: 'era'; min: number; max: number }
  | { kind: 'year'; min: number; max: number }
  | { kind: 'stat'; stat: StatKey; op: '>=' | '<='; value: number }
  | { kind: 'node'; nodeId: string; owned: boolean }
  | { kind: 'liveCategory'; categoryId: string }
  | { kind: 'macro'; phase: MacroPhase; episodeId: string | null; startedWithinWeeks: number | null }
  | { kind: 'eraStarted'; era: number; withinWeeks: number }
  | { kind: 'eventFired'; eventId: string; fired: boolean; withinWeeks: number | null }
  | { kind: 'rival'; archetype: RivalArchetype | null }
  | { kind: 'cashAtLeast'; base: CashBase; value: number }
  | { kind: 'any'; of: EventCondition[] };

export type EventEffect =
  | { kind: 'cash'; base: CashBase; value: number }
  | { kind: 'reputation'; track: 'consumer' | 'enterprise' | 'investor'; delta: number }
  | { kind: 'morale'; delta: number }
  | { kind: 'staff'; who: 'subject' | 'all'; field: 'morale' | 'burnout' | 'loyalty'; delta: number }
  | { kind: 'salary'; who: 'subject' | 'all'; base: 'current' | 'param'; mult: number }
  | { kind: 'loseStaff'; who: 'subject' | 'best' | 'random'; role: Role | null; count: number; toRival: boolean }
  | { kind: 'layoff'; frac: number }
  | { kind: 'techDebt'; capacityFrac: number }
  | { kind: 'rp'; discipline: Discipline | 'all'; weeks: number }
  | { kind: 'researchProgress'; frac: number }
  | { kind: 'product'; who: 'subject' | 'best' | 'all'; quality: number; usersFrac: number; awarenessFrac: number; freshness: number }
  | { kind: 'data'; amountFrac: number; liability: number }
  | { kind: 'boardPressure'; delta: number }
  | { kind: 'equity'; delta: number }
  | { kind: 'modifier'; key: ModifierKey; op: 'add' | 'mul'; value: number; weeks: number }
  | { kind: 'sentiment'; mult: number }
  | { kind: 'guidance'; revenueMult: number; marginDelta: number }
  | { kind: 'investorTarget'; revenueMult: number; weeks: number }
  | { kind: 'rival'; who: 'subject' | 'strongest' | 'all'; cashFrac: number; grudge: number; giveTech: number }
  | { kind: 'rivalAbsorbed' }
  /**
   * M39 D2 (m39-living-market.md §D2): answer a fast-follow announcement (params rival, product). allow: nothing (the
   * entrant ships at its readyTick: the downside is the competitor). lock: pay
   * rivals.follow.lockCostWeeks × the product's weekly revenue, the entrant launches at awarenessMin with no buzz and the
   * product gets +lockUtility in its pool for lockWeeks after that launch. payoff: pay payoffWeeks × weekly revenue to
   * the rival, the entry is cancelled and the rival cannot follow again for payoffCooldown weeks.
   */
  | { kind: 'rivalFollow'; mode: 'allow' | 'lock' | 'payoff' }
  | { kind: 'acquireRival'; priceMult: number }
  | { kind: 'sellCompany'; priceMult: number }
  | { kind: 'schedule'; eventId: string; delayWeeks: number }
  | { kind: 'chance'; p: number; bonus: { stat: StatKey; per: number } | null; then: EventEffect[]; else: EventEffect[] };

export interface EventChoice {
  label: string;
  tooltip: string;
  requires: EventCondition[];
  effects: EventEffect[];
}

export type EventCategory = 'era' | 'macro' | 'ops' | 'people' | 'market' | 'finance' | 'legal';
export type EventMode = 'random' | 'anchored' | 'reactive';

export interface EventDef {
  id: string;
  title: string;
  text: string; // placeholders {rival} {employee} {product} {amount}
  category: EventCategory;
  tone: 'good' | 'bad' | 'mixed';
  major: boolean; // major -> UI auto-pauses
  priority: 0 | 1 | 2;
  trigger: {
    mode: EventMode;
    conditions: EventCondition[];
    chance: number; // per week; 0 for reactive
    scale: { stat: StatKey; k: number; max: number } | null;
    chanceMods: ModifierKey[];
    forceYear: number | null;
    cooldownWeeks: number;
    once: boolean;
  };
  subject: {
    employee: 'best' | 'random' | 'bestResearcher' | null;
    product: 'best' | 'newest' | 'service' | 'hardware' | 'hostedOnRival' | null;
    rival: 'strongest' | 'random' | 'host' | null;
  };
  reactiveParams: ('rival' | 'employee' | 'product' | 'amount')[];
  choices: EventChoice[]; // 2-3; choices[0] = default and auto-resolve
}
