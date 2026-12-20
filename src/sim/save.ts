// Versioned save format. A save is the GameState itself as JSON (it carries `version`).
// When the state shape changes: bump SAVE_VERSION and add MIGRATIONS[oldVersion] (old → old + 1).
import { BALANCE } from '../data/balance';
import { gameData } from '../data';
import { neutralRunMeta } from './meta/runMeta';
import { recomputeResearchCache } from './research';
import { recomputeRivalCaches } from './rivalCore';
import { emptyMarketHistory, marketHistoryError } from './marketHistory';
import { isRngState } from './rng';
import { applySaveDefaults } from './saveDefaults';
import { DIFFICULTY_LEVELS, DISCIPLINES, FINANCE_STAGES, PRODUCT_STAGES, ROLES } from './types';
import type { GameData, GameState } from './types';

export const SAVE_VERSION = 10;

export type SaveObject = Record<string, unknown>;
/** Migrates a raw save object from version N (its key) to N + 1. `migrate` sets `version` afterwards. */
export type Migration = (save: SaveObject) => SaveObject;

/** v1 → v2 (M7, progression.md §2.2): adds a neutral, unbound `meta` slice (garage scenario, default trait, no bonuses). */
export function migrateV1(save: SaveObject): SaveObject {
  const tick = isNonNegativeInt(save.tick) ? save.tick : 0;
  const company = isRecord(save.company) ? save.company : {};
  const cash = typeof company.cash === 'number' && Number.isFinite(company.cash) ? company.cash : 0;
  const meta = neutralRunMeta(0, cash, BALANCE);
  return { ...save, meta: { ...meta, nextAchievementCheck: tick } };
}

/**
 * v2 → v3 (M11): adds an empty `history.market` (charts start from the load) and an empty
 * `market.playerSegmentRevenue` (refilled by the next market tick). Nothing else changes, so the run plays on
 * exactly as before.
 */
export function migrateV2(save: SaveObject): SaveObject {
  const out: SaveObject = { ...save };
  if (isRecord(save.history)) out.history = { ...save.history, market: emptyMarketHistory() };
  if (isRecord(save.market)) out.market = { ...save.market, playerSegmentRevenue: {} };
  return out;
}

/**
 * v3 → v4 (M13, leaderboard.md §2.1): adds `replay: null` (the run has no action log, so it can never be verified)
 * and `meta.ranked = false`. Nothing else changes.
 */
export function migrateV3(save: SaveObject): SaveObject {
  const out: SaveObject = { ...save, replay: null };
  if (isRecord(save.meta)) out.meta = { ...save.meta, ranked: false };
  return out;
}

/** v4 → v5 (M36, weekly-m36.md §4): adds `meta.weekly = null` (not a weekly run). Nothing else changes. */
export function migrateV4(save: SaveObject): SaveObject {
  const out: SaveObject = { ...save };
  if (isRecord(save.meta)) out.meta = { ...save.meta, weekly: null };
  return out;
}

/**
 * v5 → v6 (M39 A, m39-living-market.md §A): adds `meta.startValueReal = finance.floorBase` (the garage floor in real
 * dollars) when missing. The start value of an old run is not stored anywhere, so a garage run gets its exact floor
 * part and a late-start scenario is measured from the garage too (its exit points can only be higher than with its
 * own start value). Nothing else changes.
 */
export function migrateV5(save: SaveObject): SaveObject {
  const out: SaveObject = { ...save };
  if (isRecord(save.meta)) {
    const v = save.meta.startValueReal;
    out.meta = { ...save.meta, startValueReal: typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : BALANCE.finance.floorBase };
  }
  return out;
}

/**
 * v6 → v7 (M39 E and F, m39-living-market.md §E, §F, §H): adds `finance.sandbag = 0`, `research.lanes` (none),
 * `research.grants = {}`, `research.capFreeTick = −1`, `company.recruiting = null` and
 * `company.recruitCooldownUntil = 0` when missing. Nothing else changes.
 */
export function migrateV6(save: SaveObject): SaveObject {
  const out: SaveObject = { ...save };
  // New keys go last (as createGame orders them), so a migrated save serializes like a fresh one.
  const withMissing = (obj: SaveObject, defaults: SaveObject): SaveObject => {
    const o: SaveObject = { ...obj };
    for (const [k, v] of Object.entries(defaults)) if (!(k in o)) o[k] = v;
    return o;
  };
  if (isRecord(save.company)) out.company = withMissing(save.company, { recruiting: null, recruitCooldownUntil: 0 });
  if (isRecord(save.research)) {
    const lanes: Record<string, null> = {};
    for (const d of DISCIPLINES) lanes[d] = null;
    out.research = withMissing(save.research, { lanes, grants: {}, capFreeTick: -1 });
  }
  if (isRecord(save.finance)) out.finance = withMissing(save.finance, { sandbag: 0 });
  return out;
}

