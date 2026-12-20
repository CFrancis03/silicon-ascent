// Defaults-merge for loading saves (runs in `deserialize` after migrations). The save version stays 1
// until the first playable build, so slices grow without migrations; this fills fields that an older or
// partial save lacks (or holds with the wrong JSON type) so a load never produces NaN/undefined.
// Values here are neutral "empty company" values in the save format, not tuning knobs.
import { BALANCE } from '../data/balance';
import { emptyMarketHistory } from './marketHistory';
import { neutralRunMeta } from './meta/runMeta';
import { neutralModifiers } from './modifiers';
import { DISCIPLINES } from './types';
import type { VictoryPath } from './types';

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
    // 0 = unknown: filled from the world's era below (M30 E2: saves from before the ramp are at the era's full level).
    wageIndex: 0,
    // M30 D15: saves from before contract research have none.
    contractResearch: { budget: 0, discipline: 'hardware', spend: 0, rp: 0 },
    // 0 = unknown: the staff system then skips one re-index and records the real scale.
    wageScale: 0,
    reputation: { consumer: 0, enterprise: 0, investor: 0 },
    techDebt: 0,
    debtPaydownFrac: 0,
    morale: { avg: 0, min: 0, quitsLast13w: 0 },
    recentQuitTicks: [],
    compute: { owned: 0, building: [], rented: 0, demand: 0, shortfall: 0, bundled: 0 },
    data: { amount: 0, liability: 0 },
    rpRate: perDiscipline(0),
    rpBreakdown: perDiscipline({ team: 0, passive: 0, modMult: 1, dataMult: 1, computeMult: 1, contract: 0, total: 0 }),
    dpByProduct: {},
    qpByProduct: {},
    burn: { salaries: 0, rent: 0, compute: 0, other: 0, contracts: 0, total: 0 },
    revenueLastWeek: 0,
    cogsLastWeek: 0,
    marketingLastWeek: 0,
    // M27 chunk 2: saves from before fulfilment contracts have none.
    contracts: { ops: { target: 0, cap: 0 }, sales: { target: 0, cap: 0 }, support: { target: 0, cap: 0 } },
    contractRetainerLastWeek: 0,
    winsLosses: 0,
    functions: { sales: 0, marketing: 0, support: 0, ops: 0 },
    debtCapacity: 0,
    debtRatio: 0,
    // M28 A5: policies off, no vacancies.
    policies: { payFloor: null, rehire: false },
    vacancies: [],
    // M39 F1 (save v7): no drive, no cooldown.
    recruiting: null,
    recruitCooldownUntil: 0,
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
    // M39 F2 / E2 / E3 (save v7): no lanes, no grants, no cap-free week.
    lanes: perDiscipline(null),
    grants: {},
    capFreeTick: -1,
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
  // M28 A2: filled from the stored target by withTargetDefaults (the next tick recomputes both).
  targetSegmentId: null,
  targetShare: 0,
  // M39 B1 (save v10): the next market tick recomputes it.
  featureRel: 0,
};

/**
 * M28 A2: a saved product result without the effective target gets `targetSegmentId = p.targetSegmentId` and
 * `targetShare = shareBySegment[target] ?? 0` (what the pre-M28 rules reported).
 */
function withTargetDefaults(raw: unknown, merged: Json): Json {
  if (!isObject(merged) || !isObject(merged.last)) return merged;
  const rawLast = isObject(raw) && isObject(raw.last) ? raw.last : null;
  if (rawLast && typeof rawLast.targetShare === 'number' && rawLast.targetSegmentId !== undefined) return merged;
  const target = typeof merged.targetSegmentId === 'string' ? merged.targetSegmentId : '';
  const shares = isObject(merged.last.shareBySegment) ? merged.last.shareBySegment : {};
  const share = shares[target];
  return { ...merged, last: { ...merged.last, targetSegmentId: target, targetShare: typeof share === 'number' && Number.isFinite(share) ? share : 0 } };
}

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
    // M39 D1/D2 (save v9): contested, never followed, no locked channel.
    uncontestedWeeks: 0,
    followedBy: null,
    lockUntil: 0,
    // M39 B2 / B3 (save v10; the migration seeds the EMAs with last week's revenue).
    revFast: 0,
    revSlow: 0,
    milk: false,
    milkExitUntil: 0,
  };
}

