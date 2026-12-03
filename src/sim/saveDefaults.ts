// Defaults-merge for loading saves (runs in `deserialize` after migrations). The save version stays 1
// until the first playable build, so slices grow without migrations; this fills fields that an older or
// partial save lacks (or holds with the wrong JSON type) so a load never produces NaN/undefined.
// Values here are neutral "empty company" values in the save format, not tuning knobs.
import { neutralModifiers } from './modifiers';
import { DISCIPLINES } from './types';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

function isObject(v: unknown): v is JsonObject {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Merges `value` onto `def`: objects merge key by key (extra keys in `value` are kept), arrays and
 * primitives keep `value` when it has the default's JSON type (finite for numbers), and a `null`
 * default accepts any present value.
 */
export function mergeDefaults(value: unknown, def: Json): Json {
  if (def === null) return value === undefined ? null : (value as Json);
  if (Array.isArray(def)) return Array.isArray(value) ? (value as Json[]) : structuredCloneJson(def);
  if (isObject(def)) {
    if (!isObject(value)) return structuredCloneJson(def);
    const out: JsonObject = { ...value };
    for (const key of Object.keys(def)) out[key] = mergeDefaults(value[key], def[key] as Json);
    return out;
  }
  if (typeof def === 'number') return typeof value === 'number' && Number.isFinite(value) ? value : def;
  return typeof value === typeof def ? (value as Json) : def;
}

function structuredCloneJson<T extends Json>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function perDiscipline(v: Json): JsonObject {
  const out: JsonObject = {};
  for (const d of DISCIPLINES) out[d] = structuredCloneJson(v);
  return out;
}

const EMPLOYEE_DEFAULTS: JsonObject = {
  id: '',
  name: 'Employee',
  role: 'engineer',
  isFounder: false,
  skill: 50,
  specialty: null,
  salary: 0,
  morale: 50,
  burnout: 0,
  loyalty: 0,
  crunch: false,
  hiredTick: 0,
  rampWeeksLeft: 0,
  leaveWeeksLeft: 0,
  assignment: { kind: 'company' },
  lastSalaryChangeTick: null,
};

function companyDefaults(tick: number): JsonObject {
  return {
    name: 'Company',
    cash: 0,
    negativeCashWeeks: 0,
    staff: [],
    candidates: [],
    nextCandidateRefreshTick: tick,
    officeTier: 0,
    officeMoveWeeksLeft: 0,
    unitSize: 1,
    // 0 = unknown: the staff system then skips one re-index and records the real scale.
    wageScale: 0,
    reputation: { consumer: 0, enterprise: 0, investor: 0 },
    techDebt: 0,
    debtPaydownFrac: 0,
    morale: { avg: 0, min: 0, quitsLast13w: 0 },
    recentQuitTicks: [],
    compute: { owned: 0, building: [], rented: 0, demand: 0, shortfall: 0 },
    data: { amount: 0, liability: 0 },
    rpRate: perDiscipline(0),
    rpBreakdown: perDiscipline({ team: 0, passive: 0, modMult: 1, dataMult: 1, computeMult: 1, total: 0 }),
    dpByProduct: {},
    qpByProduct: {},
    burn: { salaries: 0, rent: 0, compute: 0, other: 0, total: 0 },
    revenueLastWeek: 0,
    cogsLastWeek: 0,
    marketingLastWeek: 0,
    winsLosses: 0,
    functions: { sales: 0, marketing: 0, support: 0, ops: 0 },
    debtCapacity: 0,
    debtRatio: 0,
  };
}

function researchDefaults(): JsonObject {
  return {
    owned: {},
    purchasedCount: 0,
    banks: perDiscipline(0),
    queue: [],
    active: [],
    progress: {},
    doctrines: {},
    locked: {},
    moonshots: {},
    observed: {},
    modifiers: neutralModifiers(),
    unlocked: { components: [], categories: [], businessModels: [], segments: [], features: [] },
    computeDemand: 0,
    lastBreakthrough: null,
    victoryMoonshot: null,
  };
}

const MARKET_RESULT_DEFAULTS: JsonObject = {
  units: 0,
  revenue: 0,
  feeRevenue: 0,
  feesPaid: 0,
  cogs: 0,
  demand: 0,
  fill: 1,
  shareBySegment: {},
  computeDemand: 0,
  dataGained: 0,
};

function productDefaults(tick: number): JsonObject {
  return {
    id: '',
    name: 'Product',
    categoryId: '',
    componentIds: [],
    qualityTarget: 50,
    price: 0,
    businessModel: 'oneTime',
    targetSegmentId: '',
    marketingBudget: 0,
    platformId: null,
    devMode: 'normal',
    stage: 'retired',
    devRequired: 0,
    devProgress: 0,
    qpAccum: 0,
    update: null,
    version: { major: 1, minor: 0 },
    predecessorId: null,
    techDebtAdded: 0,
    createdTick: tick,
    launchedTick: null,
    retiredTick: null,
    lastPriceChangeTick: null,
    quality: 0,
    awareness: 0,
    freshness: 0,
    installedBase: 0,
    users: 0,
    shareEma: 0,
    wonShare: false,
    last: MARKET_RESULT_DEFAULTS,
  };
}

const CHANNEL_DEFAULTS: JsonObject = { cap: 0, load: 0, fill: 1 };

function marketDefaults(): JsonObject {
  return {
    segments: {},
    segmentShares: {},
    legacyShare: {},
    stockoutEma: {},
    capacity: { ops: CHANNEL_DEFAULTS, sales: CHANNEL_DEFAULTS, support: CHANNEL_DEFAULTS },
    hostedRevenue: {},
    hostedTotal: 0,
  };
}

function worldDefaults(): JsonObject {
  return { era: 1, eraProgress: 0, macroDemand: 1, techProgress: 0, macro: { phase: 'normal', noise: 0 } };
}

/** Fills missing/mistyped company, research, product, market, world and history fields (after migrations, before use). */
export function applySaveDefaults<T extends Record<string, unknown>>(save: T): T {
  const tick = typeof save.tick === 'number' ? save.tick : 0;
  const company = mergeDefaults(save.company, companyDefaults(tick)) as JsonObject;
  company.staff = (company.staff as Json[]).map((e) => mergeDefaults(e, EMPLOYEE_DEFAULTS));
  company.candidates = (company.candidates as Json[]).map((c) =>
    mergeDefaults(c, { id: '', name: 'Candidate', role: 'engineer', skill: 50, specialty: null, askSalary: 0, expiresTick: tick }),
  );
  const research = mergeDefaults(save.research, researchDefaults());
  const productDef = productDefaults(tick);
  const products = Array.isArray(save.products) ? (save.products as Json[]).map((p) => mergeDefaults(p, productDef)) : [];
  const market = mergeDefaults(save.market, marketDefaults()) as JsonObject;
  const world = mergeDefaults(save.world, worldDefaults());
  const history = mergeDefaults(save.history, { cash: [], revenue: [] });
  return { ...save, company, research, products, market, world, history };
}