/**
 * v7 → v8 (M39 G, m39-living-market.md §G): a weekly run's `meta.weekly` gets `sprint: null` (an M36 weekly, to 2045)
 * and the bans `sale: false`, `contracts: []`. Other runs (weekly null) are unchanged.
 */
export function migrateV7(save: SaveObject): SaveObject {
  if (!isRecord(save.meta) || !isRecord(save.meta.weekly)) return save;
  const w = save.meta.weekly;
  const bans = isRecord(w.bans) ? w.bans : {};
  const weekly = {
    ...w,
    bans: { ...bans, sale: typeof bans.sale === 'boolean' ? bans.sale : false, contracts: Array.isArray(bans.contracts) ? bans.contracts : [] },
    sprint: isRecord(w.sprint) ? w.sprint : null,
  };
  return { ...save, meta: { ...save.meta, weekly } };
}

/**
 * v8 → v9 (M39 D, m39-living-market.md §D, §H): every product gets `uncontestedWeeks = 0`, `followedBy = null`,
 * `lockUntil = 0`; every rival product `followOf = null`, `followLocked = false`; every rival `cooldownUntil.follow = 0`;
 * `victory.dominanceArmWeeks` = dominance.arm.weeks when the Dominance clock already holds credit (a running clock
 * stays armed), else 0. Missing keys only; nothing else changes.
 */
export function migrateV8(save: SaveObject): SaveObject {
  const out: SaveObject = { ...save };
  const withMissing = (obj: SaveObject, defaults: SaveObject): SaveObject => {
    const o: SaveObject = { ...obj };
    for (const [k, v] of Object.entries(defaults)) if (!(k in o)) o[k] = v;
    return o;
  };
  if (Array.isArray(save.products)) {
    out.products = save.products.map((p: unknown) => (isRecord(p) ? withMissing(p, { uncontestedWeeks: 0, followedBy: null, lockUntil: 0 }) : p));
  }
  if (Array.isArray(save.rivals)) {
    out.rivals = save.rivals.map((r: unknown) => {
      if (!isRecord(r)) return r;
      const o: SaveObject = { ...r };
      if (isRecord(r.cooldownUntil)) o.cooldownUntil = withMissing(r.cooldownUntil, { follow: 0 });
      if (Array.isArray(r.products)) o.products = r.products.map((p: unknown) => (isRecord(p) ? withMissing(p, { followOf: null, followLocked: false }) : p));
      return o;
    });
  }
  if (isRecord(save.victory)) {
    const credit = save.victory.dominanceWeeks;
    const armed = typeof credit === 'number' && credit > 0 ? BALANCE.victory.dominance.arm.weeks : 0;
    out.victory = withMissing(save.victory, { dominanceArmWeeks: armed });
  }
  return out;
}

/**
 * v9 → v10 (M39 B and C, m39-living-market.md §B, §C, §H): products get `revFast = revSlow = last week's revenue + fees`
 * (so a running product reads maturity, not a new launch), `milk = false`, `milkExitUntil = 0`; an in-flight update gets
 * `remaster = null`; `last.featureRel` is 0 until the next market tick; channels get `outsourced`, `serviceCost` and
 * `outsourcedCost` = 0; and the support contract is retired (`contracts.support = { target: 0, cap: 0 }`: support is
 * outsourced automatically). Fields already present are kept, so it is safe to run on a save that has them.
 */
export function migrateV9(save: SaveObject): SaveObject {
  const out: SaveObject = { ...save };
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  if (Array.isArray(save.products)) {
    out.products = save.products.map((raw: unknown) => {
      if (!isRecord(raw)) return raw;
      const p: SaveObject = { ...raw };
      const last = isRecord(p.last) ? p.last : null;
      const rev = last ? num(last.revenue) + num(last.feeRevenue) : 0;
      if (last && typeof last.featureRel !== 'number') p.last = { ...last, featureRel: 0 };
      if (typeof p.revFast !== 'number') p.revFast = rev;
      if (typeof p.revSlow !== 'number') p.revSlow = rev;
      if (typeof p.milk !== 'boolean') p.milk = false;
      if (typeof p.milkExitUntil !== 'number') p.milkExitUntil = 0;
      if (isRecord(p.update) && p.update.remaster === undefined) p.update = { ...p.update, remaster: null };
      return p;
    });
  }
  if (isRecord(save.market) && isRecord(save.market.capacity)) {
    const capacity: SaveObject = {};
    for (const [ch, c] of Object.entries(save.market.capacity)) {
      // New keys go last (as createGame orders them), so a migrated save serializes like a fresh one.
      capacity[ch] = isRecord(c) ? { ...c, outsourced: num(c.outsourced), serviceCost: num(c.serviceCost), outsourcedCost: num(c.outsourcedCost) } : c;
    }
    out.market = { ...save.market, capacity };
  }
  if (isRecord(save.company) && isRecord(save.company.contracts)) {
    out.company = { ...save.company, contracts: { ...save.company.contracts, support: { target: 0, cap: 0 } } };
  }
  return out;
}

