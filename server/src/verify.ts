// The verification boundary (docs/specs/leaderboard.md §4, §8.2).
//
// This is the ONLY server file that imports the simulation. Everything else in server/ treats the
// sim as a black box behind `verifyRun`.
//
// ---------------------------------------------------------------------------------------------
// SIM-SWITCH: the sim engineer's `replayRun(opts, log, data)` is not on release/v1 yet. Until it
// lands, `replayRunStub` below checks the log's shape only and then refuses with
// `replay_unavailable`, so no run can be verified (and no forged score accepted) by accident.
//
// To switch over, change exactly one import and one call:
//   1. import:  add `replayRun` to the `../../src/sim` import below (and the ReplayOpts /
//               ReplayLog types to the type import)
//   2. call:    in `verifySync`, replace `replayRunStub(log.opts, log, gameData)` with
//               `replayRun(log.opts as ReplayOpts, log as unknown as ReplayLog, gameData)`
//               (same argument order: opts, log, data)
// then delete `replayRunStub`, `StubReplayError` and `ReplayUnavailable`. `replayRun` throws ReplayError { code } for
// version / opts / ineligible / order / action / trailing / runaway; those map to `replay_<code>`.
// `replayRun` itself checks `log.rulesHash === RULES_HASH`, so no separate rulesHash() call is
// needed here.
// ---------------------------------------------------------------------------------------------
import { gameData } from '../../src/data';
import { BALANCE } from '../../src/data/balance';
import { ACTION_TYPES } from '../../src/sim';
import type { GameData, GameState, ScoreBreakdown } from '../../src/sim';
import type { Submission, SubmittedLog, SubmittedOpts } from './schema';

/** ReplayError codes from §4, plus `unavailable` while the stub is in place. */
const REPLAY_CODES = ['version', 'opts', 'ineligible', 'order', 'action', 'trailing', 'runaway', 'unavailable'] as const;
type ReplayCode = (typeof REPLAY_CODES)[number];

export type RejectCode = `replay_${ReplayCode}` | 'not_finished';

export type VerifyResult =
  | { ok: true; score: number; outcome: string; endTick: number; breakdown: ScoreBreakdown }
  | { ok: false; code: RejectCode };

/** The scenario every ranked run uses; stored on the run row for the record. */
export const RANKED_SCENARIO_ID: string = BALANCE.meta.defaultScenarioId;

export type VerifyFn = (submission: Submission) => Promise<VerifyResult>;

/** `victory:<path>` or `defeat:<reason>` (§4 outcomeKey). */
export function outcomeKey(outcome: NonNullable<GameState['outcome']>): string {
  return outcome.kind === 'victory' ? `victory:${outcome.path}` : `defeat:${outcome.reason}`;
}

class ReplayUnavailable extends Error {
  readonly code = 'unavailable';
}

class StubReplayError extends Error {
  constructor(readonly code: ReplayCode) {
    super(code);
  }
}

const KNOWN_ACTIONS: ReadonlySet<string> = new Set(ACTION_TYPES);

/**
 * TODO(sim): placeholder for `replayRun` from src/sim/replay.ts. Same argument order. Checks shape
 * only (known action types, non-decreasing ticks), then throws `unavailable`.
 */
function replayRunStub(opts: SubmittedOpts, log: SubmittedLog, _data: GameData): GameState {
  if (opts !== log.opts) throw new StubReplayError('opts');
  let last = 0;
  for (const [tick, action] of log.actions) {
    if (tick < last) throw new StubReplayError('order');
    if (!KNOWN_ACTIONS.has(action.type)) throw new StubReplayError('action');
    last = tick;
  }
  throw new ReplayUnavailable('replayRun is not available yet');
}

function replayCodeOf(e: unknown): ReplayCode | null {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === 'string' && (REPLAY_CODES as readonly string[]).includes(code) ? (code as ReplayCode) : null;
}

/**
 * Replay a submitted run and return the server-computed score. Deterministic replay failures
 * resolve to `{ ok: false, code }`; anything else (bugs, CPU limit) throws so the queue retries.
 */
export function verifyRun(submission: Submission): Promise<VerifyResult> {
  try {
    return Promise.resolve(verifySync(submission));
  } catch (e) {
    return Promise.reject(e instanceof Error ? e : new Error(String(e)));
  }
}

function verifySync(submission: Submission): VerifyResult {
  const { log } = submission;
  let replayed: GameState;
  try {
    replayed = replayRunStub(log.opts, log, gameData);
  } catch (e) {
    const code = replayCodeOf(e);
    if (code === null) throw e;
    return { ok: false, code: `replay_${code}` };
  }
  const breakdown = replayed.victory.score;
  if (replayed.status === 'running' || replayed.outcome === null || breakdown === null) {
    return { ok: false, code: 'not_finished' };
  }
  return {
    ok: true,
    score: breakdown.total,
    outcome: outcomeKey(replayed.outcome),
    endTick: replayed.outcome.tick,
    breakdown,
  };
}
