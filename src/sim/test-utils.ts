// Shared helpers for sim tests. Not imported by game code.
import { emptyMarketResult } from './products';
import type {
  Action,
  Component,
  Employee,
  GameData,
  GameState,
  ProductCategory,
  ProductDesign,
  ProductState,
  SegmentEra,
  TickContext,
} from './types';
import { step } from './tick';

/**
 * Minimal content for sim unit tests, so they don't depend on the real (evolving) content in src/data.
 * Research tests build their own small tech trees on top of it.
 */
export const TEST_DATA = {
  meta: { defaultCompanyName: 'Test Garage Inc' },
  scenarios: [],
  techTree: [],
  doctrineGroups: [],
  categories: [],
  components: [],
  segments: [],
  archetypes: [],
  names: { first: ['Ada', 'Alan', 'Grace', 'Linus'], last: ['Lovelace', 'Turing', 'Hopper', 'Torvalds'] },
  events: [],
  rivalArchetypes: [],
  eras: [],
  macroEpisodes: [],
  // Asserted (not annotated) so the fixture compiles while GameData gains content collections.
} as GameData;

/** A plain employee for tests (skill-50 hardware researcher at the era-1 market salary by default). */
export function makeEmployee(over: Partial<Employee> & { id: string }): Employee {
  return {
    name: over.id,
    role: 'researcher',
    isFounder: false,
    skill: 50,
    specialty: null,
    salary: 360,
    morale: 62,
    burnout: 0,
    loyalty: 30,
    crunch: false,
    hiredTick: 0,
    rampWeeksLeft: 0,
    leaveWeeksLeft: 0,
    assignment: { kind: 'research', discipline: 'hardware' },
    lastSalaryChangeTick: null,
    ...over,
  };
}

/** A product for tests: a live-ready kit computer shell with neutral market fields (override as needed). */
export function makeProduct(over: Partial<ProductState> & { id: string }): ProductState {
  return {
    name: over.id,
    categoryId: 'kit',
    componentIds: [],
    qualityTarget: 50,
    price: 100,
    businessModel: 'oneTime',
    targetSegmentId: 'seg',
    marketingBudget: 0,
    platformId: null,
    devMode: 'normal',
    stage: 'development',
    devRequired: 10,
    devProgress: 0,
    qpAccum: 0,
    update: null,
    version: { major: 1, minor: 0 },
    predecessorId: null,
    techDebtAdded: 0,
    createdTick: 0,
    launchedTick: null,
    retiredTick: null,
    lastPriceChangeTick: null,
    quality: 50,
    awareness: 0,
    freshness: 0,
    installedBase: 0,
    users: 0,
    shareEma: 0,
    wonShare: false,
    last: emptyMarketResult(),
    ...over,
  };
}

/** Replaces the roster (and optionally other company fields) without touching anything else. */
export function withCompany(state: GameState, patch: Partial<GameState['company']>): GameState {
  return { ...state, company: { ...state.company, ...patch } };
}

/** Recursively freezes a value in place and returns it (typed as deeply readonly at runtime only). */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

/**
 * Throws if `value` is not plain JSON per the state rules in docs/specs/architecture.md:
 * no undefined, NaN, Infinity, functions, class instances, Maps or Sets.
 */
export function assertPlainJson(value: unknown, path = '$'): void {
  if (value === null) return;
  switch (typeof value) {
    case 'string':
    case 'boolean':
      return;
    case 'number':
      if (!Number.isFinite(value)) throw new Error(`${path}: non-finite number ${String(value)}`);
      return;
    case 'object': {
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
          if (!(i in value)) throw new Error(`${path}[${i}]: sparse array hole`);
          assertPlainJson(value[i], `${path}[${i}]`);
        }
        return;
      }
      const proto: unknown = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) throw new Error(`${path}: not a plain object`);
      for (const [k, v] of Object.entries(value)) assertPlainJson(v, `${path}.${k}`);
      return;
    }
    default:
      throw new Error(`${path}: ${typeof value} is not allowed in game state`);
  }
}

/**
 * Runs `ticks` steps. `actionsAt(state)` supplies the actions for each tick (default: none).
 * `ctx` is reused across ticks, as the UI and harness do.
 */
export function runTicks(
  state: GameState,
  ticks: number,
  ctx: TickContext,
  actionsAt: (state: GameState) => Action[] = () => [],
): GameState {
  let s = state;
  for (let i = 0; i < ticks; i++) s = step(s, actionsAt(s), ctx);
  return s;
}

// --- product & market fixtures (small hand-built content, independent of src/data) -----------------

const SIX = <T>(v: T): [T, T, T, T, T, T] => [v, v, v, v, v, v];