export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  1: migrateV1,
  2: migrateV2,
  3: migrateV3,
  4: migrateV4,
  5: migrateV5,
  6: migrateV6,
  7: migrateV7,
  8: migrateV8,
  9: migrateV9,
};

function isRecord(value: unknown): value is SaveObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Runs migrations from `save.version` up to `target`. */
export function migrate(
  save: SaveObject,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  target: number = SAVE_VERSION,
): SaveObject {
  let current = save;
  let version = current.version;
  if (!isNonNegativeInt(version) || version < 1) throw new Error('Save has no valid version number.');
  if (version > target) throw new Error(`Save is from a newer version of the game (v${version} > v${target}).`);
  while (version < target) {
    const m = migrations[version];
    if (!m) throw new Error(`No save migration from v${version} to v${version + 1}.`);
    current = { ...m(current), version: version + 1 };
    version += 1;
  }
  return current;
}

const SLICE_OBJECTS = ['company', 'research', 'market', 'finance', 'events', 'world', 'history', 'meta'] as const;
const SLICE_ARRAYS = ['products', 'rivals', 'log'] as const;
const STATUSES: readonly unknown[] = ['running', 'won', 'lost'];

/** Structural sanity check of a (migrated) save. Not a full schema validation. */
function assertGameStateShape(save: SaveObject): asserts save is SaveObject & GameState {
  const fail = (field: string): never => {
    throw new Error(`Corrupt save: invalid or missing "${field}".`);
  };
  if (typeof save.seed !== 'number' || !Number.isSafeInteger(save.seed)) fail('seed');
  if (!isRngState(save.rng)) fail('rng');
  if (!isNonNegativeInt(save.tick)) fail('tick');
  if (!(DIFFICULTY_LEVELS as readonly unknown[]).includes(save.difficulty)) fail('difficulty');
  if (!STATUSES.includes(save.status)) fail('status');
  if (save.outcome !== null && !isRecord(save.outcome)) fail('outcome');
  if (!isNonNegativeInt(save.nextId) || save.nextId < 1) fail('nextId');
  for (const key of SLICE_OBJECTS) if (!isRecord(save[key])) fail(key);
  for (const key of SLICE_ARRAYS) if (!Array.isArray(save[key])) fail(key);
}

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const RIVAL_STATUSES: readonly unknown[] = ['active', 'dead', 'acquired'];
const oneOf =
  (list: readonly unknown[]) =>
  (v: unknown): boolean =>
    list.includes(v);
const isRecordOfFinite = (v: unknown): boolean => isRecord(v) && Object.values(v).every(isFiniteNumber);

/**
 * Nested sanity check of the fields the tick pipeline relies on, run on the migrated save before defaults are
 * merged. Older and partial saves may omit fields (applySaveDefaults fills them), so the rule is: a field that
 * is present must have the right shape, `company.cash` is required, and every element of `company.staff`,
 * `products`, `rivals` and their product lists must be an object with an id. A hand-edited `company: {}` or
 * `products: [null]` is a corrupt save, not a crash later in `step`.
 */
