// The verification boundary (docs/specs/leaderboard.md §4, §8.2).
//
// This is the ONLY server file that imports the simulation. Everything else in server/ treats the
// sim as a black box behind `verifyRun` and the constants re-exported below.
import { gameData } from '../../src/data';
import { BALANCE } from '../../src/data/balance';
import { isReplayLog, replayRun, scoreClaimOf } from '../../src/sim';
import type { ReplayErrorCode, ScoreBreakdown } from '../../src/sim';
import type { Submission } from './schema';

/** The scenario every ranked run uses; stored on the run row for the record. */
export const RANKED_SCENARIO_ID: string = BALANCE.meta.defaultScenarioId;

/** Replay-log rules owned by the sim (BALANCE.replay), used by the synchronous shape checks. */
export const REPLAY_RULES = {
  logVersion: BALANCE.replay.logVersion,
  maxActions: BALANCE.replay.maxActions,
  rankedDifficulties: [...BALANCE.replay.rankedDifficulties] as readonly string[],
  rankedSeedMax: BALANCE.replay.rankedSeedMax,
  maxFounderNameLength: BALANCE.replay.maxFounderNameLength,
};

export type RejectCode = `replay_${ReplayErrorCode}` | 'ironman_broken' | 'not_finished';

export type VerifyResult =
  | { ok: true; score: number; outcome: string; endTick: number; breakdown: ScoreBreakdown }
  | { ok: false; code: RejectCode };

export type VerifyFn = (submission: Submission) => Promise<VerifyResult>;

/**
 * Replay a submitted ranked run to its end and return the server-computed score. `replayRun`
 * never throws for a bad log; any throw here is a bug or a resource limit, which the queue retries
 * and finally rejects as `internal`.
 */
function verifySync(submission: Submission): VerifyResult {
  const log: unknown = submission.log;
  if (!isReplayLog(log)) return { ok: false, code: 'replay_malformed' };
  if (log.opts.ranked !== true) return { ok: false, code: 'replay_ineligible' };

  const r = replayRun(log.opts, log, gameData); // no endTick: play on until the game ends
  if (!r.ok) return { ok: false, code: `replay_${r.error.code}` };

  const state = r.state;
  if (state.meta.ironmanBroken) return { ok: false, code: 'ironman_broken' };
  const claim = scoreClaimOf(state);
  const breakdown = state.victory.score;
  if (claim === null || breakdown === null) return { ok: false, code: 'not_finished' };
  return { ok: true, score: claim.total, outcome: claim.outcome, endTick: claim.endTick, breakdown };
}

export function verifyRun(submission: Submission): Promise<VerifyResult> {
  try {
    return Promise.resolve(verifySync(submission));
  } catch (e) {
    return Promise.reject(e instanceof Error ? e : new Error(String(e)));
  }
}