const CHANNEL_DEFAULTS: JsonObject = { cap: 0, inHouse: 0, contract: 0, limit: 0, fee: 0, load: 0, fill: 1, outsourced: 0, serviceCost: 0, outsourcedCost: 0 };

function marketDefaults(): JsonObject {
  return {
    segments: {},
    segmentShares: {},
    legacyShare: {},
    stockoutEma: {},
    capacity: { ops: CHANNEL_DEFAULTS, sales: CHANNEL_DEFAULTS, support: CHANNEL_DEFAULTS },
    hostedRevenue: {},
    hostedTotal: 0,
    revenueAll: 0,
    playerSegmentRevenue: {},
  };
}

const RIVAL_PRODUCT_DEFAULTS: JsonObject = {
  id: '',
  name: 'Product',
  ownerId: '',
  categoryId: '',
  targetSegmentId: '',
  dims: {},
  quality: 0,
  price: 0,
  businessModel: 'oneTime',
  platformId: null,
  marketingBudget: 0,
  awareness: 0,
  freshness: 0,
  installedBase: 0,
  users: 0,
  brand: { consumer: 0, enterprise: 0 },
  brandMod: { consumer: 0, enterprise: 0 },
  salesPower: 0,
  marketingPower: 0,
  unitCost: 0,
  launchedTick: null,
  last: MARKET_RESULT_DEFAULTS,
  componentIds: [],
  qualityTarget: 50,
  status: 'development',
  devRequired: 0,
  devProgress: 0,
  basePrice: 0,
  priceWarUntil: -1,
  lastHostCheck: 0,
  copyOf: null,
  readyTick: 0,
  shareFast: 0,
  shareSlow: 0,
  predecessorId: null,
  // -1 = recompute dims and unit cost on the next rivals step.
  dimsEraF: -1,
  playerAhead: false,
  // M39 D1/D2 (save v9): not a fast follow.
  followOf: null,
  followLocked: false,
};

/** A rival missing fields is filled as a broke, inert company (it dies or recovers by the normal rules). */
function rivalDefaults(tick: number): JsonObject {
  return {
    id: '',
    name: 'Rival',
    archetype: 'incumbent',
    status: 'active',
    foundedTick: tick,
    endedTick: null,
    acquiredBy: null,
    cash: 0,
    negativeCashWeeks: 0,
    revenueEma: 0,
    cogsEma: 0,
    revQ: [],
    valuation: 0,
    scale: 0,
    capacity: 0,
    demandEma: 0,
    spend: { rd: 0, dev: 0, marketing: 0, sales: 0, fulfillment: 0, overhead: 0, total: 0 },
    rpRate: perDiscipline(0),
    dpRate: 0,
    salesPower: 0,
    banks: perDiscipline(0),
    targets: perDiscipline(null),
    progress: {},
    owned: {},
    purchasedCount: 0,
    doctrines: {},
    locked: {},
    modifiers: neutralModifiers(),
    unlocked: { components: [], categories: [], businessModels: [], segments: [] },
    reputation: { consumer: 0, enterprise: 0, investor: 0 },
    products: [],
    grudge: 0,
    rpBoost: 0,
    distressOffered: false,
    raises: 0,
    nextPlanTick: tick,
    cooldownUntil: { priceWar: 0, poach: 0, patent: 0, offer: 0, copy: 0, absorb: 0, playerPoach: 0, follow: 0 },
    stats: { launched: 0, copies: 0, priceWars: 0, poaches: 0, suits: 0, acquisitions: 0 },
    copied: [],
    copyNeeds: [],
    moonshotCooldown: {},
  };
}

function rivalActivityDefaults(era: number): JsonObject {
  return { moves: [], lastEra: era };
}

const EVENT_HISTORY_DEFAULTS: JsonObject = { tick: 0, eventId: '', choiceIndex: -1, auto: true, params: null };