function assertNestedShape(save: SaveObject & GameState): void {
  const fail = (field: string): never => {
    throw new Error(`Corrupt save: invalid or missing "${field}".`);
  };
  /** Fails when `obj[key]` is present but does not pass `ok`. */
  const opt = (obj: SaveObject, key: string, ok: (v: unknown) => boolean, where: string): void => {
    if (obj[key] !== undefined && !ok(obj[key])) fail(`${where}.${key}`);
  };
  const list = (v: unknown, where: string): SaveObject[] => {
    if (!Array.isArray(v)) return fail(where);
    v.forEach((e, i) => {
      if (!isRecord(e) || !isNonEmptyString(e.id)) fail(`${where}[${i}]`);
    });
    return v as SaveObject[];
  };

  const company = save.company as unknown as SaveObject;
  if (!isFiniteNumber(company.cash)) fail('company.cash');
  const tiers = BALANCE.economy.officeTiers.length;
  opt(company, 'officeTier', (v) => isNonNegativeInt(v) && v < tiers, 'company');
  if (company.staff !== undefined) {
    list(company.staff, 'company.staff').forEach((e, i) => opt(e, 'role', oneOf(ROLES), `company.staff[${i}]`));
  }

  const research = save.research as unknown as SaveObject;
  opt(research, 'owned', isRecordOfFinite, 'research');

  list(save.products, 'products').forEach((p, i) => {
    const where = `products[${i}]`;
    opt(p, 'stage', oneOf(PRODUCT_STAGES), where);
    opt(p, 'categoryId', isNonEmptyString, where);
    for (const k of ['price', 'marketingBudget', 'devProgress', 'users', 'installedBase']) opt(p, k, isFiniteNumber, where);
  });

  list(save.rivals, 'rivals').forEach((r, i) => {
    const where = `rivals[${i}]`;
    opt(r, 'status', oneOf(RIVAL_STATUSES), where);
    for (const k of ['cash', 'valuation', 'scale']) opt(r, k, isFiniteNumber, where);
    opt(r, 'owned', isRecordOfFinite, where);
    if (r.products !== undefined) list(r.products, `${where}.products`);
  });

  const finance = save.finance as unknown as SaveObject;
  opt(finance, 'founderEquity', (v) => isFiniteNumber(v) && v >= 0 && v <= 1, 'finance');
  opt(finance, 'stage', oneOf(FINANCE_STAGES), 'finance');
  for (const k of ['boardPressure', 'valuation', 'revenueEma']) opt(finance, k, isFiniteNumber, 'finance');
  if (finance.loans !== undefined) {
    list(finance.loans, 'finance.loans').forEach((l, i) => {
      for (const k of ['principal', 'rateAnnual']) opt(l, k, isFiniteNumber, `finance.loans[${i}]`);
    });
  }
  opt(finance, 'rounds', (v) => Array.isArray(v) && v.every(isRecord), 'finance');

  const history = save.history as unknown as SaveObject;
  for (const k of ['cash', 'revenue']) opt(history, k, (v) => Array.isArray(v) && v.every(isFiniteNumber), 'history');
  if (history.market !== undefined) {
    const err = marketHistoryError(history.market);
    if (err !== null) fail(err === '' ? 'history.market' : `history.market.${err}`);
  }
  const market = save.market as unknown as SaveObject;
  opt(market, 'playerSegmentRevenue', isRecordOfFinite, 'market');

  if (save.replay !== null && !replayFits(save.replay, save)) fail('replay');
}

/**
 * A present replay log must be well-formed, belong to this run (seed, difficulty) and end at or before its tick
 * (leaderboard.md §3.4). A missing one (partial saves) is filled with null by the caller.
 */
function replayFits(v: unknown, save: SaveObject & GameState): boolean {
  if (v === undefined) return true;
  if (!isRecord(v)) return false;
  const c = v.cursor;
  const o = v.opts;
  return (
    isNonNegativeInt(v.version) &&
    typeof v.gameVersion === 'string' &&
    typeof v.rulesHash === 'string' &&
    isNonNegativeInt(v.count) &&
    typeof v.actions === 'string' &&
    isRecord(c) &&
    isNonNegativeInt(c.tick) &&
    c.tick <= save.tick &&
    Number.isSafeInteger(c.type) &&
    isNonNegativeInt(c.emp) &&
    Number.isSafeInteger(c.sal) &&
    isRecord(o) &&
    o.seed === save.seed &&
    o.difficulty === save.difficulty
  );
}

function strictJsonReplacer(this: unknown, key: string, value: unknown): unknown {
  const where = key === '' ? 'state' : `"${key}"`;
  switch (typeof value) {
    case 'number':
      if (!Number.isFinite(value)) throw new Error(`serialize: non-finite number at ${where}`);
      return value;
    case 'undefined':
    case 'function':
    case 'symbol':
    case 'bigint':
      throw new Error(`serialize: ${typeof value} at ${where} is not allowed in game state`);
    case 'object':
      if (value !== null && !Array.isArray(value)) {
        const proto: unknown = Object.getPrototypeOf(value);
        if (proto !== Object.prototype && proto !== null) {
          throw new Error(`serialize: non-plain object at ${where} is not allowed in game state`);
        }
      }
      return value;
    default:
      return value;
  }
}

/** Game state → JSON string. Throws (rather than silently writing null) on non-JSON values. */
export function serialize(state: GameState): string {
  return JSON.stringify(state, strictJsonReplacer);
}

/**
 * JSON string → GameState, migrating older saves, filling missing fields with neutral defaults and
 * recomputing the research cache (modifiers + unlocks) from owned nodes against `data`, so a save made
 * with older content picks up current effects. Throws a readable error on bad input.
 */
export function deserialize(json: string, data: GameData = gameData): GameState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Save is not valid JSON.');
  }
  if (!isRecord(parsed)) throw new Error('Save is not a game state object.');
  const migrated = migrate(parsed);
  assertGameStateShape(migrated);
  assertNestedShape(migrated);
  const filled = applySaveDefaults(migrated);
  if (filled.replay === undefined) (filled as SaveObject).replay = null;
  assertGameStateShape(filled);
  return recomputeRivalCaches(recomputeResearchCache(filled, data), data);
}
