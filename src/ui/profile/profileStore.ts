// The meta profile in the UI (docs/specs/progression.md §2.1, §8). The sim's profile functions are pure; this store
// owns the localStorage IO (own key, apart from game saves), including the writes resolveStoredProfile returns.
import { create } from 'zustand';
import { gameData } from '../../data';
import { BALANCE } from '../../data/balance';
import {
  PROFILE_STORAGE_KEY,
  applyRunToProfile,
  beginRun,
  buyNode,
  buyScenario,
  checkIronmanLoad,
  exportProfile,
  freeProfileKey,
  importProfile,
  recordIronmanSave,
  resolveStoredProfile,
  setLoadout,
} from '../../sim';
import type { Difficulty, GameState, Loadout, MetaProfile, WeeklyChallenge } from '../../sim';

function storage(): Storage | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function freshId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  // Fallback for old browsers; the id only has to be unique per browser profile (UI layer, not the sim).
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function storageKeys(ls: Storage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < ls.length; i += 1) {
    const k = ls.key(i);
    if (k !== null) keys.push(k);
  }
  return keys;
}

interface Loaded {
  profile: MetaProfile;
  readOnly: boolean;
  warnings: string[];
}

/** Reads the stored profile and performs the writes resolveStoredProfile asks for (corrupt backup, fresh profile). */
export function loadStoredProfile(): Loaded {
  const ls = storage();
  const raw = ls?.getItem(PROFILE_STORAGE_KEY) ?? null;
  const r = resolveStoredProfile(raw, freshId(), ls ? storageKeys(ls) : [], gameData, BALANCE);
  const warnings = [...r.warnings];
  if (ls) {
    for (const [k, v] of Object.entries(r.writes)) {
      try {
        ls.setItem(k, v);
      } catch {
        warnings.push('Could not write the profile to local storage.');
      }
    }
  }
  return { profile: r.profile, readOnly: r.readOnly, warnings };
}

/** Result of a profile import: done (with the backup key when another profile was replaced), needs a confirmation, or failed. */
export type ImportResult =
  | { kind: 'imported'; backupKey: string | null }
  | { kind: 'confirm'; message: string }
  | { kind: 'error'; error: string };

export interface RunIds {
  runId: number | null;
  profileId: string | null;
}

interface ProfileStore extends Loaded {
  /** Re-read from local storage (startup; tests simulate a reload with it). */
  reload: () => void;
  dismissWarnings: () => void;
  /** Each returns an error message, or null on success. */
  buyNode: (id: string) => string | null;
  buyScenario: (id: string) => string | null;
  saveLoadout: (loadout: Loadout) => string | null;
  /**
   * Starts a run: hands out a run id (none on a read-only profile, so the run is never credited), calls `create`
   * with it and opens the run only if `create` succeeds (returns null). Returns create's error.
   */
  startRun: (difficulty: Difficulty, create: (ids: RunIds) => string | null, ranked?: boolean, weekly?: WeeklyChallenge) => string | null;
  /** Credits a finished run. Idempotent: applyRunToProfile only credits an open run of this profile, once. */
  creditRun: (g: GameState) => boolean;
  /** Brutal autosave mark. */
  noteAutosave: (g: GameState) => void;
  /** Ironman check for a loaded save; returns the state to use and whether it just got marked. */
  checkLoad: (g: GameState) => { state: GameState; broken: boolean };
  /**
   * Imports a profile file. A file of another profile (different id) is only imported with `confirmed`; then the
   * current stored profile is first written to a fresh `PROFILE_STORAGE_KEY.backup-<n>` key (nothing is imported
   * if that write fails). Without `confirmed` it returns `confirm` with what would be replaced.
   */
  importJson: (text: string, confirmed?: boolean) => ImportResult;
  exportJson: () => string;
}

export const useProfileStore = create<ProfileStore>((set, get) => {
  /** Replaces the profile and persists it (never for a newer-version, read-only profile). */
  const commit = (profile: MetaProfile): void => {
    set({ profile });
    if (get().readOnly) return;
    try {
      storage()?.setItem(PROFILE_STORAGE_KEY, exportProfile(profile));
    } catch {
      set((s) => ({ warnings: [...s.warnings, 'Could not save the profile to local storage.'] }));
    }
  };
  const apply = (r: { profile: MetaProfile; error: string | null }): string | null => {
    if (r.error !== null) return r.error;
    commit(r.profile);
    return null;
  };
  const readOnlyError = 'This profile is from a newer version and is read-only.';
  return {
    ...loadStoredProfile(),
    reload: () => set(loadStoredProfile()),
    dismissWarnings: () => set({ warnings: [] }),
    buyNode: (id) => (get().readOnly ? readOnlyError : apply(buyNode(get().profile, id, gameData))),
    buyScenario: (id) => (get().readOnly ? readOnlyError : apply(buyScenario(get().profile, id, gameData))),
    saveLoadout: (loadout) => (get().readOnly ? null : apply(setLoadout(get().profile, loadout, gameData, BALANCE))),
    startRun: (difficulty, create, ranked = false, weekly) => {
      const { profile, readOnly } = get();
      if (readOnly) return ranked ? 'Ranked runs need a writable profile.' : create({ runId: null, profileId: null });
      const begun = beginRun(profile, difficulty, ranked, BALANCE, weekly);
      const err = create({ runId: begun.runId, profileId: profile.id });
      if (err === null) commit(begun.profile);
      return err;
    },
    creditRun: (g) => {
      const { profile, readOnly } = get();
      if (readOnly) return false;
      const next = applyRunToProfile(profile, g, gameData, BALANCE);
      if (next === profile) return false;
      commit(next);
      return true;
    },
    noteAutosave: (g) => {
      const { profile, readOnly } = get();
      if (readOnly) return;
      const next = recordIronmanSave(profile, g);
      if (next !== profile) commit(next);
    },
    checkLoad: (g) => {
      const state = checkIronmanLoad(get().profile, g);
      return { state, broken: state !== g };
    },
    importJson: (text, confirmed = false) => {
      const r = importProfile(text, gameData, BALANCE);
      if (r.kind === 'corrupt') return { kind: 'error', error: r.error };
      const current = get().profile;
      let backupKey: string | null = null;
      if (r.profile.id !== current.id) {
        if (!confirmed) {
          const sum = (p: MetaProfile): string => `${String(p.lp)} LP, ${String(p.totals.finished)} finished runs`;
          return {
            kind: 'confirm',
            message: `This file is a different profile (${sum(r.profile)}). Importing it replaces your current profile (${sum(current)}); a backup of the current one is kept in this browser.`,
          };
        }
        const ls = storage();
        if (ls) {
          backupKey = freeProfileKey('backup', storageKeys(ls));
          try {
            ls.setItem(backupKey, ls.getItem(PROFILE_STORAGE_KEY) ?? exportProfile(current));
          } catch {
            return { kind: 'error', error: 'Could not back up the current profile, so nothing was imported.' };
          }
        }
      }
      set({ profile: r.profile, readOnly: r.readOnly, warnings: r.warnings });
      if (!r.readOnly) commit(r.profile);
      return { kind: 'imported', backupKey };
    },
    exportJson: () => exportProfile(get().profile),
  };
});

/** Triggers a browser download of the profile JSON (separate from game saves). */
export function downloadProfile(): void {
  const blob = new Blob([useProfileStore.getState().exportJson()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'silicon-ascent-profile.json';
  a.click();
  URL.revokeObjectURL(url);
}
