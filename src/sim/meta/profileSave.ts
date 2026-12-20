// Meta profile persistence (docs/specs/progression.md §2.1, §8): versioned JSON, migrations, corrupt and
// newer-version handling. Pure: the UI does the localStorage IO with the keys and writes returned here.
import { BALANCE } from '../../data/balance';
import { gameData } from '../../data';
import { mergeDefaults } from '../saveDefaults';
import { DIFFICULTY_LEVELS } from '../types';
import type { Balance, DeepReadonly, DefeatReason, GameData, MetaProfile, PersonalBest, RunSummary, VictoryPath } from '../types';
import { dropShortBests, seedBestsFromHistory } from './bests';
import { PROFILE_KIND, PROFILE_VERSION, newProfile, refundRemovedContent, sanitizeLoadout, trimWeeklyRecords } from './profile';
import type { WeeklyRecord } from '../types';

export { PROFILE_KIND, PROFILE_VERSION };

/**
 * localStorage key of the profile; corrupt ones are kept under `${PROFILE_STORAGE_KEY}.corrupt-<n>`, and the
 * profile an import of another profile replaces under `${PROFILE_STORAGE_KEY}.backup-<n>`.
 */
export const PROFILE_STORAGE_KEY = 'silicon-ascent:profile';

/** The first `${PROFILE_STORAGE_KEY}.<kind>-<n>` (n ≥ 1) not in `existingKeys`: backups are never overwritten. */
export function freeProfileKey(kind: 'corrupt' | 'backup', existingKeys: readonly string[]): string {
  let n = 1;
  while (existingKeys.includes(`${PROFILE_STORAGE_KEY}.${kind}-${n}`)) n += 1;
  return `${PROFILE_STORAGE_KEY}.${kind}-${n}`;
}

type Raw = Record<string, unknown>;
/** Migrates a raw profile from version N (its key) to N + 1; `version` is set afterwards. */
export type ProfileMigration = (p: Raw) => Raw;
export const PROFILE_MIGRATIONS: Readonly<Record<number, ProfileMigration>> = {
  // v1 → v2: the cosmetic and quality-of-life founder nodes were removed, and with them the `cosmetics`
  // slice. LP spent on those nodes is refunded once by refundRemovedContent (their `spent` entries stay).
  1: (p) => {
    const out: Raw = { ...p };
    delete out.cosmetics;
    return out;
  },
  // v2 → v3 (M36, weekly-m36.md §4): weekly challenge records start empty; every history entry gets weekIndex null
  // (not a weekly run) and lpFromWeekly 0.
  2: (p) => {
    const history = Array.isArray(p.history) ? p.history.map((h: unknown) => (isRecord(h) ? { ...h, weekIndex: null, lpFromWeekly: 0 } : h)) : p.history;
    return { ...p, weekly: {}, history };
  },
  // v3 → v4 (M37, hooks-m37.md §4.2): personal bests per difficulty and scenario, seeded with the best score of the
  // history's non-weekly runs (win times and peak values start empty); every history entry gets bestBefore null.
  3: (p) => {
    const raw = Array.isArray(p.history) ? (p.history as unknown[]) : [];
    const seedable = raw.filter((h): h is RunSummary => isRunSummaryV3(h));
    const history = Array.isArray(p.history) ? p.history.map((h: unknown) => (isRecord(h) ? { ...h, bestBefore: null } : h)) : p.history;
    return { ...p, bests: seedBestsFromHistory(seedable), history };
  },
  // v4 → v5 (M39 A, m39-living-market.md §A): bests need BALANCE.meta.bestMinWeeks played. Records from shorter runs
  // (outcome.tick − the scenario's startTick, from the history) are dropped; a dropped score is re-derived from the
  // history's long-enough non-weekly runs (dropShortBests). Malformed entries are left to repairProfileShapes.
  4: (p) => migrateBestsV4(p),
  // v5 → v6 (M39 G, m39-living-market.md §G): every weekly record gets sprint null (an M36 weekly to 2045, its best
  // on the old score scale). Malformed records are left to repairProfileShapes.
  5: (p) => {
    if (!isRecord(p.weekly)) return p;
    const weekly: Raw = {};
    for (const k of Object.keys(p.weekly)) {
      const r = p.weekly[k];
      weekly[k] = isRecord(r) && !('sprint' in r) ? { ...r, sprint: null } : r;
    }
    return { ...p, weekly };
  },
};

