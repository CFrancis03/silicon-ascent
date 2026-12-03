// Versioned save format. A save is the GameState itself as JSON (it carries `version`).
// When the state shape changes: bump SAVE_VERSION and add MIGRATIONS[oldVersion] (old → old + 1).
import { BALANCE } from '../data/balance';
import { gameData } from '../data';
import { neutralRunMeta } from './meta/runMeta';
import { recomputeResearchCache } from './research';
import { recomputeRivalCaches } from './rivalCore';
import { isRngState } from './rng';
import { applySaveDefaults } from './saveDefaults';
import { DIFFICULTY_LEVELS } from './types';
import type { GameData, GameState } from './types';

export const SAVE_VERSION = 2;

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

export const MIGRATIONS: Readonly<Record<number, Migration>> = { 1: migrateV1 };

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
  const filled = applySaveDefaults(migrated);
  assertGameStateShape(filled);
  return recomputeRivalCaches(recomputeResearchCache(filled, data), data);
}