/** One era of a fixture segment: $52M/yr (= $1M/week), no growth, neutral outside option. */
export function segEra(over: Partial<SegmentEra> = {}): SegmentEra {
  return {
    size: 52e6,
    growth: 0,
    categoryMix: { kit: 0.5, os: 0.2, app: 0.2, svc: 0.1 },
    priceSensitivity: 1.5,
    featureWeights: {
      performance: 0.4,
      capability: 0.3,
      usability: 0.2,
      reliability: 0.1,
      connectivity: 0,
      media: 0,
      security: 0,
      intelligence: 0,
      portability: 0,
    },
    qualityWeight: 1,
    brandWeight: 0.5,
    brandTrack: 'consumer',
    outsideUtility: 0,
    ...over,
  };
}

function category(over: Partial<ProductCategory> & { id: string }): ProductCategory {
  return {
    name: over.id.toUpperCase(),
    eraFrom: 1,
    eraTo: null,
    kind: 'software',
    businessModels: ['oneTime'],
    isPlatform: false,
    platformBaseFee: 0,
    hostCategories: [],
    slots: [{ id: 'core', required: true }],
    baseDP: 20,
    refPrice: SIX(100),
    lifespanWeeks: 260,
    computePerKUser: 0,
    dataPerKUser: 0,
    netRef: SIX(1_000),
    b2b: false,
    ...over,
  };
}

function component(over: Partial<Component> & { id: string; slot: string; categories: string[] }): Component {
  return { name: over.id.toUpperCase(), era: 1, scores: {}, difficulty: 5, unitCost: 0, ...over };
}

/** Five categories (hardware kit, platform OS, hosted app, b2b database, hosted service) and three segments. */
export const MARKET_DATA = {
  ...TEST_DATA,
  categories: [
    category({
      id: 'kit',
      kind: 'hardware',
      slots: [
        { id: 'cpu', required: true },
        { id: 'mem', required: false },
      ],
      refPrice: SIX(600),
    }),
    category({
      id: 'os',
      businessModels: ['oneTime', 'licensing', 'subscription'],
      isPlatform: true,
      platformBaseFee: 0.1,
      slots: [{ id: 'kernel', required: true }],
      baseDP: 40,
      dataPerKUser: 0.05,
    }),
    category({ id: 'app', businessModels: ['oneTime', 'subscription', 'freemium', 'ads'], hostCategories: ['os'], baseDP: 10, refPrice: SIX(30), dataPerKUser: 0.1 }),
    category({ id: 'db', businessModels: ['licensing', 'subscription'], b2b: true, baseDP: 30, refPrice: SIX(5_000) }),
    category({ id: 'svc', kind: 'service', businessModels: ['subscription', 'freemium', 'ads'], refPrice: SIX(20), computePerKUser: 1, dataPerKUser: 1 }),
  ],
  components: [
    component({ id: 'cpu1', slot: 'cpu', categories: ['kit'], scores: { performance: 4, capability: 2 }, difficulty: 8, unitCost: 100 }),
    component({ id: 'cpu2', slot: 'cpu', categories: ['kit'], era: 2, scores: { performance: 8, capability: 4 }, difficulty: 12, unitCost: 150 }),
    component({ id: 'mem1', slot: 'mem', categories: ['kit'], scores: { capability: 2 }, difficulty: 4, unitCost: 50 }),
    component({ id: 'kern1', slot: 'kernel', categories: ['os'], scores: { usability: 4, reliability: 3 }, difficulty: 10 }),
    component({ id: 'core1', slot: 'core', categories: ['app', 'db', 'svc'], scores: { capability: 4, usability: 2 }, difficulty: 6 }),
  ],
  segments: [
    { id: 'home', name: 'Home', requiresUnlock: false, eras: SIX(segEra()) },
    {
      id: 'biz',
      name: 'Business',
      requiresUnlock: false,
      eras: SIX(segEra({ categoryMix: { kit: 0.2, db: 0.6, svc: 0.2 }, priceSensitivity: 0.8, brandTrack: 'enterprise' })),
    },
    { id: 'gov', name: 'Government', requiresUnlock: true, eras: SIX(segEra({ categoryMix: { db: 1 }, brandTrack: 'enterprise' })) },
  ],
} as GameData;

/** Unlocks every category, component, business model and segment of `data` (research bypass). */
export function unlockAll(state: GameState, data: GameData = MARKET_DATA): GameState {
  return {
    ...state,
    research: {
      ...state.research,
      unlocked: {
        ...state.research.unlocked,
        categories: data.categories.map((c) => c.id),
        components: data.components.map((c) => c.id),
        businessModels: ['oneTime', 'licensing', 'subscription', 'freemium', 'ads', 'platformFees'],
        segments: data.segments.map((s) => s.id),
      },
    },
  };
}

/** A complete design for the fixture kit computer (override fields as needed). */
export function kitDesign(over: Partial<ProductDesign> = {}): ProductDesign {
  return {
    name: 'Kit One',
    categoryId: 'kit',
    componentIds: ['cpu1', 'mem1'],
    qualityTarget: 60,
    price: 600,
    businessModel: 'oneTime',
    targetSegmentId: 'home',
    marketingBudget: 0,
    platformId: null,
    devMode: 'normal',
    ...over,
  };
}
