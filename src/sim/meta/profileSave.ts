// Meta profile persistence (docs/specs/progression.md §2.1, §8): versioned JSON, migrations, corrupt and
// newer-version handling. Pure: the UI does the localStorage IO with the keys and writes returned here.
import { BALANCE } from '../../data/balance';
import { mergeDefaults } from '../saveDefaults';
import type { Balance, DeepReadonly, GameData, MetaProfile } from '../types';
import { PROFILE_KIND, PROFILE_VERSION, newProfile, refundRemovedContent, sanitizeLoadout } from './profile';

export { PROFILE_KIND, PROFILE_VERSION };

/** localStorage key of the profile; corrupt ones are kept under `${PROFILE_STORAGE_KEY}.corrupt-<n>`. */
export const PROFILE_STORAGE_KEY = 'silicon-ascent:profile';

type Raw = Record<string, unknown>;
/** Migrates a raw profile from version N (its key) to N + 1; `version` is set afterwards. */
export type ProfileMigration = (p: Raw) => Raw;
export const PROFILE_MIGRATIONS: Readonly<Record<number, ProfileMigration>> = {};

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Profile → JSON (the export format is the stored format). */
export function exportProfile(p: MetaProfile): string {
  return JSON.stringify(p);
}

export type ProfileLoad =
  | { kind: 'ok'; profile: MetaProfile; readOnly: boolean; warnings: string[] }
  | { kind: 'corrupt'; error: string };

/** Why a raw object is not a profile (core fields only; the rest is filled with defaults), or null. */
function schemaError(raw: Raw): string | null {
  if (raw.kind !== PROFILE_KIND) return 'not a Silicon Ascent profile';
  if (!isCount(raw.version) || raw.version < 1) return 'no valid version';
  if (typeof raw.id !== 'string' || raw.id.length === 0) return 'no profile id';
  if (!isCount(raw.lp) || !isCount(raw.lifetimeLp)) return 'invalid LP';
  if (!isStringArray(raw.owned)) return 'invalid owned nodes';
  if (!isCount(raw.nextRunId) || raw.nextRunId < 1) return 'invalid run counter';
  return null;
}

/**
 * JSON → profile (§8): bad JSON or a failed schema check → corrupt. An older version is migrated; a newer one
 * loads read-only (no writes, no credit). Missing optional fields get defaults; with `data`, LP spent on
 * removed content is refunded once and the stored loadout is made usable.
 */
export function importProfile(json: string, data: GameData | null = null, balance: DeepReadonly<Balance> = BALANCE): ProfileLoad {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { kind: 'corrupt', error: 'Profile is not valid JSON.' };
  }
  if (!isRecord(parsed)) return { kind: 'corrupt', error: 'Profile is not an object.' };
  const err = schemaError(parsed);
  if (err !== null) return { kind: 'corrupt', error: `Corrupt profile: ${err}.` };
  const warnings: string[] = [];
  let raw: Raw = parsed;
  const readOnly = (raw.version as number) > PROFILE_VERSION;
  if (readOnly) {
    warnings.push(`This profile is from a newer version (v${String(raw.version)}); it is read-only here.`);
  } else {
    let version = raw.version as number;
    while (version < PROFILE_VERSION) {
      const m = PROFILE_MIGRATIONS[version];
      if (!m) return { kind: 'corrupt', error: `No profile migration from v${version}.` };
      raw = { ...m(raw), version: version + 1 };
      version += 1;
    }
  }
  const defaults = newProfile(raw.id as string, balance) as unknown as Parameters<typeof mergeDefaults>[1];
  let profile = mergeDefaults(raw, defaults) as unknown as MetaProfile;
  if (data !== null && !readOnly) {
    const refunded = refundRemovedContent(profile, data);
    if (refunded !== profile) warnings.push(`Refunded ${refunded.lp - profile.lp} LP spent on removed content.`);
    profile = refunded;
    const loadout = sanitizeLoadout(profile, data, balance);
    if (JSON.stringify(loadout) !== JSON.stringify(profile.loadout)) profile = { ...profile, loadout };
  }
  return { kind: 'ok', profile, readOnly, warnings };
}

export interface StoredProfile {
  profile: MetaProfile;
  readOnly: boolean;
  warnings: string[];
  /** localStorage writes the UI must make (a backup of a corrupt profile, then the fresh one). */
  writes: Record<string, string>;
}

/**
 * The profile to use given the stored string (§8): none → a fresh profile; corrupt → the raw string is kept
 * under the first free `PROFILE_STORAGE_KEY.corrupt-<n>` (never overwritten), a fresh profile is started and a
 * warning given. `freshId` is made by the UI (crypto.randomUUID is fine there); `existingKeys` lists the
 * storage keys in use.
 */
export function resolveStoredProfile(
  raw: string | null,
  freshId: string,
  existingKeys: readonly string[],
  data: GameData | null = null,
  balance: DeepReadonly<Balance> = BALANCE,
): StoredProfile {
  if (raw === null) {
    const profile = newProfile(freshId, balance);
    return { profile, readOnly: false, warnings: [], writes: { [PROFILE_STORAGE_KEY]: exportProfile(profile) } };
  }
  const loaded = importProfile(raw, data, balance);
  if (loaded.kind === 'ok') {
    const writes: Record<string, string> = {};
    const out = exportProfile(loaded.profile);
    if (!loaded.readOnly && out !== raw) writes[PROFILE_STORAGE_KEY] = out;
    return { profile: loaded.profile, readOnly: loaded.readOnly, warnings: loaded.warnings, writes };
  }
  let n = 1;
  while (existingKeys.includes(`${PROFILE_STORAGE_KEY}.corrupt-${n}`)) n += 1;
  const backup = `${PROFILE_STORAGE_KEY}.corrupt-${n}`;
  const profile = newProfile(freshId, balance);
  return {
    profile,
    readOnly: false,
    warnings: [`${loaded.error} It was kept as "${backup}" and a new profile was started.`],
    writes: { [backup]: raw, [PROFILE_STORAGE_KEY]: exportProfile(profile) },
  };
}
