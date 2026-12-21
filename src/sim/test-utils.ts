// Shared helpers for sim tests. Not imported by game code.
import nodeProcess from 'node:process';
import { afterAll, beforeAll } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { makeContext } from './context';
import { createGame } from './create';
import { emptyMarketResult } from './products';
import { marketSystem } from './systems/market';
import { FEATURE_DIMS } from './types';
import type {
  Action,
  Balance,
  Component,
  DifficultyMods,
  Discipline,
  Employee,
  GameData,
  GameState,
  ProductCategory,
  ProductDesign,
  FeatureDim,
  ProductState,
  RivalProduct,
  RivalState,
  SegmentEra,
  TickContext,
} from './types';
import { step } from './tick';

/**
 * Wall-clock budgets are asserted only with PERF_STRICT=1 (`npm run test:perf`: perf tests alone, no file
 * parallelism). The default `npm test` still runs every timed scenario and its functional assertions, but skips
 * the elapsed-time `expect`, so a loaded machine can't make the suite flaky (architecture.md, Performance budget).
 */
export const PERF_STRICT = nodeProcess.env.PERF_STRICT === '1';

/** Vitest timeout for perf scenarios (not a budget): generous so a loaded machine can't time them out either. */
export const PERF_TEST_TIMEOUT_MS = 120_000;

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
  founderTree: [],
  achievements: [],
  weeklyMutators: [],
  weeklyBannedPairs: [],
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
    uncontestedWeeks: 0,
    followedBy: null,
    lockUntil: 0,
    revFast: 0,
    revSlow: 0,
    milk: false,
    milkExitUntil: 0,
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

// --- market fixtures: live products, rivals and a market-only runner ------------------------------

/** Effectively unlimited fulfillment capacity (out-units). */
export const MARKET_BIG = 1e9;

/** A company with unlimited fulfillment, no marketing staff, consumer/enterprise reputation 15, era 1. */
export function marketGame(data: GameData = MARKET_DATA, products: ProductState[] = [], rivals: RivalState[] = []): GameState {
  const s = unlockAll(createGame({ seed: 5, difficulty: 'normal' }, data, BALANCE), data);
  return {
    ...withCompany(s, {
      functions: { ops: MARKET_BIG, sales: MARKET_BIG, support: MARKET_BIG, marketing: 0 },
      reputation: { consumer: 15, enterprise: 15, investor: 15 },
    }),
    world: { ...s.world, era: 1, eraProgress: 0, macroDemand: 1 },
    products,
    rivals,
  };
}

/** A live player product (fixture kit computer by default; dims = performance 4, capability 4). */
export function liveProduct(over: Partial<ProductState> & { id: string }): ProductState {
  return makeProduct({
    ...kitDesign(),
    stage: 'maturity',
    createdTick: -1000,
    launchedTick: -1000,
    quality: 50,
    awareness: 0.3,
    freshness: 1,
    ...over,
  });
}

export function dimsRecord(partial: Partial<Record<FeatureDim, number>>): Record<FeatureDim, number> {
  const out = {} as Record<FeatureDim, number>;
  for (const d of FEATURE_DIMS) out[d] = partial[d] ?? 0;
  return out;
}

/** A live rival product, by default identical to `liveProduct()`'s kit computer. */
export function makeRivalProduct(over: Partial<RivalProduct> & { id: string }): RivalProduct {
  return {
    name: over.id,
    ownerId: 'r1',
    categoryId: 'kit',
    targetSegmentId: 'home',
    dims: dimsRecord({ performance: 4, capability: 4 }),
    quality: 50,
    price: 600,
    businessModel: 'oneTime',
    platformId: null,
    marketingBudget: 0,
    awareness: 0.3,
    freshness: 1,
    installedBase: 0,
    users: 0,
    brand: { consumer: 15, enterprise: 15 },
    brandMod: { consumer: 0, enterprise: 0 },
    salesPower: 0,
    marketingPower: 0,
    unitCost: 150,
    launchedTick: -1000,
    last: emptyMarketResult(),
    componentIds: ['cpu1', 'mem1'],
    qualityTarget: 50,
    status: 'live',
    devRequired: 0,
    devProgress: 0,
    basePrice: over.price ?? 600,
    priceWarUntil: -1,
    lastHostCheck: 0,
    copyOf: null,
    readyTick: 0,
    shareFast: 0,
    shareSlow: 0,
    predecessorId: null,
    // A fixture's dims are given, not derived: mark them current so the rivals system keeps them.
    dimsEraF: 1,
    playerAhead: false,
    followOf: null,
    followLocked: false,
    ...over,
  };
}