function eventsDefaults(tick: number): JsonObject {
  return {
    pending: null,
    queue: [],
    scheduled: [],
    cooldowns: {},
    fired: [],
    lastFired: {},
    lastRandomTick: tick,
    activeMods: [],
    tempMods: {},
    history: [],
  };
}

/**
 * A world missing fields keeps its era and starts it at the save's tick; −1 forces a discovery recount; normal
 * macro levels (the world step re-derives macroDemand on the next tick).
 */
function worldDefaults(tick: number): JsonObject {
  return {
    era: 1,
    eraStartTick: tick,
    eraProgress: 0,
    techFrac: 0,
    timeFrac: 0,
    discoveredByEra: [],
    discoveredSig: -1,
    eraHistory: [],
    macroDemand: 1,
    macro: {
      phase: 'normal',
      episodeId: null,
      weeksLeft: 0,
      phaseStartTick: tick,
      noise: 0,
      demand: 1,
      valuation: 1,
      rateAdd: 0,
      credit: 1,
      lastEndTick: tick,
      episodesDone: [],
    },
  };
}

/**
 * Era milestones for a save from before M27 chunk 3 (midlate-game.md §1.7): no retroactive milestones, so eras
 * before the save's era are skipped, counters and the bank start at 0.
 */
function milestonesDefaults(era: number): JsonObject {
  const M = BALANCE.victory.milestones;
  const row = (path: VictoryPath): Json[] => {
    const out: Json[] = [];
    for (let e = M.fromEra; e <= M.toEra; e++) out.push(e < era || (M.targets[path][e - M.fromEra] ?? null) === null ? 'skipped' : 'open');
    return out;
  };
  const zero = (): JsonObject => ({ marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 });
  return { status: { marketCap: row('marketCap'), dominance: row('dominance'), moonshot: row('moonshot'), legacy: row('legacy') }, weeks: zero(), bank: zero(), metric: zero(), era };
}

function victoryDefaults(era: number): JsonObject {
  return {
    marketCapWeeks: 0,
    dominanceWeeks: 0,
    dominated: [],
    legacyWeeks: 0,
    thirdPartyEma: 0,
    ecosystemEma: 0,
    deviceShareEma: 0,
    hostedFracEma: 0,
    progress: { marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 },
    stats: { peakValuation: 0, peakAnnualRevenue: 0, segmentWeeksLed: 0, peakLegacyShare: 0, peakDominated: 0, moonshotsCompleted: 0, peakLead: 0, peakProgress: 0 },
    score: null,
    milestones: milestonesDefaults(era),
    pressure: 0,
    // M39 D4 (save v9): not armed.
    dominanceArmWeeks: 0,
  };
}

const VALUATION_PARTS_DEFAULTS: JsonObject = {
  annualRevenue: 0,
  growth: 0,
  growthPhase: 0,
  growthAdj: 1,
  repAdj: 1,
  marginAdj: 1,
  macro: 1,
  multiple: 0,
  floor: 0,
  netCash: 0,
  fundamental: 0,
  // M27 §2 (no new state: the next finance step re-marks every part).
  operating: 0,
  cash: 0,
  debt: 0,
  cashValue: 0,
  excessCash: 0,
  stakeValue: 0,
  sentiment: 1,
  value: 0,
  irAdj: 1,
};

const QUARTER_DEFAULTS: JsonObject = { weeks: 0, revenue: 0, cogs: 0, opex: 0, interest: 0, netIncome: 0 };

/** A save without finance fields loads as a bootstrapped, founder-owned company (the finance step re-marks it). */
function financeDefaults(): JsonObject {
  return {
    founderEquity: 1,
    stage: 'bootstrap',
    lastRoundTick: null,
    lastPostMoney: 0,
    rounds: [],
    termSheet: null,
    termSheetCooldownUntil: 0,
    targets: [],
    boardPressure: 0,
    ultimatumCooldownUntil: 0,
    revenueEma: 0,
    revQ: [],
    valuation: 0,
    valuationParts: VALUATION_PARTS_DEFAULTS,
    quarter: QUARTER_DEFAULTS,
    quarters: [],
    loans: [],
    covenantBreaches: 0,
    interestLastWeek: 0,
    public: null,
    integrations: [],
    startupDeals: [],
    stakes: [],
    buyoutOffer: null,
    buyoutCooldownUntil: 0,
    equityLog: [],
    // M30 L3: no investor-relations programme.
    ir: { weekly: 0, level: 0, spentLastWeek: 0 },
    // M39 E1 (save v7): no Conservative answers counted.
    sandbag: 0,
  };
}

