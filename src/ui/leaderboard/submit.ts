// Submitting a finished ranked run (docs/specs/leaderboard.md §2.3, §3.4, §8): eligibility, then the flow
// sending -> verifying -> verified (with rank) or rejected, with retry and duplicate handling.
import { create } from 'zustand';
import { rulesHash, scoreClaimOf } from '../../sim';
import type { GameState, ReplayLog, ScoreClaim } from '../../sim';
import { readJson, writeJson } from '../localSettings';
import { ApiError, errorText, pollRun, rejectText, submitRun } from './api';
import type { RunInfo } from './api';
import { useIdentity } from './identity';
import { checkName } from './names';

export type Eligibility = { ok: true; claim: ScoreClaim; log: ReplayLog; key: string } | { ok: false; reason: string };

/** Whether a run can be submitted: ranked, finished, ironman intact, a replay log, and the current ruleset. */
export function eligibilityOf(g: GameState): Eligibility {
  if (!g.meta.ranked) return { ok: false, reason: 'Only ranked runs can be submitted. Start a game with the Ranked switch on to compete.' };
  const claim = scoreClaimOf(g);
  if (claim === null) return { ok: false, reason: 'The run has not finished yet.' };
  if (g.meta.ironmanBroken) return { ok: false, reason: "Ironman broken: this run can't be ranked." };
  const log = g.replay;
  if (log === null) return { ok: false, reason: "This run's action log was not recorded in full (an old save, or too many actions), so it can't be verified." };
  if (log.rulesHash !== rulesHash()) return { ok: false, reason: 'This run started on an older ruleset (a previous season), so it can no longer be submitted.' };
  return { ok: true, claim, log, key: `${log.rulesHash}:${String(log.opts.seed)}:${String(claim.endTick)}:${String(claim.total)}` };
}

export type SubmitPhase = 'sending' | 'verifying' | 'verified' | 'rejected' | 'failed';

export interface SubmitState {
  phase: SubmitPhase;
  runId: string | null;
  run: RunInfo | null;
  duplicate: boolean;
  /** Readable message for `rejected` and `failed`. */
  message: string | null;
  retryable: boolean;
}

const SUBMISSIONS_KEY = 'silicon-ascent:submissions';

interface SubmitStore {
  byKey: Record<string, SubmitState>;
  submit: (e: Extract<Eligibility, { ok: true }>) => Promise<void>;
  /** Picks up the polling of a run submitted earlier (page reload). */
  resume: (key: string) => Promise<void>;
  reset: () => void;
}

const stored = (): Record<string, string> => readJson<Record<string, string>>(SUBMISSIONS_KEY, {});

export function rankSummary(run: RunInfo): string[] {
  const d = run.difficulty.charAt(0).toUpperCase() + run.difficulty.slice(1);
  const out: string[] = [];
  const r = run.ranks;
  if (typeof r?.alltime === 'number') out.push(`#${String(r.alltime)} on ${d} (all-time)`);
  if (typeof r?.weekly === 'number') out.push(`#${String(r.weekly)} this week`);
  if (typeof r?.daily === 'number') out.push(`#${String(r.daily)} on the daily seed`);
  return out;
}

export const useSubmission = create<SubmitStore>((set, get) => {
  const put = (key: string, patch: Partial<SubmitState>): void =>
    set((s) => ({
      byKey: {
        ...s.byKey,
        [key]: { phase: 'sending', runId: null, run: null, duplicate: false, message: null, retryable: false, ...s.byKey[key], ...patch },
      },
    }));
  const follow = async (key: string, id: string, pollAfterMs?: number): Promise<void> => {
    put(key, { phase: 'verifying', runId: id });
    try {
      const run = await pollRun(id, { pollAfterMs, onUpdate: (r) => put(key, { run: r }) });
      if (run.status === 'verified') put(key, { phase: 'verified', run, message: null });
      else put(key, { phase: 'rejected', run, message: rejectText(run.rejectCode), retryable: run.rejectCode === 'internal' });
    } catch (e) {
      put(key, { phase: 'failed', message: errorText(e), retryable: e instanceof ApiError ? e.retryable || e.status === 404 : false });
    }
  };
  return {
    byKey: {},
    reset: () => set({ byKey: {} }),
    submit: async (e) => {
      const { key } = e;
      const phase = get().byKey[key]?.phase;
      if (phase === 'sending' || phase === 'verifying') return;
      put(key, { phase: 'sending', runId: null, run: null, duplicate: false, message: null, retryable: false });
      const name = checkName(useIdentity.getState().name);
      if (!name.ok) {
        put(key, { phase: 'failed', message: name.error, retryable: false });
        return;
      }
      let accepted;
      try {
        const playerSecret = await useIdentity.getState().ensureSecret();
        accepted = await submitRun({ playerSecret, name: name.name, claim: e.claim, log: e.log });
      } catch (err) {
        put(key, { phase: 'failed', message: errorText(err), retryable: err instanceof ApiError ? err.retryable : false });
        return;
      }
      writeJson(SUBMISSIONS_KEY, { ...stored(), [key]: accepted.id });
      if (accepted.duplicate === true) put(key, { duplicate: true });
      await follow(key, accepted.id, accepted.pollAfterMs);
    },
    resume: async (key) => {
      const id = stored()[key];
      const phase = get().byKey[key]?.phase;
      if (id === undefined || phase !== undefined) return;
      await follow(key, id);
    },
  };
});