/** Start tick of a scenario in the shipped content (null = unknown). */
function scenarioStartTick(id: string): number | null {
  return gameData.scenarios.find((sc) => sc.id === id)?.startTick ?? null;
}

function migrateBestsV4(p: Raw, minWeeks: number = BALANCE.meta.bestMinWeeks): Raw {
  if (!isRecord(p.bests)) return p;
  const history = Array.isArray(p.history) ? (p.history as unknown[]).filter((h): h is RunSummary => isRunSummaryV3(h)) : [];
  const raw = p.bests;
  const good: Record<string, PersonalBest> = {};
  for (const k of Object.keys(raw)) if (isBestKey(k) && isPersonalBest(raw[k])) good[k] = raw[k] as PersonalBest;
  const cleaned = dropShortBests(good, history, scenarioStartTick, minWeeks);
  if (cleaned === good) return p;
  const bests: Raw = {};
  for (const k of Object.keys(raw)) {
    if (!(k in good)) bests[k] = raw[k];
    else if (cleaned[k] !== undefined) bests[k] = cleaned[k];
  }
  return { ...p, bests };
}

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isDifficulty = (v: unknown): boolean => typeof v === 'string' && (DIFFICULTY_LEVELS as readonly string[]).includes(v);
const VICTORY_PATHS: readonly VictoryPath[] = ['marketCap', 'dominance', 'moonshot', 'legacy'];
const DEFEAT_REASONS: readonly DefeatReason[] = ['bankruptcy', 'fired', 'timeout', 'sold', 'retired'];

function isOutcome(v: unknown): boolean {
  if (!isRecord(v) || !isCount(v.tick)) return false;
  if (v.kind === 'victory') return (VICTORY_PATHS as readonly unknown[]).includes(v.path);
  if (v.kind === 'defeat') return (DEFEAT_REASONS as readonly unknown[]).includes(v.reason);
  return false;
}

/** A history entry as v3 wrote it (no bestBefore yet). */
function isRunSummaryV3(v: unknown): boolean {
  return (
    isRecord(v) &&
    isCount(v.runId) &&
    typeof v.scenarioId === 'string' &&
    isDifficulty(v.difficulty) &&
    typeof v.traitId === 'string' &&
    isOutcome(v.outcome) &&
    isFiniteNumber(v.score) &&
    isCount(v.lpFromScore) &&
    isCount(v.lpFromAchievements) &&
    isStringArray(v.newAchievements) &&
    (v.weekIndex === null || isCount(v.weekIndex)) &&
    isCount(v.lpFromWeekly)
  );
}

const isFiniteOrNull = (v: unknown): boolean => v === null || isFiniteNumber(v);
const isBestBefore = (v: unknown): boolean => v === null || (isRecord(v) && isFiniteOrNull(v.score) && isFiniteOrNull(v.winWeeks) && isFiniteOrNull(v.peakValue));

function isRunSummary(v: unknown): boolean {
  return isRunSummaryV3(v) && isRecord(v) && isBestBefore(v.bestBefore);
}

const isValueRecord = (v: unknown): boolean => v === null || (isRecord(v) && isFiniteNumber(v.value) && isCount(v.runId));
const isWinRecord = (v: unknown): boolean =>
  v === null || (isRecord(v) && isCount(v.weeks) && isCount(v.runId) && (VICTORY_PATHS as readonly unknown[]).includes(v.path));

/** A well-formed personal best (hooks-m37.md §4.1). */
function isPersonalBest(v: unknown): boolean {
  return isRecord(v) && isValueRecord(v.score) && isWinRecord(v.fastestWin) && isValueRecord(v.peakValue);
}