const PUBLIC_DEFAULTS: JsonObject = {
  ipoTick: 0,
  shares: 1,
  marketCap: 0,
  sentiment: 1,
  trendRevenue: 0,
  trendMargin: 0,
  expectedRevenue: 0,
  expectedNetIncome: 0,
  buybackThisQuarter: 0,
  splits: 0,
};

/** A neutral, unbound meta slice (progression.md §2.2): migrated saves and partial ones. */
function metaDefaults(tick: number): JsonObject {
  return { ...(neutralRunMeta(0, 0, BALANCE) as unknown as JsonObject), nextAchievementCheck: tick };
}

/** Fills missing/mistyped company, research, product, market, events, world, victory, history, rival and finance fields (after migrations, before use). */
export function applySaveDefaults<T extends Record<string, unknown>>(save: T): T {
  const tick = typeof save.tick === 'number' ? save.tick : 0;
  const company = mergeDefaults(save.company, companyDefaults(tick)) as JsonObject;
  company.staff = (company.staff as Json[]).map((e) => mergeDefaults(e, EMPLOYEE_DEFAULTS));
  company.candidates = (company.candidates as Json[]).map((c) =>
    mergeDefaults(c, { id: '', name: 'Candidate', role: 'engineer', skill: 50, specialty: null, askSalary: 0, expiresTick: tick }),
  );
  const research = mergeDefaults(save.research, researchDefaults());
  const productDef = productDefaults(tick);
  const products = Array.isArray(save.products) ? (save.products as Json[]).map((p) => withTargetDefaults(p, mergeDefaults(p, productDef))) : [];
  const market = mergeDefaults(save.market, marketDefaults()) as JsonObject;
  const world = mergeDefaults(save.world, worldDefaults(tick)) as JsonObject;
  if ((world.eraHistory as Json[]).length === 0) world.eraHistory = [{ era: world.era as number, tick: world.eraStartTick as number }];
  if (!((company.wageIndex as number) > 0)) {
    const W = BALANCE.economy.wageIndex;
    const era = typeof world.era === 'number' ? world.era : 1;
    company.wageIndex = W[Math.min(W.length - 1, Math.max(0, Math.round(era) - 1))] ?? 1;
  }
  const events = mergeDefaults(save.events, eventsDefaults(tick)) as JsonObject;
  // Entries saved before params were kept get params: null (the Events screen then shows the raw labels).
  events.history = (events.history as Json[]).map((h) => mergeDefaults(h, EVENT_HISTORY_DEFAULTS));
  const victory = mergeDefaults(save.victory, victoryDefaults(typeof world.era === 'number' ? world.era : 1));
  const meta = mergeDefaults(save.meta, metaDefaults(tick));
  // history.market is validated whole on load (save.ts), so a present one is complete; a missing one starts empty.
  const history = mergeDefaults(save.history, { cash: [], revenue: [], market: emptyMarketHistory() as unknown as JsonObject });
  const rivalDef = rivalDefaults(tick);
  const rivals = Array.isArray(save.rivals)
    ? (save.rivals as Json[]).map((r) => {
        const rival = mergeDefaults(r, rivalDef) as JsonObject;
        rival.products = (rival.products as Json[]).map((p) => withTargetDefaults(p, mergeDefaults(p, RIVAL_PRODUCT_DEFAULTS)));
        return rival;
      })
    : [];
  const rivalActivity = mergeDefaults(save.rivalActivity, rivalActivityDefaults(typeof world.era === 'number' ? world.era : 1));
  const finance = mergeDefaults(save.finance, financeDefaults()) as JsonObject;
  if (finance.public !== null) finance.public = mergeDefaults(finance.public, PUBLIC_DEFAULTS);
  return { ...save, company, research, products, market, events, world, victory, meta, history, rivals, rivalActivity, finance };
}