const zeroDisc = (): Record<Discipline, number> => ({ hardware: 0, software: 0, networking: 0, data: 0, design: 0 });

/**
 * A complete active rival (archetype incumbent unless overridden) with lots of cash and fulfillment, no
 * techs, never planning (nextPlanTick far away) and with every reaction on cooldown far into the future,
 * so market tests see it as an inert competitor. Rival-system tests override what they exercise.
 */
export function makeRival(id: string, products: RivalProduct[], over: Partial<RivalState> = {}): RivalState {
  const never = 1e9;
  return {
    id,
    name: id.toUpperCase(),
    archetype: 'incumbent',
    status: 'active',
    foundedTick: 0,
    endedTick: null,
    acquiredBy: null,
    cash: 1e9,
    negativeCashWeeks: 0,
    revenueEma: 0,
    cogsEma: 0,
    revQ: [],
    valuation: 1e9,
    scale: 1,
    capacity: MARKET_BIG,
    demandEma: MARKET_BIG,
    spend: { rd: 0, dev: 0, marketing: 0, sales: 0, fulfillment: 0, overhead: 0, total: 0 },
    rpRate: zeroDisc(),
    dpRate: 0,
    salesPower: 0,
    banks: zeroDisc(),
    targets: { hardware: null, software: null, networking: null, data: null, design: null },
    progress: {},
    owned: {},
    purchasedCount: 0,
    doctrines: {},
    locked: {},
    reputation: { consumer: 15, enterprise: 15, investor: 15 },
    modifiers: {} as RivalState['modifiers'],
    unlocked: { components: [], categories: [], businessModels: ['oneTime', 'licensing', 'subscription'], segments: [] },
    products: products.map((p) => ({ ...p, ownerId: id })),
    grudge: 0,
    rpBoost: 0,
    distressOffered: false,
    raises: 0,
    nextPlanTick: never,
    cooldownUntil: { priceWar: never, poach: never, patent: never, offer: never, copy: never, absorb: never, playerPoach: 0, follow: 0 },
    stats: { launched: 0, copies: 0, priceWars: 0, poaches: 0, suits: 0, acquisitions: 0 },
    copied: [],
    copyNeeds: [],
    moonshotCooldown: {},
    ...over,
  };
}

/** Runs only the market system `n` times, advancing the clock. */
export function runMarket(s: GameState, n = 1, data: GameData = MARKET_DATA, balance: Balance = BALANCE): GameState {
  const ctx = makeContext(s, data, balance);
  let cur = s;
  for (let i = 0; i < n; i++) cur = { ...marketSystem(cur, ctx), tick: cur.tick + 1 };
  return cur;
}

export const productById = (s: GameState, id: string): ProductState => {
  const p = s.products.find((x) => x.id === id);
  if (!p) throw new Error(id);
  return p;
};
export const rivalProductById = (s: GameState, id: string): RivalProduct => {
  for (const r of s.rivals) {
    const p = r.products.find((x) => x.id === id);
    if (p) return p;
  }
  throw new Error(id);
};

/** Every multiplier at 1 (the Normal row before M22), easeInWeeks 0. */
export const NEUTRAL_DIFFICULTY: Readonly<DifficultyMods> = {
  startingCashMult: 1,
  researchCostMult: 1,
  marketDemandMult: 1,
  rivalAggressionMult: 1,
  eventSeverityMult: 1,
  salaryMult: 1,
  quitChanceMult: 1,
  rivalCount: 5,
  rivalCompetence: 1,
  rivalCashMult: 1,
  badEventChanceMult: 1,
  recessionChanceMult: 1,
  scoreMult: 1,
  fundingValuationMult: 1,
  boardPressureMult: 1,
  marketCapBarMult: 1,
  legacyBarMult: 1,
  legacyThirdPartyMult: 1,
  legacyEcosystemMult: 1,
  dominanceBarMult: 1,
  sprintTargetMult: 1,
  easeInWeeks: 0,
};

/**
 * For formula tests written when the Normal row was all 1s: sets DIFFICULTY.normal to NEUTRAL_DIFFICULTY for the
 * test file (Vitest isolates modules per file) and restores the tuned row afterwards. Call at the top of the file.
 */
export function useNeutralNormalDifficulty(): void {
  const tuned = { ...DIFFICULTY.normal };
  beforeAll(() => {
    Object.assign(DIFFICULTY.normal, NEUTRAL_DIFFICULTY);
  });
  afterAll(() => {
    Object.assign(DIFFICULTY.normal, tuned);
  });
}