/** `${difficulty}:${scenarioId}` with a known difficulty and a non-empty scenario id. */
function isBestKey(k: string): boolean {
  const i = k.indexOf(':');
  return i > 0 && i < k.length - 1 && isDifficulty(k.slice(0, i));
}

const isBest = (v: unknown): boolean => v === null || (isRecord(v) && isFiniteNumber(v.score) && isOutcome(v.outcome) && isCount(v.runId));

/** A well-formed weekly record (weekly-m36.md §4). */
function isWeeklyRecord(v: unknown): boolean {
  return (
    isRecord(v) &&
    typeof v.scenarioId === 'string' &&
    isStringArray(v.mutatorIds) &&
    isDifficulty(v.difficulty) &&
    isCount(v.attempts) &&
    isCount(v.finished) &&
    isBest(v.best) &&
    typeof v.bonusPaid === 'boolean' &&
    isSprintField(v.sprint)
  );
}

/** M39 G: a record's sprint: null (an M36 weekly) or a deadline tick and a positive target. */
const isSprintField = (v: unknown): boolean => v === null || (isRecord(v) && isCount(v.endTick) && isFiniteNumber(v.target) && v.target > 0);

/** Weekly records keyed by a week index (a whole number ≥ 0 written without leading zeros). */
const isWeekKey = (k: string): boolean => /^(0|[1-9][0-9]*)$/.test(k) && Number.isSafeInteger(Number(k));

const isProfileAchievement = (v: unknown): boolean => isRecord(v) && isCount(v.runId) && isCount(v.tick) && isDifficulty(v.difficulty);

/** `rec` without the entries `ok` rejects (the same object when all pass, so valid profiles keep their bytes). */
function filterRecord(rec: Raw, ok: (v: unknown) => boolean): { value: Raw; dropped: number } {
  const bad = Object.keys(rec).filter((k) => !ok(rec[k]));
  if (bad.length === 0) return { value: rec, dropped: 0 };
  const value: Raw = {};
  for (const k of Object.keys(rec)) if (!bad.includes(k)) value[k] = rec[k];
  return { value, dropped: bad.length };
}

function filterArray(arr: unknown[], ok: (v: unknown) => boolean): { value: unknown[]; dropped: number } {
  const value = arr.filter(ok);
  return value.length === arr.length ? { value: arr, dropped: 0 } : { value, dropped: arr.length - value.length };
}

/**
 * Repairs the nested shapes after the defaults are merged (§8): malformed entries of `achievements`, `history`,
 * `openRuns`, `ironman`, `spent` and `weekly` are dropped (and `weekly` trimmed to the newest recordsMax); a malformed `loadout`, `scenarios` list or
 * `totals` field is reset to its default. A valid profile comes back unchanged (same objects, same bytes). Returns
 * the repaired raw profile and the names of the repaired parts.
 */
export function repairProfileShapes(raw: Raw, defaults: MetaProfile, balance: DeepReadonly<Balance> = BALANCE): { profile: Raw; repaired: string[] } {
  const out: Raw = { ...raw };
  const repaired: string[] = [];
  const note = (part: string, changed: boolean): void => {
    if (changed) repaired.push(part);
  };

  const ach = filterRecord(raw.achievements as Raw, isProfileAchievement);
  out.achievements = ach.value;
  note('achievements', ach.dropped > 0);

  const hist = filterArray(raw.history as unknown[], isRunSummary);
  out.history = hist.value;
  note('history', hist.dropped > 0);

  const seenRuns = new Set<number>();
  const open = filterArray(raw.openRuns as unknown[], (v) => {
    if (!isCount(v) || v < 1 || seenRuns.has(v)) return false;
    seenRuns.add(v);
    return true;
  });
  out.openRuns = open.value;
  note('openRuns', open.dropped > 0);

  const iron = filterRecord(raw.ironman as Raw, isCount);
  out.ironman = iron.value;
  note('ironman', iron.dropped > 0);

  const spent = filterRecord(raw.spent as Raw, isCount);
  out.spent = spent.value;
  note('spent', spent.dropped > 0);

  // Weekly records: malformed entries (or keys that are not week indices) dropped, then the newest recordsMax kept.
  const weeklyRaw = raw.weekly as Raw;
  const bad = Object.keys(weeklyRaw).filter((k) => !isWeekKey(k) || !isWeeklyRecord(weeklyRaw[k]));
  let weekly: Raw = weeklyRaw;
  if (bad.length > 0) {
    weekly = {};
    for (const k of Object.keys(weeklyRaw)) if (!bad.includes(k)) weekly[k] = weeklyRaw[k];
  }
  weekly = trimWeeklyRecords(weekly as Record<string, WeeklyRecord>, balance);
  out.weekly = weekly;
  note('weekly', weekly !== weeklyRaw);

  // Personal bests (v4): entries with a bad key, an unknown difficulty or a non-finite value are dropped.
  const bestsRaw = raw.bests as Raw;
  const badBests = Object.keys(bestsRaw).filter((k) => !isBestKey(k) || !isPersonalBest(bestsRaw[k]));
  if (badBests.length > 0) {
    const kept: Raw = {};
    for (const k of Object.keys(bestsRaw)) if (!badBests.includes(k)) kept[k] = bestsRaw[k];
    out.bests = kept;
  }
  note('bests', badBests.length > 0);

  const loadout = raw.loadout as Raw;
  const loadoutOk = typeof loadout.traitId === 'string' && isStringArray(loadout.passiveIds);
  if (!loadoutOk) out.loadout = { ...defaults.loadout, passiveIds: [...defaults.loadout.passiveIds] };
  note('loadout', !loadoutOk);

  const scenariosOk = isStringArray(raw.scenarios);
  if (!scenariosOk) out.scenarios = [...defaults.scenarios];
  note('scenarios', !scenariosOk);

  let totals = raw.totals as Raw;
  const d = defaults.totals;
  const fix = (key: string, ok: boolean, value: unknown): void => {
    if (ok) return;
    totals = { ...totals, [key]: value };
  };
  fix('finished', isCount(totals.finished), d.finished);
  fix('wins', isCount(totals.wins), d.wins);
  fix('bestScore', isFiniteNumber(totals.bestScore), d.bestScore);
  fix('scenarioWins', isStringArray(totals.scenarioWins), [...d.scenarioWins]);
  const byPath = totals.byPath as Raw;
  const pathsOk = VICTORY_PATHS.every((k) => isCount(byPath[k]));
  if (!pathsOk) {
    const fixed: Raw = { ...byPath };
    for (const k of VICTORY_PATHS) if (!isCount(byPath[k])) fixed[k] = d.byPath[k];
    totals = { ...totals, byPath: fixed };
  }
  out.totals = totals;
  note('totals', totals !== raw.totals);

  return { profile: repaired.length === 0 ? raw : out, repaired };
}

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
 * loads read-only (no writes, no credit). Missing optional fields get defaults and malformed nested parts are
 * repaired (repairProfileShapes, with a warning); with `data`, LP spent on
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
  const fresh = newProfile(raw.id as string, balance);
  const merged = mergeDefaults(raw, fresh as unknown as Parameters<typeof mergeDefaults>[1]) as unknown as Raw;
  const fixed = repairProfileShapes(merged, fresh, balance);
  if (fixed.repaired.length > 0) warnings.push(`Repaired malformed profile data (reset to defaults): ${fixed.repaired.join(', ')}.`);
  let profile = fixed.profile as unknown as MetaProfile;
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
  const backup = freeProfileKey('corrupt', existingKeys);
  const profile = newProfile(freshId, balance);
  return {
    profile,
    readOnly: false,
    warnings: [`${loaded.error} It was kept as "${backup}" and a new profile was started.`],
    writes: { [backup]: raw, [PROFILE_STORAGE_KEY]: exportProfile(profile) },
  };
}
